#!/usr/bin/env bash
# Keeps ONE "Pending updates" issue current: the critical holes in other people's images, the open Dependabot
# pull requests of both repos, and the version-pinned binaries that have a newer upstream release. Dependabot
# cannot see the binaries (a version in an `ARG`, an `env:` entry or a shell variable is not a package
# manifest), and it never reads the `container:` images of a workflow.
#
#   bash scripts/security/pending-updates.sh           # rewrites the issue (needs `issues: write`)
#   bash scripts/security/pending-updates.sh --print   # prints the body, writes nothing
#
# Needs `gh` only. No npm install: the workflow that runs it holds `issues: write`, and a job with that
# permission never runs install scripts.
#
# Environment:
#   GH_TOKEN         what `gh` authenticates with (the workflow passes `github.token`).
#   FRONTEND_REPO    the paired frontend, `owner/name`. Default `Guebbit/boilerplate-vue-frontend`.
#   FRONTEND_TOKEN   a token that can read that repository, when `GH_TOKEN` cannot. Default `GH_TOKEN`.
#   HEADROOM_FILE    a markdown file to append under "Jobs near their timeout" (the workflow's `headroom` job writes it). Optional.
#
# Where it lives and why: docs/build/dependency-vetting.md#pending-updates
set -euo pipefail

cd "$(dirname "$0")/../.."

print_only=false
[ "${1:-}" = "--print" ] && print_only=true

backend_repo="${GITHUB_REPOSITORY:-$(gh repo view --json nameWithOwner --jq .nameWithOwner)}"
frontend_repo="${FRONTEND_REPO:-Guebbit/boilerplate-vue-frontend}"
frontend_token="${FRONTEND_TOKEN:-${GH_TOKEN:-}}"
today="$(date -u +%F)"

# Table rows of the binaries that are behind, one per line. Filled by `check`.
behind=""

# True when $2 is a higher version than $1 (a leading `v` is ignored). `sort -V` reads 1.35.9 above 1.35.8.
is_newer() {
    local pinned="${1#v}" latest="${2#v}"
    [ "$pinned" != "$latest" ] && [ "$(printf '%s\n%s\n' "$pinned" "$latest" | sort -V | tail -1)" = "$latest" ]
}

# Adds a table row when upstream is ahead. $1 name, $2 pinned, $3 latest, $4 where the pin is, $5 released (or `-`).
check() {
    local name="$1" pinned="$2" latest="$3" where="$4" released="${5:--}"
    [ -n "$pinned" ] || { echo "pending-updates: no pin found for $name ($where)" >&2; exit 1; }
    [ -n "$latest" ] || { echo "pending-updates: no upstream version found for $name" >&2; exit 1; }
    if is_newer "$pinned" "$latest"; then
        behind+="| $name | $pinned | $latest | $released | \`$where\` |"$'\n'
    fi
}

# The value a regex captures from a file in this checkout, e.g. the number after `ARG RESTIC_VERSION=`.
pin_in() {
    sed -n -E "s#$2#\\1#p" "$1" | head -1
}

# The newest GitHub release of a repository, as `tag date`. https://docs.github.com/en/rest/releases/releases#get-the-latest-release
latest_release() {
    gh api "repos/$1/releases/latest" --jq '.tag_name + " " + (.published_at | split("T")[0])'
}

# The highest tag of a repository whose name matches an anchored regex, for projects with no GitHub releases
# or a release line to stay inside. `matching-refs` is a prefix match, so the regex narrows it further.
# https://docs.github.com/en/rest/git/refs#list-matching-references
latest_tag() {
    local repo="$1" prefix="$2" regex="$3"
    gh api --paginate "repos/$repo/git/matching-refs/tags/$prefix" --jq '.[].ref | ltrimstr("refs/tags/")' \
        | grep -E "$regex" | sort -V | tail -1
}

# ---- the version-pinned binaries of this repository ----

restic_pin="$(pin_in docker/Dockerfile.backup '^ARG RESTIC_VERSION=(.+)$')"
read -r restic_latest restic_date < <(latest_release restic/restic)
check restic "$restic_pin" "$restic_latest" docker/Dockerfile.backup "$restic_date"

# rclone: the backup image's ARG, and the append-only server's image tag in compose.backup-server.yaml.
read -r rclone_latest rclone_date < <(latest_release rclone/rclone)
check rclone "$(pin_in docker/Dockerfile.backup '^ARG RCLONE_VERSION=(.+)$')" "$rclone_latest" docker/Dockerfile.backup "$rclone_date"

# The same pin sits in two Dockerfiles; each is checked, so a drift between them shows too.
read -r supercronic_latest supercronic_date < <(latest_release aptible/supercronic)
for file in docker/Dockerfile docker/Dockerfile.backup; do
    check supercronic "$(pin_in "$file" '^ARG SUPERCRONIC_VERSION=(.+)$')" "$supercronic_latest" "$file" "$supercronic_date"
done

kind_pin="$(pin_in .github/workflows/k8s-rig.yml '^ +KIND_VERSION: (.+)$')"
read -r kind_latest kind_date < <(latest_release kubernetes-sigs/kind)
check kind "$kind_pin" "$kind_latest" .github/workflows/k8s-rig.yml "$kind_date"

# kubectl may differ from the node by one minor at most (k8s-rig.yml), so the newest PATCH of the pinned minor.
kubectl_pin="$(pin_in .github/workflows/k8s-rig.yml '^ +KUBECTL_VERSION: (.+)$')"
kubectl_minor="$(printf '%s' "$kubectl_pin" | sed -E 's/^(v[0-9]+\.[0-9]+)\..*$/\1/')"
kubectl_latest="$(latest_tag kubernetes/kubernetes "$kubectl_minor." "^${kubectl_minor//./\\.}\\.[0-9]+$")"
check kubectl "$kubectl_pin" "$kubectl_latest" .github/workflows/k8s-rig.yml

read -r envoy_latest envoy_date < <(latest_release envoyproxy/gateway)
check "Envoy Gateway" "$(pin_in k8s/rig.sh '^EG_VERSION=(.+)$')" "$envoy_latest" k8s/rig.sh "$envoy_date"

# The outside-scan workflow's two images (a workflow `env:` value, which Dependabot does not read). ZAP is pinned to a
# release tag. testssl publishes only a floating minor tag (`3.2`), so a row means a new MINOR; the digest moves by hand.
read -r zap_latest zap_date < <(latest_release zaproxy/zaproxy)
check ZAP "$(pin_in .github/workflows/outside-scan.yml '^ +ZAP_IMAGE: ghcr.io/zaproxy/zaproxy:([0-9.]+)@.*$')" "$zap_latest" .github/workflows/outside-scan.yml "$zap_date"

read -r testssl_latest testssl_date < <(latest_release testssl/testssl.sh)
testssl_latest_minor="$(printf '%s' "$testssl_latest" | sed -E 's/^v?([0-9]+\.[0-9]+).*$/\1/')"
check testssl "$(pin_in .github/workflows/outside-scan.yml '^ +TESTSSL_IMAGE: ghcr.io/testssl/testssl.sh:([0-9.]+)@.*$')" "$testssl_latest_minor" .github/workflows/outside-scan.yml "$testssl_date"

# mongo-tools publishes no GitHub releases, only tags (`100.20.1`).
mongo_tools_latest="$(latest_tag mongodb/mongo-tools 100. '^100\.[0-9]+\.[0-9]+$')"
check mongo-tools "$(pin_in docker/Dockerfile.backup '^ARG MONGO_TOOLS_VERSION=(.+)$')" "$mongo_tools_latest" docker/Dockerfile.backup

# The two CI linters, pinned in `env:` of their `ci.yml` jobs.
read -r hadolint_latest hadolint_date < <(latest_release hadolint/hadolint)
check hadolint "$(pin_in .github/workflows/ci.yml '^ +HADOLINT_VERSION: (.+)$')" "$hadolint_latest" .github/workflows/ci.yml "$hadolint_date"

read -r kube_linter_latest kube_linter_date < <(latest_release stackrox/kube-linter)
check kube-linter "$(pin_in .github/workflows/ci.yml '^ +KUBE_LINTER_VERSION: (.+)$')" "$kube_linter_latest" .github/workflows/ci.yml "$kube_linter_date"

# ---- the frontend's `cypress/included` image (a workflow `container:`, which Dependabot does not read) ----

read -r cypress_latest cypress_date < <(latest_release cypress-io/cypress)
for file in lighthouse.yml visual.yml; do
    # The raw media type returns the file itself instead of base64 JSON. Every pin in the file is checked.
    # https://docs.github.com/en/rest/repos/contents#get-repository-content
    pins="$(GH_TOKEN="$frontend_token" gh api -H 'Accept: application/vnd.github.raw+json' \
        "repos/$frontend_repo/contents/.github/workflows/$file" \
        | sed -n -E 's#^ +image: cypress/included:([0-9][^@ ]*).*#\1#p' | sort -uV)"
    [ -n "$pins" ] || { echo "pending-updates: no cypress/included pin in $frontend_repo $file" >&2; exit 1; }
    while read -r pin; do
        check "cypress/included (frontend)" "$pin" "$cypress_latest" ".github/workflows/$file" "$cypress_date"
    done <<< "$pins"
done

# ---- the critical holes in the images other people make ----

# `image-scan.yml` never fails for these images, so nothing else says it: this issue does. Each one left a
# `grype-report.md` (`scripts/ci/image-scan-report.mts`): a heading with the image, then one row per hole. A
# folder with no such heading (the scan broke, or is older than these reports) has its image named, never
# counted as free of holes.
# https://cli.github.com/manual/gh_run_list  https://cli.github.com/manual/gh_run_download
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

critical=""
# How many images the scan left a folder for, and those among them with no report.
read_reports=0
no_report=""

# The newest recent scheduled scan that left third-party reports, `main`'s or core's: both read the same pins. The
# newest run alone is not enough: in a repository without `SCHEDULE_CORE`, core's cron leaves a run with every scan skipped.
runs="$(gh run list --repo "$backend_repo" --workflow image-scan.yml --event schedule --status completed --limit 5 \
    --json databaseId,url,createdAt --jq '.[] | "\(.databaseId) \(.url) \(.createdAt | split("T")[0])"')"
scan_id=""
while read -r id url date; do
    [ -n "$id" ] || continue
    # `name expired`, one artifact per line. https://docs.github.com/en/rest/actions/artifacts#list-workflow-run-artifacts
    artifacts="$(gh api "repos/$backend_repo/actions/runs/$id/artifacts?per_page=100" --jq '.artifacts[] | "\(.name) \(.expired)"')"
    if grep '^image-scan-third-party-.* false$' <<< "$artifacts" >/dev/null; then
        scan_id="$id" scan_url="$url" scan_date="$date"
        break
    fi
done <<< "$runs"

if [ -n "$scan_id" ]; then
    mkdir "$work/scan"
    # A failure leaves the folder empty, and the issue says so below; the other sections still get written.
    gh run download "$scan_id" --repo "$backend_repo" --pattern 'image-scan-third-party-*' --dir "$work/scan" || true

    # Every image an open Dependabot pull request moves, as `library/redis 8.12.2-alpine 273 <url>`, from the sentence
    # "Updates `library/redis` from 8.10.3-alpine to 8.12.2-alpine" (or "Bumps [library/redis](…) from …") in its body.
    # The pattern is applied here and not inside `--jq`, so that the test runs it on a real body. A pull request
    # with no such sentence is remembered: Dependabot may have reworded it, and then nobody knows what it moves.
    sentence='^(Updates|Bumps) \[?`?([A-Za-z0-9_./-]+)`?(\]\([^)]*\))? from `?[^ `]+`? to `?([^ `]+)'
    gh pr list --repo "$backend_repo" --author 'app/dependabot' --state open --limit 100 --json number,url,body \
        --jq '.[] | "@@PR \(.number) \(.url)", .body' > "$work/pulls"
    updates="" unread_pulls="" pull="" found=true
    while IFS= read -r line; do
        line="${line%$'\r'}"
        # Only our own pull request's address: a release note quoted in a body could look like a marker.
        if [[ $line =~ ^@@PR\ ([0-9]+)\ (.+)$ && ${BASH_REMATCH[2]} == "https://github.com/$backend_repo/pull/${BASH_REMATCH[1]}" ]]; then
            $found || unread_pulls+="${unread_pulls:+, }$pull"
            number="${BASH_REMATCH[1]}" url="${BASH_REMATCH[2]}" found=false
            pull="[#$number]($url)"
        elif [[ $line =~ $sentence ]]; then
            updates+="${BASH_REMATCH[2]} ${BASH_REMATCH[4]%.} $number $url"$'\n'
            found=true
        fi
    done < "$work/pulls"
    $found || unread_pulls+="${unread_pulls:+, }$pull"

    for folder in "$work"/scan/image-scan-third-party-*/; do
        [ -d "$folder" ] || continue
        read_reports=$((read_reports + 1))
        report="${folder}grype-report.md"
        if ! grep '^### ' "$report" >/dev/null 2>&1; then
            slug="${folder%/}"
            no_report+="- ${slug##*/image-scan-third-party-}"$'\n'
            continue
        fi
        holes="$(grep '^| Critical |' "$report" || true)"
        [ -n "$holes" ] || continue
        image="$(sed -n 's/^### //p' "$report")"
        # Dependabot names an image without its registry: a first part with a dot or a port (Docker's own rule).
        name="$image"
        [[ $name =~ ^[^/]*[.:][^/]*/ ]] && name="${name#*/}"
        if update="$(grep -m 1 "^${name%:*} " <<< "$updates")"; then
            read -r _ version number url <<< "$update"
            waiting="An update is waiting: [#$number]($url), to $version."
        elif [ -n "$unread_pulls" ]; then
            waiting="Not known if an update is waiting: the text of $unread_pulls could not be read."
        else
            waiting="No update is waiting."
        fi
        critical+="**$image** · $waiting"$'\n\n| Severity | Program | Hole | Repaired in |\n| --- | --- | --- | --- |\n'"$holes"$'\n\n'
    done
fi

# ---- the open Dependabot pull requests of both repositories ----

# One bullet per PR, under up to three headings: the groups that merge by themselves, the security updates, the rest.
# The first one is conditional: each repository switches merging on by itself, and the other's switch cannot be read.
# The title is Dependabot's, so it goes in as text, never as a command.
# A security update is known by a sentence Dependabot writes in its body; nothing else in the list tells it apart.
# https://cli.github.com/manual/gh_pr_list
dependabot_prs() {
    gh pr list --repo "$1" --author 'app/dependabot' --state open --limit 100 \
        --json title,url,baseRefName,body \
        --jq '
            def self_merging: .title | test("\\b(tested-images|dev-minor-patch) group\\b");
            def security: .body | contains("disable automated security fix PRs");
            def list($heading): if length == 0 then empty
                else "", "**\($heading)**", "", (.[] | "- [\(.title)](\(.url)) · `\(.baseRefName)`") end;
            (map(select(self_merging)) | list("Merge by themselves where `DEPENDABOT_AUTOMERGE` is `true` (there, look why one is still here), else wait for you")),
            (map(select(self_merging | not) | select(security)) | list("Security updates: they wait for you, with no delay of their own")),
            (map(select((self_merging or security) | not)) | list("Wait for you"))'
}

backend_prs="$(dependabot_prs "$backend_repo")"
frontend_prs="$(GH_TOKEN="$frontend_token" dependabot_prs "$frontend_repo")"

# ---- the issue body ----

body="$(
    if [ "$read_reports" -gt 0 ] && [ -z "$no_report$critical$behind$backend_prs$frontend_prs" ]; then
        echo "Nothing pending (checked $today)."
    else
        echo "Checked $today. Rewritten every week by \`.github/workflows/pending-updates.yml\`; nothing here is a failure."
        echo
        echo "## Critical holes in other people's images"
        echo
        if [ -z "$runs" ]; then
            echo "No scheduled image scan has finished yet."
        elif [ -z "$scan_id" ]; then
            echo "⚠ Not known: none of the last scheduled image scans left reports."
        elif [ "$read_reports" -eq 0 ]; then
            echo "⚠ Not known: the reports of the [scan of $scan_date]($scan_url) could not be read."
        else
            if [ -n "$critical" ]; then
                echo "From the [scan of $scan_date]($scan_url). Only a newer image repairs these: merge the waiting update."
                echo
                printf '%s' "$critical"
            elif [ -z "$no_report" ]; then
                echo "None in the [scan of $scan_date]($scan_url)."
            fi
            if [ -n "$no_report" ]; then
                echo "⚠ Not known: these images left no report in the [scan of $scan_date]($scan_url):"
                echo
                printf '%s' "$no_report"
            fi
        fi
        echo
        echo "## Open Dependabot pull requests"
        echo
        echo "### $backend_repo"
        echo "${backend_prs:-None.}"
        echo
        echo "### $frontend_repo"
        echo "${frontend_prs:-None.}"
        echo
        echo "## Pinned binaries behind upstream"
        echo
        if [ -z "$behind" ]; then
            echo "None."
        else
            echo "| Binary | Pinned | Latest | Released | Pinned in |"
            echo "| --- | --- | --- | --- | --- |"
            printf '%s' "$behind"
            echo
            echo "Read a release's notes before bumping; docs/build/dependency-vetting.md#pending-updates says how."
        fi
    fi
)"

if [ -s "${HEADROOM_FILE:-}" ]; then
    body="$body

## Jobs near their timeout

Median of each job's last 10 successful runs against its \`timeout-minutes\`; ⚠ from 75 %. Raise a cap on the
largest tier's measure, never by guess.

$(cat "$HEADROOM_FILE")"
fi

if $print_only; then
    printf '%s\n' "$body"
    exit 0
fi

body_file="$work/body.md"
printf '%s\n' "$body" > "$body_file"

# The issue is found by label, never by title, and is never closed: an empty week rewrites it to "Nothing pending".
number="$(gh issue list --repo "$backend_repo" --label pending-updates --state open --json number --jq '.[0].number // empty')"
if [ -n "$number" ]; then
    gh issue edit "$number" --repo "$backend_repo" --body-file "$body_file"
else
    # `--force` makes the label when it is missing and leaves it alone when it exists.
    gh label create pending-updates --repo "$backend_repo" --force \
        --description 'The weekly list of pending dependency and binary updates' --color 0e8a16
    gh issue create --repo "$backend_repo" --title 'Pending updates' --label pending-updates --body-file "$body_file"
fi
