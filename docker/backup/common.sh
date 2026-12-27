#!/usr/bin/env bash
# Shared by the backup scripts: the knobs with their defaults, restic's environment, the heartbeat,
# and the parser for the per-collection counts. Sourced, never run. Design: docs/operate/backups.md
#
# Knobs (docs/operate/backups.md#the-knobs):
#   BACKUP_REPOSITORY      any restic repository. Empty = dormant, nothing runs.
#   BACKUP_DATABASE        true | false. false when the database is not in this stack.
#   BACKUP_PRUNE           true | false. false when the repository is append-only (no `forget`).
#   BACKUP_KEEP_HOURLY / _DAILY / _WEEKLY / _MONTHLY   snapshots to keep.
#   BACKUP_STEP_TIMEOUT    how long one step of a scheduled job may run (24h, 90m; 0 = no limit).
#   BACKUP_HEARTBEAT_URL / _TOKEN                      off-host freshness check (Gatus external endpoint).
#                          BACKUP_HEARTBEAT_TOKEN_FILE names a file with the token and wins over it (an
#                          empty file is unset; a missing or unreadable one stops the job).
#   BACKUP_HOST            the restic `--host` label; one stack = one host.
#   restic_repository_env  secret file of `NAME=value` lines: RESTIC_REST_USERNAME / _PASSWORD, AWS_* keys.

set -euo pipefail

# restic reads these itself. https://restic.readthedocs.io/en/stable/040_backup.html#environment-variables
export RESTIC_REPOSITORY="${BACKUP_REPOSITORY:-}"
export RESTIC_PASSWORD_FILE="${RESTIC_PASSWORD_FILE:-/run/secrets/restic_password}"
export RESTIC_CACHE_DIR="${RESTIC_CACHE_DIR:-/cache}"

# The repository's own login (REST server user and password, S3 keys) as `NAME=value` lines in a
# secret file, so none of it sits in the container's environment where `docker inspect` shows it.
# Empty for a local disk. https://restic.readthedocs.io/en/stable/030_preparing_a_new_repo.html
REPOSITORY_ENV_FILE="${BACKUP_REPOSITORY_ENV_FILE:-/run/secrets/restic_repository_env}"
if [ -s "$REPOSITORY_ENV_FILE" ]; then
    set -a
    # shellcheck disable=SC1090
    source "$REPOSITORY_ENV_FILE"
    set +a
fi

# This stack's label on every snapshot. `restic forget` groups by it, so two stacks sharing a
# repository never prune each other.
BACKUP_HOST="${BACKUP_HOST:-${COMPOSE_PROJECT_NAME:-stack}}"

# The media bucket (the promoted images). Empty endpoint = no bucket in this stack, nothing mirrored.
# It is mirrored into a folder of its own volume, and that folder is what restic backs up: the
# mirror is incremental, so a run copies only what changed, and the snapshot's path never moves.
# Not the cache volume: restic never backs up its own cache directory.
MEDIA_ENDPOINT="${BACKUP_MEDIA_ENDPOINT:-}"
MEDIA_BUCKET="${BACKUP_MEDIA_BUCKET:-media}"
MEDIA_REGION="${BACKUP_MEDIA_REGION:-garage}"
MEDIA_ACCESS_KEY_ID="${BACKUP_MEDIA_ACCESS_KEY_ID:-}"
MEDIA_SECRET_KEY_FILE="${BACKUP_MEDIA_SECRET_KEY_FILE:-/run/secrets/media_secret_key}"
MEDIA_MIRROR_DIR="${BACKUP_MEDIA_MIRROR_DIR:-/media-mirror}"

# Wait for a busy repository's lock instead of failing: a prune on the other side holds it briefly.
LOCK_WAIT="${BACKUP_LOCK_WAIT:-10m}"

# The database login: the `backup` role, never root. TLS against the stack's own CA.
MONGO_HOST="${BACKUP_MONGO_HOST:-database}"
MONGO_PORT="${BACKUP_MONGO_PORT:-27017}"
MONGO_USER="${MONGO_BACKUP_USER:-backup}"
MONGO_PASSWORD_FILE="${MONGO_BACKUP_PASSWORD_FILE:-/run/secrets/mongo_backup_password}"
MONGO_CA_FILE="${BACKUP_MONGO_CA_FILE:-/ca-dir/mongo-ca.crt}"

# Prints one timestamped line. Goes to the container log, which Alloy ships.
log() {
    printf '%s [backup] %s\n' "$(date -u +%FT%TZ)" "$*"
}

# Reads the secret file `$2` names, for the variable `$1`, into `$SECRET_FROM_FILE`.
# Same rule as `secret-files.ts`:
#   - ONE trailing newline is dropped (what an editor or `echo` leaves). A global, not `$(...)`,
#     which would strip every trailing newline;
#   - an empty file gives an empty result, so the caller's plain variable stands;
#   - a file that is missing or unreadable is a failure, never a silent fallback: the job would
#     otherwise run with no credential.
secret_from_file() {
    local variable="$1" path="$2" content
    if [ ! -f "$path" ] || [ ! -r "$path" ]; then
        log "$variable: cannot read the secret file $path"
        return 1
    fi
    # The trailing `x` keeps `$(...)` from stripping newlines; it is removed again straight away.
    content="$(cat "$path"; printf x)"
    content="${content%x}"
    case "$content" in
        *$'\r\n') content="${content%$'\r\n'}" ;;
        *$'\n') content="${content%$'\n'}" ;;
    esac
    SECRET_FROM_FILE="$content"
}

# The heartbeat's bearer token: the plain variable, or the file named by BACKUP_HEARTBEAT_TOKEN_FILE
# when it holds anything. Resolved here, once, so an unreadable file stops the job at its start
# instead of inside `heartbeat`, whose failures are deliberately never fatal.
HEARTBEAT_TOKEN="${BACKUP_HEARTBEAT_TOKEN:-}"
if [ -n "${BACKUP_HEARTBEAT_TOKEN_FILE:-}" ]; then
    secret_from_file BACKUP_HEARTBEAT_TOKEN_FILE "$BACKUP_HEARTBEAT_TOKEN_FILE" || exit 1
    if [ -n "$SECRET_FROM_FILE" ]; then HEARTBEAT_TOKEN="$SECRET_FROM_FILE"; fi
fi

# How long one step may run. Empty = no limit: only `run_job` sets it, so a restore is never stopped.
STEP_TIMEOUT=""

# Runs one step: `$@` is a program with its arguments, never a shell function. Over the limit it is
# asked to stop, and forced to 30 seconds later: exit 124 or 137, and `set -e` ends the job there.
#   gnutimeout  GNU's `timeout`. Ubuntu's `timeout` is the Rust one, whose forced stop reaches the
#               program alone and leaves its child programs (`mongodump`) running.
#               https://www.gnu.org/software/coreutils/manual/html_node/timeout-invocation.html
#   unlock      a forced stop leaves restic's lock behind. `unlock` removes dead ones only, and here, in the
#               same container, this one is known dead at once. It opens the same repository, so it can
#               hang too: one minute. https://restic.readthedocs.io/en/stable/manual_rest.html
run_step() {
    if [ -z "$STEP_TIMEOUT" ]; then "$@"; return; fi
    local code=0
    gnutimeout --kill-after=30s "$STEP_TIMEOUT" "$@" || code=$?
    if [ "$code" -eq 124 ] || [ "$code" -eq 137 ]; then
        log "$1 stopped (exit $code): over the limit of $STEP_TIMEOUT, or killed from outside" >&2
        gnutimeout --signal=KILL 1m restic unlock >&2 || log "restic unlock failed: a lock may be left" >&2
    fi
    return "$code"
}

# restic with the repository lock wait applied.
# https://restic.readthedocs.io/en/stable/manual_rest.html (--retry-lock)
restic_run() {
    run_step restic --retry-lock "$LOCK_WAIT" "$@"
}

# Creates the repository on the very first run. restic exits 10 when it does not exist; any other
# failure (bad password, unreachable server) must stay a failure, so only 10 triggers `init`.
# https://restic.readthedocs.io/en/stable/075_scripting.html#exit-codes
ensure_repository() {
    local code=0
    run_step restic cat config >/dev/null || code=$?
    if [ "$code" -eq 10 ]; then
        log "repository does not exist yet, creating it"
        run_step restic init
    elif [ "$code" -ne 0 ]; then
        log "cannot open the repository (restic exit $code)"
        return "$code"
    fi
}

# Tells the off-host Gatus whether the job worked. Empty URL = off, no warning.
# The URL is the external endpoint WITH `?success=true` (same shape as ALERT_HEARTBEAT_URL);
# failure swaps it for `success=false` and adds the reason.
# https://github.com/TwiN/gatus#external-endpoints
heartbeat() {
    local outcome="$1" reason="${2:-}"
    local url="${BACKUP_HEARTBEAT_URL:-}"
    [ -n "$url" ] || return 0
    local token="$HEARTBEAT_TOKEN"
    local args=(--silent --show-error --fail --max-time 20 --retry 3 --request POST)
    if [ -n "$token" ]; then
        args+=(--header "Authorization: Bearer ${token}")
    fi
    if [ "$outcome" = fail ]; then
        url="${url/success=true/success=false}"
        args+=(--get --data-urlencode "error=${reason}")
    fi
    # A heartbeat that cannot be delivered is logged, never fatal: the silence IS the alarm.
    curl "${args[@]}" "$url" >/dev/null || log "heartbeat not delivered"
}

# Runs a job body; on any failure pings the heartbeat red with its name and exit code, on
# success green. `$1` names the job. The body runs as a background job and is waited for: bash
# switches `set -e` OFF for a function called inside `if`/`||`, which would let a failed `restic`
# step slide into the next one. In a background subshell `set -e` stays on.
# Turns the time limit of the steps on (`run_step`).
run_job() {
    local name="$1" code=0 started
    shift
    STEP_TIMEOUT="${BACKUP_STEP_TIMEOUT:-24h}"
    started=$(date +%s)
    log "$name: start"
    "$@" &
    wait $! || code=$?
    if [ "$code" -eq 0 ]; then
        log "$name: done in $(($(date +%s) - started))s"
        heartbeat ok
    else
        log "$name: FAILED (exit $code) after $(($(date +%s) - started))s"
        heartbeat fail "$name failed (exit $code)"
    fi
    return "$code"
}

# Runs rclone against an S3-compatible server: `$1` endpoint, `$2` access key id, `$3` the file holding
# the secret key, the rest goes to rclone verbatim (`s3_rclone ... sync :s3:media /dir`).
# The remote is the on-the-fly `:s3:` form with its options in `RCLONE_S3_*`, so no config file holds
# the secret and `ps` never shows it. `provider=Other` is any S3-compatible server, Garage included.
# https://rclone.org/s3/#s3-provider  https://rclone.org/docs/#environment-variables
s3_rclone() {
    local endpoint="$1" key_id="$2" secret_file="$3"
    shift 3
    secret_from_file "$secret_file" "$secret_file" || return 1
    (
        export RCLONE_S3_PROVIDER=Other RCLONE_S3_ENDPOINT="$endpoint" RCLONE_S3_REGION="$MEDIA_REGION" \
            RCLONE_S3_ACCESS_KEY_ID="$key_id" RCLONE_S3_SECRET_ACCESS_KEY="$SECRET_FROM_FILE" RCLONE_S3_ENV_AUTH=false
        run_step rclone "$@"
    )
}

# Writes the mongodump/mongorestore config file holding the password, 0600, in a private temp
# dir. The tools read `password:` from it, so it never appears in `ps` or `/proc/*/cmdline`.
# https://www.mongodb.com/docs/database-tools/mongodump/#std-option-mongodump.--config
write_mongo_config() {
    local dir="$1"
    (
        umask 077
        printf 'password: "%s"\n' "$(tr -d '\n' <"$MONGO_PASSWORD_FILE")" >"$dir/mongo.yaml"
    )
}

# Reads a mongodump/mongorestore log and prints `namespace<TAB>documents`, one per collection.
# Lines look like `done dumping api.users (12 documents)` and
# `finished restoring api.users (12 documents, 0 failures)`.
count_lines() {
    sed -n -E 's/.*(done dumping|finished restoring) ([^ ]+) \(([0-9]+) documents?.*/\2\t\3/p' | sort
}
