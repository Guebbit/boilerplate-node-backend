#!/usr/bin/env bash
# End-to-end proof of what the app does while one of its backing services is down, on the real production
# compose file, with a throwaway client. For `database`, `cache`, `queue` and `limits` (the rate-limit
# Redis) in turn (one at a time):
#   1. baseline: `/readyz` answers 200, a read (`GET /notes`) and a write (`POST /notes`) work, both signed
#      in with the throwaway client's admin key
#   2. stop the service: `/readyz` is 503 for the database (it reads the Mongo connection only) and stays
#      200 for the other three
#   3. a read and a write each answer inside the 5 s server-selection limit (the database: 503)
#   4. start the service: `/readyz` is 200 again, and a read and a write work
# Then, with the rate-limit Redis down again and the note-create budget set to 3, four note creates
# answer 201, 201, 201 and 429 with a `Retry-After`: the budget still refuses from the process's memory.
# The drill reports what it sees. A surprise is a FINDING, printed and counted: it is a card for the
# owner, never an auto-fix, and it makes the drill exit 1.
# The client has generated secrets and lives under `clients/` (gitignored); the stack, its volumes, the
# drill image and the client directory are all removed at the end, whatever happened.
# Every container carries `crew=boilerplate`, so a leftover is traced to its owner.
# Run it: `npm run dependency:drill`. Docs: docs/operate/dependency-drill.md
set -euo pipefail

cd "$(dirname "$0")/.."

ENGINE="${CONTAINER_ENGINE:-podman}"
# shellcheck source=docker/drill-lib.sh
. docker/drill-lib.sh
PROJECT="boilerplate-dependency-drill-$$"
PORT="${DEPENDENCY_DRILL_PORT:-3997}"
IMAGE="boilerplate-api:dependency-drill-$$"
# The admin key the throwaway client signs in with: 32 random bytes as hex, what `NODE_ADMIN_KEY` asks for.
ADMIN_KEY="$(openssl rand -hex 32)"
# A read or a write must answer within this (the 5 s server-selection limit plus a second for the round trip).
ANSWER_BUDGET_MS=6000
# How long a service has to come back after it is started.
RECOVERY_SECONDS="${DEPENDENCY_DRILL_RECOVERY_SECONDS:-180}"
TMP="$(mktemp -d)"
PASS=0
FINDINGS=()
WRITES=0

# Prints a step heading.
step() { printf '\n=== %s\n' "$*"; }

# Fails the drill with a message: the drill itself is broken, not the app.
die() { printf 'DEPENDENCY DRILL FAILED: %s\n' "$*" >&2; exit 1; }

# Records something the app did that the docs do not promise. The drill goes on and fails at the end.
finding() {
    FINDINGS+=("$*")
    printf 'FINDING: %s\n' "$*" >&2
}

# Removes what the drill made.
remove_drill() {
    compose down -v --remove-orphans >/dev/null 2>&1 || true
    drill_remove_project "$PROJECT"
    $ENGINE rmi -f --no-prune "$IMAGE" >/dev/null 2>&1 || true
    drill_remove_built "$TMP/built.log"
    rm -rf "$TMP"
}

# Removes the stack, its volumes, the drill image and the client directory, whatever happened.
cleanup() {
    local code=$?
    # A second signal must not cut the removal short.
    trap '' HUP INT TERM
    if [ -n "${DEPENDENCY_DRILL_KEEP:-}" ]; then echo "kept: project $PROJECT, tmp $TMP"; return; fi
    drill_apart remove_drill
    if [ "$code" -eq 0 ] && [ "$PASS" -eq 1 ]; then
        echo "DEPENDENCY DRILL PASSED"
    elif [ "${#FINDINGS[@]}" -gt 0 ]; then
        printf 'DEPENDENCY DRILL FOUND %s THING(S) TO CARD:\n' "${#FINDINGS[@]}" >&2
        printf '  - %s\n' "${FINDINGS[@]}" >&2
    else
        echo "DEPENDENCY DRILL DID NOT PASS (exit $code)" >&2
    fi
    exit "$code"
}
trap cleanup EXIT
trap 'exit 130' HUP INT TERM

# Compose for this project, with the overlay (labels) layered last.
compose() {
    COMPOSE_PROJECT_NAME="$PROJECT" APP_IMAGE="$IMAGE" \
        $ENGINE compose --env-file "clients/$PROJECT/.env" -f compose.yaml -f compose.production.yaml -f "$TMP/overlay.yaml" "$@"
}

# The id of a service's container in the drill stack.
container_of() { drill_container_of "$PROJECT" "$1"; }

# Calls the API with method $1 and path $2 (and JSON body $3). Sets `status` and `millis`, and leaves
# the body in $TMP/body and the response headers in $TMP/headers. A call that gets no answer in 30 s is status 000.
call() {
    local args=(-sS -o "$TMP/body" -D "$TMP/headers" -w '%{http_code} %{time_total}' --max-time 30 -H "Authorization: Bearer $ADMIN_KEY" -X "$1")
    if [ -n "${3:-}" ]; then args+=(-H 'Content-Type: application/json' -d "$3"); fi
    local out
    out="$(curl "${args[@]}" "http://127.0.0.1:$PORT$2" 2>/dev/null)" || out="000 30"
    status="${out%% *}"
    millis="$(awk -v s="${out##* }" 'BEGIN { printf "%d", s * 1000 }')"
}

# Reads the notes list. Sets `status` and `millis`.
read_notes() {
    call GET /notes
}

# Writes a note: $1 names it. Sets `status` and `millis`.
write_note() {
    WRITES=$((WRITES + 1))
    call POST /notes "{\"title\":\"drill $1 $WRITES\",\"body\":\"written by the dependency drill\"}"
}

# Waits up to $RECOVERY_SECONDS for `/readyz` to answer $1. Prints how long it took; fails when it never did.
wait_readyz() {
    local deadline=$((SECONDS + ${2:-$RECOVERY_SECONDS})) from=$SECONDS
    while [ "$SECONDS" -lt "$deadline" ]; do
        call GET /readyz
        if [ "$status" = "$1" ]; then echo "/readyz answered $1 after $((SECONDS - from)) s"; return 0; fi
        sleep 1
    done
    return 1
}

# Checks that a call set by `call` answered with status $2 (a class like `2xx` is matched on its first digit)
# inside the budget. $1 names the call.
expect_answer() {
    local what="$1" want="$2" dependency="$3"
    echo "$what: $status in ${millis} ms"
    case "$want" in
        2xx) [ "${status:0:1}" = 2 ] || finding "$dependency down: $what answered $status, expected 2xx" ;;
        *) [ "$status" = "$want" ] || finding "$dependency down: $what answered $status, expected $want" ;;
    esac
    if [ "$millis" -gt "$ANSWER_BUDGET_MS" ]; then finding "$dependency down: $what took $millis ms, the budget is $ANSWER_BUDGET_MS ms"; fi
}

# Drills one dependency: $1 = the compose service, $2 = what `/readyz` answers while it is down.
drill() {
    local service="$1" ready_down="$2" id
    id="$(container_of "$service")"
    [ -n "$id" ] || die "no $service container in the stack"

    step "$service: baseline"
    call GET /readyz
    [ "$status" = 200 ] || die "/readyz answers $status before $service is touched"
    read_notes
    [ "$status" = 200 ] || die "GET /notes answers $status before $service is touched ($(cat "$TMP/body"))"
    write_note "$service-baseline"
    [ "$status" = 201 ] || die "POST /notes answers $status before $service is touched ($(cat "$TMP/body"))"
    echo "ready, a read and a write work"

    step "$service: stopped"
    $ENGINE stop -t 5 "$id" >/dev/null
    if [ "$ready_down" = 503 ]; then
        wait_readyz 503 60 || finding "$service down: /readyz never answered 503 in 60 s"
    else
        # The app has no signal to react to; give a dropped connection time to be noticed, then look.
        sleep 10
        call GET /readyz
        echo "/readyz: $status"
        [ "$status" = "$ready_down" ] || finding "$service down: /readyz answered $status, expected $ready_down"
    fi
    read_notes
    if [ "$service" = database ]; then expect_answer "read GET /notes" 503 "$service"; else expect_answer "read GET /notes" 200 "$service"; fi
    write_note "$service-down"
    if [ "$service" = database ]; then expect_answer "write POST /notes" 503 "$service"; else expect_answer "write POST /notes" 2xx "$service"; fi

    step "$service: started again"
    $ENGINE start "$id" >/dev/null
    wait_readyz 200 || finding "$service: /readyz never answered 200 in $RECOVERY_SECONDS s after the restart"
    read_notes
    expect_answer "read GET /notes after the restart" 200 "$service after the restart"
    write_note "$service-after"
    expect_answer "write POST /notes after the restart" 201 "$service after the restart"
}

# The note-create budget with `limits` down: the in-memory fallback must still refuse, not wave writes through.
# The earlier phases wrote notes through Redis, so the app restarts with the budget at 3 and an empty
# counter; a budget is read at boot, and every create the limiter admits counts.
drill_limit_holds() {
    local id attempt
    step "limits: the note-create budget refuses with the store down"
    echo "NODE_NOTE_RATE_LIMIT_MAX=3" >>"clients/$PROJECT/.env"
    # `--force-recreate` makes compose read the changed `.env` into a new container; `--no-deps` leaves the stack alone.
    compose up -d --no-build --no-deps --force-recreate app >/dev/null
    wait_readyz 200 || die "/readyz never answered 200 after the app restarted with the note budget at 3"
    id="$(container_of limits)"
    [ -n "$id" ] || die "no limits container in the stack"
    $ENGINE stop -t 5 "$id" >/dev/null
    for attempt in 1 2 3 4; do
        write_note "limits-budget"
        if [ "$attempt" -lt 4 ]; then expect_answer "create $attempt of 3" 201 limits; else expect_answer "create 4 (over the budget)" 429 limits; fi
    done
    if [ "$status" = 429 ]; then
        grep -qi '^retry-after:' "$TMP/headers" || finding "limits down: the refused create carries no Retry-After"
    fi
}

step "a throwaway client and the app image"
if curl -sS -o /dev/null "http://127.0.0.1:$PORT/" 2>/dev/null; then die "port $PORT is already in use"; fi
# No mail leaves the drill: the empty tier mails nothing on a note write, so the SMTP host is a name nobody answers.
drill_make_client "$PROJECT" "$PORT" smtp.invalid 587
echo "NODE_ADMIN_KEY=$ADMIN_KEY" >>"clients/$PROJECT/.env"
drill_overlay "$PROJECT" "$TMP/overlay.yaml"
# `$ENGINE build`, not `compose build`: its log names the unnamed images to remove, and the engine's
# own service would keep the build container of a failed step.
drill_build "$TMP/built.log" $ENGINE build -f docker/Dockerfile --target runtime --label "drill=$PROJECT" -t "$IMAGE" .

step "boot the stack"
DEPLOY_COMPOSE_OVERLAY="$TMP/overlay.yaml" DEPLOY_TIMEOUT="${DEPLOY_TIMEOUT:-300}" docker/deploy.sh "$PROJECT" "$IMAGE" ||
    die "docker/deploy.sh did not bring the stack up"
wait_readyz 200 60 || die "/readyz never answered 200 on the fresh stack"
drill_assert_labelled "$PROJECT" || die "a container of the stack has no crew=boilerplate label"

drill database 503
drill cache 200
drill queue 200
drill limits 200
drill_limit_holds

[ "${#FINDINGS[@]}" -eq 0 ] || exit 1
PASS=1
