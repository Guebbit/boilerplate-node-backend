#!/usr/bin/env bash
# The live e2e on the s3 image path: Garage as the bucket, the dev edge (Caddy) on :3000, the backend behind
# it on :3001 with `NODE_MEDIA_DRIVER=s3`, then the frontend's image specs by file. The compose stack proves
# this path on its own; this is the way to prove it against the frontend's Cypress journeys.
#
#   bash docker/e2e-media-rig.sh                       # the two image specs
#   E2E_SPEC=<cypress spec glob> bash docker/e2e-media-rig.sh
#
# Run it alone: it takes the live stack's ports (27017, 6379, 5672, 15672, 1025, 8025, 3000, 3001, 3900,
# 3902, 3010, 3011, and the frontend's e2e app port, `E2E_APP_PORT`, 8085) and refuses to start when one is busy. Needs the paired frontend: `FRONTEND_PATH`,
# else the one in `.env`, else `../boilerplate-vue-frontend`.
# Every container is named `boilerplate-e2e-*`, carries `crew=boilerplate` and is removed by exact name on
# exit, failure included (CLAUDE.md § Containers). Nothing is pruned.
# Docs: docs/build/demo-profile.md#the-s3-rig
set -euo pipefail

cd "$(dirname "$0")/.."

ENGINE="${CONTAINER_ENGINE:-podman}"
# The paired frontend: `FRONTEND_PATH` from the environment, else from `.env` (as `sync:frontend` reads it).
FRONTEND="${FRONTEND_PATH:-$(sed -n 's/^FRONTEND_PATH=//p' .env 2>/dev/null | head -1)}"
FRONTEND="$(cd "${FRONTEND:-../boilerplate-vue-frontend}" && pwd)"
# The port the frontend's e2e preview serves the app on, as its `.env-example` names it: from the environment, else
# `.env`, else 8085. Exported so the frontend's own launcher (`test:e2e:live`) serves on the same one.
APP_PORT="${E2E_APP_PORT:-$(sed -n 's/^E2E_APP_PORT=//p' .env 2>/dev/null | head -1)}"
export E2E_APP_PORT="${APP_PORT:-8085}"
LOGS="${E2E_MEDIA_RIG_LOGS:-$(mktemp -d)}"
# The names, exact: the trap removes these and nothing else (a storage suite's Garage may be running).
GARAGE=boilerplate-e2e-media
EDGE=boilerplate-e2e-edge
BACKING="boilerplate-e2e-media-mongo boilerplate-e2e-media-redis boilerplate-e2e-media-rabbitmq boilerplate-e2e-media-mailpit"
# The two specs that read an image through the edge: an upload and a user's picture.
SPECS="${E2E_SPEC:-tests/e2e/specs/uploads.cy.ts,tests/e2e/specs/journeys/ac14-my-details-and-my-picture.cy.ts}"
PIDS=()

# The image a compose file pins for `$2`, a path below the registry host (`dxflrs/garage`).
image_in() { sed -n -E "s#^ +image: (docker\.io/${2}:[^ ]+).*#\1#p" "$1" | head -1; }

# Removes what this run started, by name, whatever state it is in. Never a prune.
teardown() {
    for pid in "${PIDS[@]}"; do kill -- "-$pid" 2>/dev/null || true; done
    sleep 2
    for pid in "${PIDS[@]}"; do kill -9 -- "-$pid" 2>/dev/null || true; done
    # shellcheck disable=SC2086 -- the names are a fixed list of words
    $ENGINE rm -f -v $GARAGE $EDGE $BACKING >/dev/null 2>&1 || true
    echo "e2e-media-rig: torn down (logs: $LOGS)"
}
trap teardown EXIT

# Fails the rig with a message.
die() { printf 'E2E MEDIA RIG FAILED: %s\n' "$*" >&2; exit 1; }

# Waits up to $1 seconds for the command in "${@:2}" to succeed.
wait_for() {
    local seconds="$1"
    shift
    for _ in $(seq "$seconds"); do "$@" >/dev/null 2>&1 && return 0; sleep 1; done
    return 1
}

for port in 27017 6379 5672 15672 1025 8025 3000 3001 3900 3902 3010 3011 "$E2E_APP_PORT"; do
    if ss -ltn "sport = :$port" | grep -q LISTEN; then die "port $port is busy"; fi
done

# Dev keys: the same throwaway ones `compose.override.yaml`'s `media` service uses.
KEY_ID=GK0123456789abcdef01234567
KEY_SECRET=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef

echo "== backing services"
$ENGINE run -d --name boilerplate-e2e-media-mongo --label crew=boilerplate -p 127.0.0.1:27017:27017 \
    "$(image_in compose.yaml 'library/mongo')" mongod --replSet rs0 --bind_ip_all >/dev/null
$ENGINE run -d --name boilerplate-e2e-media-redis --label crew=boilerplate -p 127.0.0.1:6379:6379 \
    "$(image_in compose.yaml 'library/redis')" >/dev/null
$ENGINE run -d --name boilerplate-e2e-media-rabbitmq --label crew=boilerplate -p 127.0.0.1:5672:5672 -p 127.0.0.1:15672:15672 \
    "$(image_in compose.override.yaml 'library/rabbitmq')" >/dev/null
$ENGINE run -d --name boilerplate-e2e-media-mailpit --label crew=boilerplate -p 127.0.0.1:1025:1025 -p 127.0.0.1:8025:8025 \
    -e MP_SMTP_AUTH_ACCEPT_ANY=true -e MP_SMTP_AUTH_ALLOW_INSECURE=true \
    "$(image_in compose.override.yaml 'axllent/mailpit')" >/dev/null
wait_for 60 $ENGINE exec boilerplate-e2e-media-mongo mongosh --quiet --eval \
    "rs.initiate({_id:'rs0',members:[{_id:0,host:'127.0.0.1:27017'}]})" || die "mongo did not take the replica set"

echo "== garage (the bucket)"
# `--single-node --default-bucket` lays the cluster out and makes the bucket and key from the environment,
# as the compose `media` service does. Loopback only: the S3 API (3900) and the web endpoint (3902).
$ENGINE run -d --name "$GARAGE" --label crew=boilerplate -p 127.0.0.1:3900:3900 -p 127.0.0.1:3902:3902 \
    -e GARAGE_RPC_SECRET=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa \
    -e GARAGE_DEFAULT_BUCKET=media -e GARAGE_DEFAULT_ACCESS_KEY="$KEY_ID" -e GARAGE_DEFAULT_SECRET_KEY="$KEY_SECRET" \
    -v "$PWD/docker/garage.toml:/etc/garage.toml:ro,Z" \
    "$(image_in compose.yaml 'dxflrs/garage')" /garage server --single-node --default-bucket >/dev/null
wait_for 60 $ENGINE exec "$GARAGE" /garage status || die "garage did not answer"

# What the backend, the workers and the frontend's reset all read: the same bucket from every process.
export NODE_ENV=development NODE_HOST=127.0.0.1 NODE_PORT=3001 NODE_CLUSTER_WORKERS=1
export NODE_MEDIA_DRIVER=s3 NODE_MEDIA_S3_ENDPOINT=http://127.0.0.1:3900 NODE_MEDIA_S3_BUCKET=media NODE_MEDIA_S3_REGION=garage
export NODE_MEDIA_S3_ACCESS_KEY_ID="$KEY_ID" NODE_MEDIA_S3_SECRET_ACCESS_KEY="$KEY_SECRET"
export NODE_FRONTEND_URL="http://localhost:$E2E_APP_PORT" NODE_CORS_ORIGIN="http://localhost:$E2E_APP_PORT"
export NODE_RABBITMQ_URL=amqp://guest:guest@127.0.0.1:5672 E2E_RABBITMQ_MANAGEMENT_URL=http://guest:guest@127.0.0.1:15672
export NODE_RATE_LIMIT_REDIS_URL=redis://127.0.0.1:6379 NODE_RATE_LIMIT_MAX=100000 NODE_AUTH_RATE_LIMIT_MAX=1000 NODE_AUTH_RATE_LIMIT_ADDRESS_MAX=1000
export NODE_MAIL_TRANSPORT=smtp NODE_SMTP_HOST=127.0.0.1 NODE_SMTP_PORT=1025 NODE_SMTP_REQUIRE_TLS=false NODE_SMTP_USER=x NODE_SMTP_PASS=x NODE_SMTP_SENDER='Shop <noreply@example.test>'
export NODE_WEBHOOK_DEMO_SINK_URL=https://127.0.0.1:3070

echo "== the fixture images into the bucket"
# The fixture images (`public/images/system/*`) live in `public/`; with the s3 driver the bucket serves them.
npm run host -- db:sync-media >"$LOGS/sync-media.log" 2>&1 || die "db:sync-media failed (see $LOGS/sync-media.log)"

echo "== the edge (Caddy) on 127.0.0.1:3000"
# Host network and loopback: the edge is the one door, and nothing else on the machine's network reaches
# it. The file's env defaults are what compose leaves unset. https://caddyserver.com/docs/caddyfile/concepts#environment-variables
$ENGINE run -d --name "$EDGE" --label crew=boilerplate --network host \
    -e EDGE_LISTEN=:3000 -e EDGE_BIND=127.0.0.1 -e EDGE_MEDIA=127.0.0.1:3902 -e EDGE_APP_HOST=127.0.0.1 -e NODE_PORT=3001 \
    -v "$PWD/docker/proxy/edge.dev.Caddyfile:/etc/caddy/Caddyfile:ro,Z" \
    "$(image_in compose.override.yaml 'library/caddy')" caddy run --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null

echo "== the backend (3001) and its workers"
for entry in e2e:live e2e:worker e2e:worker:heavy; do
    setsid npm run host -- "$entry" >"$LOGS/${entry//:/-}.log" 2>&1 &
    PIDS+=($!)
done
# `e2e:live` listens only after it built the shop and the workers drained it.
wait_for 300 curl -sf http://127.0.0.1:3000/livez || die "the backend did not answer through the edge (see $LOGS)"

echo "== proof: an image through the edge"
FIXTURE_FILE=pending.png
curl -sf -o "$LOGS/through-edge" "http://127.0.0.1:3000/images/system/$FIXTURE_FILE" || die "/images/system/$FIXTURE_FILE is not 200 through the edge"
[ "$(sha256sum <"$LOGS/through-edge")" = "$(sha256sum <"public/images/system/$FIXTURE_FILE")" ] || die "the bytes through the edge differ from the fixture file"
# The app puts `x-request-id` on every response it makes, and Garage does not: without it the bytes came from
# the bucket. (The app itself would answer 200 here too, from the copy of the fixture in `public/`.)
if curl -sI "http://127.0.0.1:3000/images/system/$FIXTURE_FILE" | grep -qi '^x-request-id:'; then
    die "the edge answered /images/system from the app, not from the bucket"
fi
# The edge is on loopback only: the host's own LAN address must refuse the connection.
LAN="$(ip -4 -o addr show scope global | awk '{print $4}' | cut -d/ -f1 | head -1)"
if [ -n "$LAN" ] && curl -s -o /dev/null --max-time 3 "http://$LAN:3000/livez"; then die "the edge answers on $LAN:3000"; fi
echo "ok: $FIXTURE_FILE is 200 through the edge, byte-identical, and not from the app"

echo "== the frontend's image specs"
cd "$FRONTEND"
# The reset goes through the edge too, as the CI recipe does (`.github/workflows/e2e-live.yml`).
export LIVE_RESET_COMMAND="curl -fsS -X POST -H 'content-type: application/json' -d '{\"scenario\":\"{scenario}\"}' http://127.0.0.1:3000/__test/restore && curl -fsS --create-dirs -o {describeTo} http://127.0.0.1:3000/__test/scenario"
export MAILPIT_URL=http://localhost:8025 E2E_SPEC="$SPECS"
npm run test:e2e:live
