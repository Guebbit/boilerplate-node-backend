#!/usr/bin/env bash
# End-to-end proof of what the app does while one of its backing services is down, on the real production
# compose file, with a throwaway client and a mailpit sink in place of a mail server. For `database`,
# `cache`, `queue` and `limits` (the rate-limit Redis) in turn (one at a time):
#   1. baseline: `/readyz` answers 200, a read and a write work
#   2. stop the service: `/readyz` is 503 for the database (it reads the Mongo connection only) and stays
#      200 for the other three
#   3. a read and a write each answer inside the 5 s server-selection limit (the database: 503)
#   4. a signup made meanwhile is held, not lost: the cache, the broker or the limiter are down but the account is
#      created and its mail is queued (the database has no writes to hold)
#   5. start the service: `/readyz` is 200 again, and the held mail reaches the sink
# For `limits`, step 4 also reads `rate_limit_store_fallback_total` from the scrape endpoint: it must rise
# while the service is down, because the budgets then count in each process's memory. Only the `signup-*`
# namespaces are summed: the drill's own signups hit them.
# The drill reports what it sees. A surprise is a FINDING, printed and counted: it is a card for the
# owner, never an auto-fix, and it makes the drill exit 1.
# The client has generated secrets and lives under `clients/` (gitignored); the stack, its volumes, the
# drill image and the client directory are all removed at the end, whatever happened.
# Every container carries `crew=boilerplate` (CLAUDE.md § Containers).
# Run it: `npm run dependency:drill`. Docs: docs/operate/dependency-drill.md
set -euo pipefail

cd "$(dirname "$0")/.."

ENGINE="${CONTAINER_ENGINE:-podman}"
# shellcheck source=docker/drill-lib.sh
. docker/drill-lib.sh
PROJECT="boilerplate-dependency-drill-$$"
PORT="${DEPENDENCY_DRILL_PORT:-3997}"
MAIL_UI_PORT="${DEPENDENCY_DRILL_MAIL_PORT:-3998}"
IMAGE="boilerplate-api:dependency-drill-$$"
# The sink is the same mailpit the development stack pins, so the drill needs no second pin.
MAILPIT_IMAGE="$(sed -n -E 's/^ +image: (docker\.io\/axllent\/mailpit:.+)$/\1/p' compose.override.yaml)"
# A read or a write must answer within this (the 5 s server-selection limit plus a second for the round trip).
ANSWER_BUDGET_MS=6000
# How long a service has to come back, and a held mail to arrive, after it is started.
RECOVERY_SECONDS="${DEPENDENCY_DRILL_RECOVERY_SECONDS:-180}"
TMP="$(mktemp -d)"
PASS=0
FINDINGS=()
SIGNUPS=0
READS=0

# Prints a step heading.
step() { printf '\n=== %s\n' "$*"; }

# Fails the drill with a message: the drill itself is broken, not the app.
die() { printf 'DEPENDENCY DRILL FAILED: %s\n' "$*" >&2; exit 1; }

# Records something the app did that the docs do not promise. The drill goes on and fails at the end.
finding() {
    FINDINGS+=("$*")
    printf 'FINDING: %s\n' "$*" >&2
}

# Removes the stack, its volumes, the drill image and the client directory, whatever happened.
cleanup() {
    local code=$?
    if [ -n "${DEPENDENCY_DRILL_KEEP:-}" ]; then echo "kept: project $PROJECT, tmp $TMP"; return; fi
    compose down -v --remove-orphans >/dev/null 2>&1 || true
    drill_remove_project "$PROJECT"
    $ENGINE rmi -f "$IMAGE" >/dev/null 2>&1 || true
    rm -rf "$TMP"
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

# Compose for this project, with the overlay (labels and the mailpit sink) layered last.
compose() {
    COMPOSE_PROJECT_NAME="$PROJECT" APP_IMAGE="$IMAGE" \
        $ENGINE compose --env-file "clients/$PROJECT/.env" -f compose.yaml -f compose.production.yaml -f "$TMP/overlay.yaml" "$@"
}

# The id of a service's container in the drill stack.
container_of() { drill_container_of "$PROJECT" "$1"; }

# Calls the API with method $1 and path $2 (and JSON body $3). Sets `status` and `millis`, and leaves
# the body in $TMP/body. A call that gets no answer in 30 s is status 000.
call() {
    local args=(-sS -o "$TMP/body" -w '%{http_code} %{time_total}' --max-time 30 -X "$1")
    if [ -n "${3:-}" ]; then args+=(-H 'Content-Type: application/json' -d "$3"); fi
    local out
    out="$(curl "${args[@]}" "http://127.0.0.1:$PORT$2" 2>/dev/null)" || out="000 30"
    status="${out%% *}"
    millis="$(awk -v s="${out##* }" 'BEGIN { printf "%d", s * 1000 }')"
}

# Reads the messages of a language nobody has asked for: an answer the response cache already holds would
# say nothing about the database, and the 404 is never stored. Sets `status` and `millis`.
read_messages() {
    READS=$((READS + 1))
    call GET "/locales/qaa-x-drill$READS/messages"
}

# Signs a new account up: $1 names it. Sets `status`, `millis` and `email` (the address mail goes to).
signup() {
    SIGNUPS=$((SIGNUPS + 1))
    email="drill-$1-$SIGNUPS@example.com"
    local password
    password="Dr1ll-$(openssl rand -hex 8)-Zq"
    call POST /account/signup "{\"email\":\"$email\",\"username\":\"drill$SIGNUPS\",\"password\":\"$password\",\"passwordConfirm\":\"$password\",\"termsAccepted\":true}"
}

# The number of messages the sink holds for address $1.
mails_for() {
    curl -fsS "http://127.0.0.1:$MAIL_UI_PORT/api/v1/search?query=to:$1" 2>/dev/null |
        node -e 'let b="";process.stdin.on("data",(c)=>{b+=c});process.stdin.on("end",()=>process.stdout.write(String(JSON.parse(b).messages_count)))' ||
        echo 0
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

# Waits up to $RECOVERY_SECONDS for a mail to address $1 to reach the sink.
wait_mail() {
    local deadline=$((SECONDS + RECOVERY_SECONDS)) from=$SECONDS
    while [ "$SECONDS" -lt "$deadline" ]; do
        if [ "$(mails_for "$1")" -ge 1 ]; then echo "the mail to $1 arrived after $((SECONDS - from)) s"; return 0; fi
        sleep 2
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

# Prints `rate_limit_store_fallback_total` summed over its `signup-*` `namespace` labels: how many signup
# budget operations the app served from process memory without the `limits` Redis. Read from the scrape endpoint, which wants the
# `metrics_token` secret as a bearer token (the drill's client generated it).
fallback_total() {
    local token
    token="$(tr -d '\n' <"clients/$PROJECT/secrets/metrics_token")"
    curl -fsS --max-time 10 -H "Authorization: Bearer $token" "http://127.0.0.1:$PORT/observability/metrics" |
        awk '/^rate_limit_store_fallback_total\{namespace="signup-/ { sum += $NF } END { printf "%d", sum }'
}

# Drills one dependency: $1 = the compose service, $2 = what `/readyz` answers while it is down.
drill() {
    local service="$1" ready_down="$2" id held_email held_status fallbacks_before fallbacks_after
    id="$(container_of "$service")"
    [ -n "$id" ] || die "no $service container in the stack"

    step "$service: baseline"
    call GET /readyz
    [ "$status" = 200 ] || die "/readyz answers $status before $service is touched"
    read_messages
    [ "$status" = 404 ] || die "GET /locales/<tag>/messages answers $status before $service is touched"
    grep -q LOCALE_LANGUAGE_NOT_FOUND "$TMP/body" || die "the read answers 404 without LOCALE_LANGUAGE_NOT_FOUND before $service is touched"
    signup "$service-baseline"
    [ "$status" = 201 ] || die "signup answers $status before $service is touched ($(cat "$TMP/body"))"
    echo "ready, a read and a write work"
    if [ "$service" = limits ]; then fallbacks_before="$(fallback_total)"; fi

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
    read_messages
    if [ "$service" = database ]; then expect_answer "read GET /locales/<tag>/messages" 503 "$service"; else expect_answer "read GET /locales/<tag>/messages" 404 "$service"; fi
    signup "$service-down"
    held_email="$email"
    held_status="$status"
    if [ "$service" = database ]; then expect_answer "write POST /account/signup" 503 "$service"; else expect_answer "write POST /account/signup" 2xx "$service"; fi

    if [ "$service" = limits ]; then
        # The budgets counted in this process's memory instead: the counter is what says so.
        fallbacks_after="$(fallback_total)"
        echo "rate_limit_store_fallback_total: $fallbacks_before before, $fallbacks_after after"
        [ "$fallbacks_after" -gt "$fallbacks_before" ] ||
            finding "$service down: rate_limit_store_fallback_total did not rise ($fallbacks_before -> $fallbacks_after), so the budgets did not fall back to memory"
    fi

    if [ "${held_status:0:1}" = 2 ]; then
        echo "the mail to $held_email: $([ "$(mails_for "$held_email")" -ge 1 ] && echo "already delivered by a worker" || echo "held, not yet delivered")"
    fi

    step "$service: started again"
    $ENGINE start "$id" >/dev/null
    wait_readyz 200 || finding "$service: /readyz never answered 200 in $RECOVERY_SECONDS s after the restart"
    read_messages
    expect_answer "read GET /locales/<tag>/messages after the restart" 404 "$service after the restart"
    signup "$service-after"
    expect_answer "write POST /account/signup after the restart" 201 "$service after the restart"
    wait_mail "$email" || finding "$service: the mail to $email did not reach the sink in $RECOVERY_SECONDS s"
    # An account created while the dependency was down has a mail queued: it must arrive, not be lost.
    if [ "${held_status:0:1}" = 2 ]; then
        wait_mail "$held_email" || finding "$service: the mail queued while it was down ($held_email) never reached the sink: lost"
    fi
}

step "a throwaway client, a mailpit sink and the app image"
[ -n "$MAILPIT_IMAGE" ] || die "no mailpit image found in compose.override.yaml"
for port in "$PORT" "$MAIL_UI_PORT"; do
    if curl -sS -o /dev/null "http://127.0.0.1:$port/" 2>/dev/null; then die "port $port is already in use"; fi
done
drill_make_client "$PROJECT" "$PORT" mailpit 1025 bundled false
drill_overlay "$PROJECT" "$TMP/overlay.yaml" "    mailpit:
        image: $MAILPIT_IMAGE
        labels: { crew: boilerplate }
        environment:
            MP_SMTP_AUTH_ACCEPT_ANY: '1'
            MP_SMTP_AUTH_ALLOW_INSECURE: '1'
        ports:
            - '127.0.0.1:$MAIL_UI_PORT:8025'"
compose build app

step "boot the stack"
DEPLOY_COMPOSE_OVERLAY="$TMP/overlay.yaml" DEPLOY_TIMEOUT="${DEPLOY_TIMEOUT:-300}" docker/deploy.sh "$PROJECT" "$IMAGE" ||
    die "docker/deploy.sh did not bring the stack up"
wait_readyz 200 60 || die "/readyz never answered 200 on the fresh stack"
drill_assert_labelled "$PROJECT" || die "a container of the stack has no crew=boilerplate label"

drill database 503
drill cache 200
drill queue 200
# Three signups per drill from this one address: 12 in all, under the per-address signup limit of 15.
drill limits 200

[ "${#FINDINGS[@]}" -eq 0 ] || exit 1
PASS=1
