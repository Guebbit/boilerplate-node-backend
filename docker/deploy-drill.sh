#!/usr/bin/env bash
# End-to-end proof of docker/deploy.sh on the real production compose file, with a throwaway client:
#   1. deploy an image built here under a name of its own: healthy, `/livez` answers, the log records it
#   2. deploy a broken image (the same image with a CMD that exits): refused, and the first image
#      is running again ("auto-rollback" in the log, exit 1)
#   3. deploy a second good image, then `--rollback`: the first image runs again ("rollback")
# In 1 and 3 the `worker` is also healthy, is the broker's one consumer of the mail queue and serves
# its Prometheus scrape behind the token, and the `worker-heavy` is the one consumer of the image queue.
# The client has generated secrets and lives under `clients/` (gitignored); the stack, its volumes,
# the drill images, the layers its builds added and the client directory are all removed at the end,
# whatever happened. Images that were there before, or that the run only pulled, stay. A Ctrl-C, a
# closed terminal or a TERM during a build takes effect when that build ends.
# Every container carries `crew=boilerplate` (so a leftover is traced to its owner), from the overlay deploy.sh layers on.
# Run it: `npm run deploy:drill`. Docs: docs/operate/deploy-and-rollback.md#the-drill
set -euo pipefail

cd "$(dirname "$0")/.."

ENGINE="${CONTAINER_ENGINE:-podman}"
# shellcheck source=docker/drill-lib.sh
. docker/drill-lib.sh
CLIENT="boilerplate-deploy-drill-$$"
PORT="${DEPLOY_DRILL_PORT:-3996}"
DIR="clients/$CLIENT"
TMP="$(mktemp -d)"
PASS=0
export DEPLOY_TIMEOUT="${DEPLOY_TIMEOUT:-300}"

# Prints a step heading.
step() { printf '\n=== %s\n' "$*"; }

# Fails the drill with a message.
die() { printf 'DEPLOY DRILL FAILED: %s\n' "$*" >&2; exit 1; }

# Removes what the drill made. `--no-prune`: the only images to go are the drill's tags and what
# `drill_remove_built` reads from the log.
remove_drill() {
    COMPOSE_PROJECT_NAME="$CLIENT" APP_IMAGE=unused \
        $ENGINE compose --env-file "$DIR/.env" -f compose.yaml -f compose.production.yaml down -v --remove-orphans >/dev/null 2>&1 || true
    drill_remove_project "$CLIENT"
    for tag in "${DRILL_TAGS[@]:-}"; do [ -n "$tag" ] && $ENGINE rmi -f --no-prune "$tag" >/dev/null 2>&1 || true; done
    drill_remove_built "$TMP/built.log"
    rm -rf "$TMP"
}

# Removes the stack, its volumes, the drill images and the client directory, whatever happened.
cleanup() {
    local code=$?
    # A second signal must not cut the removal short.
    trap '' HUP INT TERM
    if [ -n "${DEPLOY_DRILL_KEEP:-}" ]; then echo "kept: client $CLIENT, tmp $TMP"; return; fi
    drill_apart remove_drill
    if [ "$code" -eq 0 ] && [ "$PASS" -eq 1 ]; then echo "DEPLOY DRILL PASSED"; else echo "DEPLOY DRILL DID NOT PASS (exit $code)" >&2; fi
    exit "$code"
}
DRILL_TAGS=()
trap cleanup EXIT
trap 'exit 130' HUP INT TERM

# Runs docker/deploy.sh and keeps its exit code in $deploy_code instead of aborting the drill.
deploy() {
    set +e
    DEPLOY_COMPOSE_OVERLAY="$TMP/labels.yaml" docker/deploy.sh "$CLIENT" "$@"
    deploy_code=$?
    set -e
}

# The id of a service's container in the drill stack.
container_of() { drill_container_of "$CLIENT" "$1"; }

# The image the running `app` was created from.
running_image() { $ENGINE inspect --format '{{.Config.Image}}' "$(container_of app)"; }

# Fails unless `app` runs an image whose name ends in $1 (a local build is reported as `localhost/<name>`).
assert_running() {
    local actual
    actual="$(running_image)"
    case "$actual" in *"$1") echo "app runs $actual" ;; *) die "expected app to run $1, found $actual" ;; esac
}

# Fails unless the last line of the deploy log is event $1 for an image ending in $2.
assert_log_tail() {
    local event image
    read -r _ event image <<<"$(tail -n 1 "$DIR/deploys.log")"
    [ "$event" = "$1" ] || die "expected the log to end with '$1', found '$event $image'"
    case "$image" in *"$2") ;; *) die "expected the log to end with an image ending in $2, found $image" ;; esac
}

# Fails unless the API answers `/livez` on the published loopback port.
assert_alive() { curl -fsS "http://127.0.0.1:$PORT/livez" >/dev/null || die "/livez does not answer on port $PORT"; }

# Fails unless exactly one consumer is bound to the mail queue. `app` only publishes, so that one is
# the `worker`: a job sent now is taken by it, never by the web copy. `deploy.sh` already waited for the
# worker's own `/livez`; this is the proof it is also attached to the broker. The queue is declared by
# the consumer that binds it, so a few polls: the bind follows the health listener by a moment.
assert_worker_consuming() {
    local consumers="" attempt
    for attempt in $(seq 1 15); do
        consumers="$($ENGINE exec "$(container_of queue)" rabbitmqctl list_queues name consumers 2>/dev/null | awk '$1 == "worker.email.send" { print $2 }')"
        [ "$consumers" = 1 ] && { echo "worker.email.send has 1 consumer (the worker)"; return; }
        sleep 2
    done
    die "worker.email.send has '${consumers:-no}' consumers, expected exactly 1 (the worker)"
}

# Fails unless exactly one consumer is bound to the image-digest queue: the `worker-heavy`, and only it
# (the `worker` takes the light and external kinds). The same polling as above, for the same reason.
assert_heavy_worker_consuming() {
    local consumers="" attempt
    for attempt in $(seq 1 15); do
        consumers="$($ENGINE exec "$(container_of queue)" rabbitmqctl list_queues name consumers 2>/dev/null | awk '$1 == "worker.image.digest" { print $2 }')"
        [ "$consumers" = 1 ] && { echo "worker.image.digest has 1 consumer (the worker-heavy)"; return; }
        sleep 2
    done
    die "worker.image.digest has '${consumers:-no}' consumers, expected exactly 1 (the worker-heavy)"
}

# Fails unless the worker serves its Prometheus scrape behind the same bearer token as the API: two
# alert counters move only in the worker, and nothing else would notice a scrape that went missing.
# Run inside the container, where the token file is mounted and the port is the worker's own.
assert_worker_scrape() {
    $ENGINE exec "$(container_of worker)" node -e "
        const port = process.env.NODE_WORKER_PORT || 3010;
        const url = 'http://127.0.0.1:' + port + '/observability/metrics';
        const token = require('node:fs').readFileSync('/run/secrets/metrics_token', 'utf8').trim();
        Promise.all([fetch(url), fetch(url, { headers: { Authorization: 'Bearer ' + token } })])
            .then(([anonymous, scraper]) => process.exit(anonymous.status === 401 && scraper.status === 200 ? 0 : 1))
            .catch(() => process.exit(1));
    " || die "the worker's /observability/metrics did not answer 401 without the token and 200 with it"
    echo "the worker's scrape answers 401 without the token and 200 with it"
}

# Proves the two prunes of docker/deploy-prune.sh delete only the client's own old images. Two clients on one
# host, tiny local images (no deploy, no stack): client A's prune must leave client B's images, B's rollback
# tag included, and the unscoped names the other drills use (`boilerplate-backup:drill`,
# `boilerplate-api:dependency-drill-*`) alone, and must remove A's own stale ones.
# deploy.sh runs the prunes only on the build-here path, which the drill's deploys never take.
assert_prune_scoped() {
    local a="boilerplate-api-$CLIENT" b="boilerplate-api-$CLIENT-b"
    local backup_a="boilerplate-backup-$CLIENT" backup_b="boilerplate-backup-$CLIENT-b"
    local other_backup="boilerplate-backup:drill-$$" other_api="boilerplate-api:dependency-drill-$$"
    local survivors=("$a:good" "$a:latest" "$b:good" "$b:stale" "$backup_a:current" "$backup_a:latest" "$backup_b:current" "$backup_b:stale" "$other_backup" "$other_api")
    local gone=("$a:stale" "$backup_a:stale") tag
    # The prunes' inputs, as deploy.sh sets them for client A: the last good image, one kept.
    local ENGINE="$ENGINE" KEEP=1 IMAGE_REPO="$a" BACKUP_REPO="$backup_a" BACKUP_IMAGE="$backup_a:current" log_file="$TMP/prune-deploys.log"
    printf '2026-01-01T00:00:00Z deploy %s:old\n2026-01-02T00:00:00Z deploy %s:good\n' "$a" "$a" >"$log_file"
    # The client name makes the image this run's own, so removing its tags can take no older one.
    printf 'FROM scratch\nLABEL purpose=deploy-drill-prune client=%s\n' "$CLIENT" >"$TMP/prune.Dockerfile"
    DRILL_TAGS+=("$a:good")
    drill_build "$TMP/built.log" $ENGINE build -f "$TMP/prune.Dockerfile" -t "$a:good" "$TMP"
    for tag in "${survivors[@]}" "${gone[@]}"; do
        $ENGINE tag "$a:good" "$tag"
        DRILL_TAGS+=("$tag")
    done
    # shellcheck source=docker/deploy-prune.sh
    . docker/deploy-prune.sh
    prune_images
    prune_backup_images
    for tag in "${survivors[@]}"; do $ENGINE image inspect "$tag" >/dev/null 2>&1 || die "the prune for $CLIENT removed $tag"; done
    for tag in "${gone[@]}"; do if $ENGINE image inspect "$tag" >/dev/null 2>&1; then die "the prune for $CLIENT left $tag"; fi; done
    echo "the prune removed only $CLIENT's stale images: ${gone[*]}"
}

# Builds a derived image: the first image plus the Dockerfile lines in $2, tagged $1.
derive() {
    printf 'FROM %s\n%s\n' "$FIRST_IMAGE" "$2" >"$TMP/Dockerfile"
    DRILL_TAGS+=("$1")
    drill_build "$TMP/built.log" $ENGINE build -f "$TMP/Dockerfile" -t "$1" "$TMP"
}

step "the prunes touch only their own client's images"
assert_prune_scoped

step "a throwaway client with generated secrets"
if curl -fsS "http://127.0.0.1:$PORT/livez" >/dev/null 2>&1; then die "port $PORT is already in use"; fi
drill_make_client "$CLIENT" "$PORT" smtp.invalid 587
drill_overlay "$CLIENT" "$TMP/labels.yaml"

step "deploy 1: build the image here and start the stack"
# Built and named here, never left to deploy.sh: its own tag is the git sha, which another stack on this
# machine may use, and a deploy with no image prunes its client's old boilerplate-api-<client> tags.
FIRST_IMAGE="boilerplate-api:deploy-drill-$$"
DRILL_TAGS+=("$FIRST_IMAGE")
# `$ENGINE build`, not `compose build`: compose hands the build to the engine's service, which keeps the
# build container of a failed step. The label makes the image this run's own, as in the prune step.
drill_build "$TMP/built.log" $ENGINE build -f docker/Dockerfile --target runtime --label "drill=$CLIENT" -t "$FIRST_IMAGE" .
deploy "$FIRST_IMAGE"
[ "$deploy_code" -eq 0 ] || die "the first deploy exited $deploy_code"
assert_log_tail deploy "${FIRST_IMAGE##*:}"
assert_running "${FIRST_IMAGE##*:}"
assert_alive
drill_assert_labelled "$CLIENT" || die "a container of the stack has no crew=boilerplate label"
assert_worker_consuming
assert_heavy_worker_consuming
assert_worker_scrape

# `app`, `worker`, `worker-heavy`, `cron` and `setup` read the whole client `.env`, so a plain `NODE_X=value` left in it would
# show in `inspect`, even though the file wins over it (secret-files.ts). Production refused to boot above without
# the pseudonym key (and the device-cookie secret where the account module is present); this proves no value, only the paths, reached the containers.
step "no secret value in the environment of app, worker, worker-heavy, cron or setup"
for service in app worker worker-heavy cron setup; do
    env_dump="$($ENGINE inspect --format '{{range .Config.Env}}{{println .}}{{end}}' "$(container_of "$service")")"
    echo "$env_dump" | grep -qx 'NODE_PSEUDONYM_KEY_FILE=/run/secrets/pseudonym_key' ||
        die "$service has no NODE_PSEUDONYM_KEY_FILE"
    # The device-cookie secret belongs to the account module: no module, no file to check.
    if test -d src/modules/account; then
        echo "$env_dump" | grep -qx 'NODE_DEVICE_COOKIE_SECRET_FILE=/run/secrets/device_cookie_secret' ||
            die "$service has no NODE_DEVICE_COOKIE_SECRET_FILE"
    fi
    echo "$env_dump" | grep -qx 'NODE_SMTP_PASS_FILE=/run/secrets/smtp_password' ||
        die "$service has no NODE_SMTP_PASS_FILE"
    # A secret that arrives as a file (`NAME_FILE`) must not also sit in the environment as `NAME`.
    # Derived from the `_FILE` entries, so no tier keeps a list of its own secret names.
    for secret in $(echo "$env_dump" | sed -n -E 's/^([A-Z0-9_]+)_FILE=.*/\1/p'); do
        if echo "$env_dump" | grep -q "^${secret}="; then
            die "$service holds $secret as a value in its environment"
        fi
    done
done

step "deploy 2: an image that exits at once is refused and the first one comes back"
derive "boilerplate-api:drill-broken-$$" 'CMD ["node", "-e", "process.exit(1)"]'
deploy "boilerplate-api:drill-broken-$$"
[ "$deploy_code" -eq 1 ] || die "the broken deploy exited $deploy_code, expected 1"
assert_log_tail auto-rollback "${FIRST_IMAGE##*:}"
assert_running "${FIRST_IMAGE##*:}"
assert_alive

step "deploy 3: a second good image"
derive "boilerplate-api:drill-second-$$" 'ENV DEPLOY_DRILL=second'
deploy "boilerplate-api:drill-second-$$"
[ "$deploy_code" -eq 0 ] || die "the second deploy exited $deploy_code"
assert_log_tail deploy "drill-second-$$"
assert_running "drill-second-$$"
assert_alive

step "--rollback: back to the first image, without running setup"
setup_before="$(container_of setup)"
deploy --rollback
[ "$deploy_code" -eq 0 ] || die "--rollback exited $deploy_code"
assert_log_tail rollback "${FIRST_IMAGE##*:}"
assert_running "${FIRST_IMAGE##*:}"
assert_alive
assert_worker_consuming
[ "$(container_of setup)" = "$setup_before" ] || die "--rollback recreated setup"

PASS=1
