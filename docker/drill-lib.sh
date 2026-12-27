#!/usr/bin/env bash
# The part every production-compose drill shares: a throwaway client with generated secrets, a
# `crew: boilerplate` label on every container it starts, a way to find a service's container, and a
# build whose images can be removed again (`k8s/rig.sh` uses that one too).
# Sourced, never run: `docker/deploy-drill.sh`, `docker/dependency-drill.sh` and `k8s/rig.sh` start with
#   . docker/drill-lib.sh
# after they have `cd`'d to the repo root and set `ENGINE`.
# Docs: docs/operate/deploy-and-rollback.md#the-drill

# The secrets that stay EMPTY in a drill, one per line: an empty file is "unset" for an integration, and
# the app boots without it. Every other secret the compose file names gets a random value, so a secret
# added to compose.production.yaml is generated here with no edit.
DRILL_EMPTY_SECRETS="restic_repository_env
oauth_google_client_secret
oauth_github_client_secret
antibot_altcha_secret
antibot_turnstile_secret
posthog_personal_api_key
alert_webhook_url
alert_heartbeat_token
alert_ntfy_url
alert_ntfy_token
alert_telegram_bot_token
alert_pushover_user_key
alert_pushover_token
backup_heartbeat_token"

# Creates `clients/$1` with a secret file per `secrets:` entry of compose.production.yaml and an `.env`.
# $2 = the published API port, $3 / $4 = the SMTP host and port the app mails through,
# $5 = the compose profiles (default `bundled`), $6 = NODE_SMTP_REQUIRE_TLS (default `true`;
# `false` only for a plain-SMTP sink such as mailpit).
drill_make_client() {
    local client="$1" port="$2" smtp_host="$3" smtp_port="$4" profiles="${5:-bundled}" smtp_require_tls="${6:-true}" name
    mkdir -p -m 0700 "clients/$client/secrets"
    # Every `file: ./clients/${COMPOSE_PROJECT_NAME}/secrets/<name>` line: the names compose will look for.
    for name in $(grep -oE 'secrets/[a-z_]+$' compose.production.yaml | cut -d/ -f2 | sort -u); do
        if grep -qx "$name" <<<"$DRILL_EMPTY_SECRETS"; then : >"clients/$client/secrets/$name"; else openssl rand -hex 32 >"clients/$client/secrets/$name"; fi
        chmod 0644 "clients/$client/secrets/$name"
    done
    # Garage reads its key from the environment only, so the .env carries the same value as the secret file.
    cat >"clients/$client/.env" <<E
COMPOSE_PROFILES=$profiles
MEDIA_SECRET_KEY=$(cat "clients/$client/secrets/media_secret_key")
NODE_PORT=$port
NODE_URL=https://api.example.com
NODE_FRONTEND_URL=https://app.example.com
NODE_CORS_ORIGIN=https://app.example.com
NODE_SMTP_HOST=$smtp_host
NODE_SMTP_PORT=$smtp_port
NODE_SMTP_REQUIRE_TLS=$smtp_require_tls
NODE_SMTP_USER=drill@example.com
NODE_SMTP_SENDER="Drill <drill@example.com>"
NODE_LEGAL_COUNTRY=IT
NODE_LEGAL_NAME=Deploy Drill S.r.l.
NODE_LEGAL_STREET=Via Roma 1
NODE_LEGAL_CITY=Bologna
NODE_LEGAL_ZIP=40121
NODE_SUPPORT_EMAIL=support@example.com
NODE_LEGAL_PHONE=+39 051 555 0100
E
}

# Writes the compose overlay `$2` for client `$1`: `crew: boilerplate` on every service of the active
# profiles (so a leftover is traced to its owner), plus the YAML in `$3` (extra services), when given.
drill_overlay() {
    local client="$1" file="$2" extra="${3:-}" service
    {
        echo "services:"
        for service in $(COMPOSE_PROJECT_NAME="$client" APP_IMAGE=unused \
            $ENGINE compose --env-file "clients/$client/.env" -f compose.yaml -f compose.production.yaml config --services); do
            echo "    $service: { labels: { crew: boilerplate } }"
        done
        if [ -n "$extra" ]; then echo "$extra"; fi
    } >"$file"
}

# The id of service `$2`'s container in compose project `$1` (empty when there is none).
drill_container_of() {
    $ENGINE ps -aq --filter "label=com.docker.compose.project=$1" --filter "label=com.docker.compose.service=$2" | head -n 1
}

# Removes everything compose project `$1` left, whatever state it is in: containers (and their
# anonymous volumes), named volumes, the network, and the client directory.
drill_remove_project() {
    local project="$1"
    $ENGINE ps -aq --filter "label=com.docker.compose.project=$project" | xargs -r $ENGINE rm -f -v >/dev/null 2>&1 || true
    $ENGINE volume ls -q --filter "label=com.docker.compose.project=$project" | xargs -r $ENGINE volume rm -f >/dev/null 2>&1 || true
    $ENGINE network ls -q --filter "label=com.docker.compose.project=$project" | xargs -r $ENGINE network rm >/dev/null 2>&1 || true
    rm -rf "clients/$project"
}

# Fails (returns 1) unless every container of compose project `$1` carries `crew=boilerplate`: the label
# is how a leftover is traced to its owner.
drill_assert_labelled() {
    local total labelled
    total="$($ENGINE ps -aq --filter "label=com.docker.compose.project=$1" | wc -l)"
    labelled="$($ENGINE ps -aq --filter "label=com.docker.compose.project=$1" --filter label=crew=boilerplate | wc -l)"
    [ "$total" -gt 0 ] && [ "$total" -eq "$labelled" ]
}

# Runs the build command after `$1`, showing its output and adding a copy to the log `$1`, which
# `drill_remove_built` reads. A Ctrl-C, a closed terminal or a TERM must not reach the engine (`setsid`)
# or cut the log (`tee` ignores them): a build cut half way leaves a working container that nothing
# names. It runs to its end; the caller, which traps those signals, exits after it.
drill_build() {
    local log="$1"
    shift
    setsid -w "$@" 2>&1 | (trap '' HUP INT TERM; exec tee -a "$log")
}

# Runs function `$1`, a removal, as a job of its own: a process group of its own, which a Ctrl-C does not
# reach. Ignoring the signal is not enough, since podman and kind listen for SIGINT again and stop half
# way. `</dev/null`: a background job that reads the terminal is stopped.
drill_apart() {
    set -m
    "$1" </dev/null &
    wait "$!" || true
    set +m
}

# Removes the images the builds in log `$1` committed, children first, and no other. Podman prints
# `--> <id>` per step, after `--> Using cache <id>` when that image was there already: not made here.
# An id with a name, tag or digest, stays: a `FROM`-only stage prints its base image, and another run
# may have tagged a layer since. `--no-prune`: a plain `rmi` also takes unnamed parents, however old.
# Another image built on a removed layer keeps working: only the record goes, shared layers stay.
# Docker's BuildKit commits no step images and prints no such line.
# https://docs.podman.io/en/latest/markdown/podman-rmi.1.html
drill_remove_built() {
    local log="$1" id
    [ -f "$log" ] || return 0
    for id in $(awk '$1 == "-->" && $2 == "Using" { cached = substr($4, 1, 12); next }
        $1 == "-->" && NF == 2 && length($2) == 12 && $2 !~ /[^0-9a-f]/ { if ($2 != cached) print $2; cached = "" }' \
        "$log" | tac); do
        [ -n "$($ENGINE image inspect --format '{{range .RepoTags}}{{.}}{{end}}{{range .RepoDigests}}{{.}}{{end}}' "$id" 2>/dev/null)" ] ||
            $ENGINE rmi --no-prune "$id" >/dev/null 2>&1 || true
    done
}
