#!/usr/bin/env bash
# End-to-end proof of the backup system, with plain `docker run` (no compose, no host ports):
#   1. a real replica-set Mongo, started the way compose.production.yaml starts `database`
#      (keyFile, TLS, the `backup` role created by docker/mongo-init.js), seeded with data
#   2. the backup image backs it up into a local-disk repository: dump, counts, files; the images come
#      from a real Garage bucket, mirrored by rclone, and the drill loads them into a throwaway one
#   3. a second run after a small change: restic deduplicates (the second run stores little)
#   4. the restore drill restores into a throwaway Mongo and compares the counts
#   5. a damaged repository makes the drill fail
#   6. Zammad: skipped while its Postgres is absent; with a real Postgres 17 (the compose file's pin,
#      initialised by docker/zammad/postgres-init.sh) its dump is backed up, restored into a throwaway
#      Postgres and the ticket and user counts compared; a dump older than the cap is forgotten
#   7. the second-machine kit (rclone append-only server): backup accepted, `forget` refused,
#      the maintenance job prunes on the server's own disk, and applies the Zammad dump cap there
# Everything runs on one private `--internal` network; nothing publishes a port. Leaves nothing behind.
# Containers are named `boilerplate-bdrill<pid>-*` and labelled `crew=boilerplate` (CLAUDE.md § Containers);
# the image built here is removed at the end.
# Run it: `npm run backup:drill` (CI: the `backup-drill` job). Docs: docs/operate/backups.md#the-restore-drill
set -euo pipefail

cd "$(dirname "$0")/../.."
ROOT="$PWD"
ID="boilerplate-bdrill$$"
NET="$ID"
TMP="$(mktemp -d)"
IMAGE="${BACKUP_DRILL_IMAGE:-boilerplate-backup:drill}"
# Removed at the end only when this drill built it.
BUILT_IMAGE=""
# The same pinned images the compose files use.
MEDIA_IMAGE="$(sed -n -E 's/^ +image: (docker.io\/dxflrs\/garage:[^ ]+).*/\1/p' compose.yaml | head -1)"
# The drill's own bucket and key, on its private network; the live ones are never read.
MEDIA_KEY_ID=GK64726c6c000000000000000b
MONGO_IMAGE="$(sed -n -E "s/^ +image: (docker.io\/library\/mongo:[^@ ]+@sha256:[0-9a-f]+).*/\1/p" compose.yaml | head -1)"
POSTGRES_IMAGE="$(sed -n -E 's/^x-zammad-postgres-image: &zammad-postgres-image (.+)$/\1/p' compose.production.yaml)"
RCLONE_IMAGE="$(sed -n -E 's/^ +image: (docker.io\/rclone\/rclone:[^ ]+).*/\1/p' compose.backup-server.yaml | head -1)"
GATUS_IMAGE="${BACKUP_DRILL_GATUS_IMAGE:-docker.io/twinproduction/gatus:v5.38.0}"
PASS=0
# Extra `docker run` flags for `backup_image` (none by default).
EXTRA=()

# Prints a step heading.
step() { printf '\n=== %s\n' "$*"; }

# Fails the drill with a message.
die() { printf 'BACKUP DRILL FAILED: %s\n' "$*" >&2; exit 1; }

# Removes every container, volume and the network, whatever happened.
cleanup() {
    local code=$?
    if [ -n "${BACKUP_DRILL_KEEP:-}" ]; then echo "kept: label $ID, tmp $TMP"; return; fi
    docker ps -aq --filter "label=$ID" | xargs -r docker rm -f >/dev/null 2>&1 || true
    docker volume ls -q --filter "label=$ID" | xargs -r docker volume rm -f >/dev/null 2>&1 || true
    docker network rm "$NET" >/dev/null 2>&1 || true
    if [ -n "$BUILT_IMAGE" ]; then docker rmi -f "$BUILT_IMAGE" >/dev/null 2>&1 || true; fi
    rm -rf "$TMP"
    if [ "$code" -eq 0 ] && [ "$PASS" -eq 1 ]; then echo "BACKUP DRILL PASSED"; else echo "BACKUP DRILL DID NOT PASS (exit $code)" >&2; fi
    exit "$code"
}
trap cleanup EXIT

# `docker run` with this drill's label (so `cleanup` finds it) and the crew's.
run() { docker run --label "$ID" --label crew=boilerplate "$@"; }

# Creates a labelled volume.
volume() { docker volume create --label "$ID" --label crew=boilerplate "$1" >/dev/null; }

# The backup image, running one of its scripts once, the way the `backup` service runs it.
backup_image() {
    local script="$1"
    shift
    run --rm "${EXTRA[@]}" --network "$NET" --user 1000:1000 --read-only --cap-drop ALL \
        --tmpfs /tmp:mode=1777,size=256m \
        -v "$TMP/secrets/restic_password:/run/secrets/restic_password:ro" \
        -v "$TMP/secrets/mongo_backup_password:/run/secrets/mongo_backup_password:ro" \
        -v "$TMP/secrets/backup_heartbeat_token:/run/secrets/backup_heartbeat_token:ro" \
        -v "$TMP/secrets/zammad_postgres_password:/run/secrets/zammad_postgres_password:ro" \
        -v "$TMP/secrets/media_secret_key:/run/secrets/media_secret_key:ro" \
        -v "$ID-ca:/ca-dir:ro" -v "$ID-storage:/data/storage:ro" \
        -v "$ID-cache:/cache" -v "$ID-repo:/repo" -v "$ID-media-mirror:/media-mirror" \
        -e BACKUP_MEDIA_ENDPOINT=http://media:3900 -e BACKUP_MEDIA_ACCESS_KEY_ID="$MEDIA_KEY_ID" \
        -e BACKUP_HOST=drill -e BACKUP_REPOSITORY="${BACKUP_REPOSITORY:-/repo}" \
        -e BACKUP_HEARTBEAT_URL="${BACKUP_HEARTBEAT_URL:-}" \
        --entrypoint "$script" "$IMAGE" "$@"
}

# Bytes restic has stored in the repository, after deduplication and compression.
raw_size() {
    backup_image bash -c 'source /usr/local/lib/backup/common.sh; restic stats --mode raw-data --json' \
        | sed -n -E 's/.*"total_size":([0-9]+).*/\1/p'
}

# Root-credentialed mongosh inside the database container.
mongosh_root() {
    docker exec "$ID-database" mongosh --quiet --tls --tlsCAFile /ca-dir/mongo-ca.crt \
        -u root -p "$(cat "$TMP/secrets/mongo_root_password")" --authenticationDatabase admin --eval "$1"
}

# Waits until a Garage answers its own CLI.
wait_for_garage() {
    for _ in $(seq 1 60); do
        docker exec "$1" /garage status >/dev/null 2>&1 && return 0
        sleep 1
    done
    die "$1 never answered"
}

step "build the backup image"
docker build -q -f docker/Dockerfile.backup -t "$IMAGE" . >/dev/null
BUILT_IMAGE="$IMAGE"

step "secrets and network"
mkdir -p "$TMP/secrets"
for name in mongo_root_password mongo_app_password mongo_backup_password restic_password zammad_postgres_password zammad_postgres_superuser_password media_secret_key; do
    openssl rand -hex 32 >"$TMP/secrets/$name"
    chmod 0644 "$TMP/secrets/$name"
done
# The Gatus endpoint below accepts exactly this token (the heartbeat's own secret file).
printf '%s\n' drill-token >"$TMP/secrets/backup_heartbeat_token"
chmod 0644 "$TMP/secrets/backup_heartbeat_token"
chmod 0755 "$TMP" "$TMP/secrets"
docker network create --internal --label "$ID" "$NET" >/dev/null
for v in mongo-data keyfile ca repo cache media-mirror storage; do volume "$ID-$v"; done

step "a replica-set Mongo, as compose.production.yaml starts it"
run -d --name "$ID-database" --network "$NET" --network-alias database \
    --cap-drop ALL --cap-add CHOWN --cap-add SETUID --cap-add SETGID --cap-add DAC_OVERRIDE --cap-add FOWNER \
    --entrypoint bash \
    -e MONGO_INITDB_ROOT_USERNAME=root -e MONGO_INITDB_ROOT_PASSWORD_FILE=/run/secrets/mongo_root_password \
    -e MONGO_INITDB_DATABASE=api -e MONGO_APP_USER=api -e MONGO_APP_PASSWORD_FILE=/run/secrets/mongo_app_password \
    -e MONGO_BACKUP_USER=backup -e MONGO_BACKUP_PASSWORD_FILE=/run/secrets/mongo_backup_password \
    -v "$TMP/secrets/mongo_root_password:/run/secrets/mongo_root_password:ro" \
    -v "$TMP/secrets/mongo_app_password:/run/secrets/mongo_app_password:ro" \
    -v "$TMP/secrets/mongo_backup_password:/run/secrets/mongo_backup_password:ro" \
    -v "$ID-mongo-data:/data/db" -v "$ID-keyfile:/keyfile-dir" -v "$ID-ca:/ca-dir" \
    -v "$ROOT/docker/mongo-entrypoint.sh:/mongo-entrypoint.sh:ro" \
    -v "$ROOT/docker/mongo-init.js:/docker-entrypoint-initdb.d/mongo-init.js:ro" \
    "$MONGO_IMAGE" /mongo-entrypoint.sh mongod --replSet rs0 --keyFile /keyfile-dir/mongo-keyfile --bind_ip_all \
    --noscripting --tlsMode requireTLS --tlsCertificateKeyFile /keyfile-dir/mongo-server.pem \
    --tlsCAFile /keyfile-dir/mongo-ca.crt --tlsAllowConnectionsWithoutCertificates >/dev/null
for _ in $(seq 1 90); do
    docker exec "$ID-database" mongosh --quiet --tls --tlsCAFile /keyfile-dir/mongo-ca.crt \
        --eval "db.adminCommand('ping').ok" >/dev/null 2>&1 && break
    sleep 2
done
run --rm --network "$NET" --entrypoint bash -e MONGO_ROOT_USER=root \
    -v "$TMP/secrets/mongo_root_password:/run/secrets/mongo_root_password:ro" \
    -v "$ID-ca:/ca-dir:ro" -v "$ROOT/docker/mongo-rs-init.sh:/mongo-rs-init.sh:ro" \
    "$MONGO_IMAGE" /mongo-rs-init.sh

step "the media bucket: a real Garage, as compose.production.yaml starts it"
# One node, the bucket and key made on first start. The image has no shell, so it is probed by its own CLI.
# `garage.toml` is mounted as in compose; the secrets are the drill's own.
run -d --name "$ID-media" --network "$NET" --network-alias media --read-only --cap-drop ALL \
    -e GARAGE_RPC_SECRET="$(openssl rand -hex 32)" -e GARAGE_DEFAULT_BUCKET=media \
    -e GARAGE_DEFAULT_ACCESS_KEY="$MEDIA_KEY_ID" -e GARAGE_DEFAULT_SECRET_KEY="$(cat "$TMP/secrets/media_secret_key")" \
    -v "$ROOT/docker/garage.toml:/etc/garage.toml:ro" --tmpfs /var/lib/garage:size=1g \
    "$MEDIA_IMAGE" /garage server --single-node --default-bucket >/dev/null
wait_for_garage "$ID-media"

step "seed: three collections, an upload, a queued mail"
seed='
    const words = () => Array.from({ length: 40 }, () => Math.random().toString(36).slice(2)).join(" ");
    const target = db.getSiblingDB("api");
    for (const name of ["users", "orders", "products"]) {
        const rows = Array.from({ length: 4000 }, (_, i) => ({ n: i, text: words() }));
        target.getCollection(name).insertMany(rows);
    }
    print("seeded " + ["users", "orders", "products"].map((n) => n + "=" + target.getCollection(n).countDocuments()).join(" "));
'
mongosh_root "$seed"
run --rm --user 0 --entrypoint bash -v "$ID-storage:/s" "$IMAGE" -c '
    mkdir -p /s/mail-spool /s/documents
    echo "queued mail" > /s/mail-spool/1.eml
    echo "regenerable" > /s/documents/invoice.pdf
    chown -R 1000:1000 /s'
# The image goes into the bucket the way the app puts one there: over the S3 API, under `images/`.
head -c 2000000 /dev/urandom >"$TMP/photo.jpg"
chmod 0644 "$TMP/photo.jpg"
run --rm --network "$NET" -v "$TMP/photo.jpg:/photo.jpg:ro" \
    -e RCLONE_S3_PROVIDER=Other -e RCLONE_S3_ENDPOINT=http://media:3900 -e RCLONE_S3_REGION=garage \
    -e RCLONE_S3_ACCESS_KEY_ID="$MEDIA_KEY_ID" -e RCLONE_S3_SECRET_ACCESS_KEY="$(cat "$TMP/secrets/media_secret_key")" \
    --entrypoint rclone "$IMAGE" copyto /photo.jpg :s3:media/images/photo.jpg >/dev/null

step 'backup 1 (the backup role, TLS, no gzip, into a local repository)'
backup_image backup-job
raw1="$(raw_size)"
echo "raw data after run 1: $raw1 bytes"

# Zammad's Postgres is absent here, so `BACKUP_HELPDESK=auto` must skip it: no Zammad snapshot, no failure.
snapshots_tagged() {
    backup_image bash -c "source /usr/local/lib/backup/common.sh; restic snapshots --tag $1 --json | jq length"
}
[ "$(snapshots_tagged helpdesk-db)" = 0 ] || die "a Zammad dump exists although the helpdesk profile is not running"
echo "no Zammad snapshot while zammad-postgres is absent"

step "a small change, then backup 2, then backup 3 with nothing changed"
mongosh_root 'db.getSiblingDB("api").users.insertMany(Array.from({length: 100}, (_, i) => ({ n: 9000 + i, text: "late" })))' >/dev/null
backup_image backup-job
raw2="$(raw_size)"
# restic cuts the stream into ~1 MiB chunks, so a small change costs about the chunks it touches.
echo "raw data after run 2: $raw2 bytes (a 2.5% change added $((raw2 - raw1)))"
backup_image backup-job
raw3="$(raw_size)"
echo "raw data after run 3: $raw3 bytes (nothing changed, added $((raw3 - raw2)))"
# Unchanged data must deduplicate completely: this is what the choice of an uncompressed archive buys.
[ "$((raw3 - raw2))" -lt "$((raw1 / 20))" ] || die "an unchanged database added more than 5% of run 1: restic is not deduplicating"

# A fresh throwaway Mongo (a restored one cannot be restored into twice).
throwaway() {
    docker rm -f "$ID-throwaway" >/dev/null 2>&1 || true
    run -d --name "$ID-throwaway" --network "$NET" --network-alias restore-drill-db --tmpfs /data/db:size=2g \
        "$MONGO_IMAGE" mongod --bind_ip_all --noauth >/dev/null
    # And a fresh throwaway bucket, as compose's `restore-drill-media`: the restored images are loaded into it.
    docker rm -f "$ID-throwaway-media" >/dev/null 2>&1 || true
    run -d --name "$ID-throwaway-media" --network "$NET" --network-alias restore-drill-media --read-only --cap-drop ALL \
        -e GARAGE_RPC_SECRET="$(openssl rand -hex 32)" -e GARAGE_DEFAULT_BUCKET=media \
        -e GARAGE_DEFAULT_ACCESS_KEY="$MEDIA_KEY_ID" -e GARAGE_DEFAULT_SECRET_KEY=cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc \
        -v "$ROOT/docker/garage.toml:/etc/garage.toml:ro" --tmpfs /var/lib/garage:size=1g \
        "$MEDIA_IMAGE" /garage server --single-node --default-bucket >/dev/null
    wait_for_garage "$ID-throwaway-media"
}

# The restore drill, as the `restore-drill` compose service runs it. Extra `docker run` flags via EXTRA.
drill() {
    run --rm "${EXTRA[@]}" --network "$NET" --user 1000:1000 --read-only --cap-drop ALL \
        --tmpfs /tmp:mode=1777,size=256m --tmpfs /restore:mode=1777,size=512m \
        -v "$TMP/secrets/restic_password:/run/secrets/restic_password:ro" -v "$ID-cache:/cache" -v "$ID-repo:/repo" \
        -e BACKUP_HOST=drill -e BACKUP_REPOSITORY="${BACKUP_REPOSITORY:-/repo}" -e DRILL_MONGO_HOST=restore-drill-db \
        -e DRILL_MEDIA_ENDPOINT=http://restore-drill-media:3900 -e DRILL_MEDIA_ACCESS_KEY_ID="$MEDIA_KEY_ID" \
        -e DRILL_MEDIA_SECRET_KEY=cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc \
        --entrypoint backup-restore-drill "$IMAGE"
}

step "the restore drill: throwaway Mongo, counts, files, the images into a throwaway bucket, repository check"
throwaway
drill 2>&1 | tee "$TMP/media-drill.log"
grep -q '0 differences found' "$TMP/media-drill.log" || die "the drill did not compare the restored images with the throwaway bucket"
grep -q 'matching files' "$TMP/media-drill.log" || die "the drill found no image to compare"
echo "the restored images loaded into a throwaway bucket and match"

step "Zammad: a real Postgres 17, dumped into restic, restored into a throwaway, counts compared"
# `zammad-postgres` as compose.production.yaml starts it: the same pinned image, the same initdb script.
run -d --name "$ID-zammad-postgres" --network "$NET" --network-alias zammad-postgres \
    --cap-drop ALL --cap-add CHOWN --cap-add SETUID --cap-add SETGID --cap-add DAC_OVERRIDE --cap-add FOWNER \
    -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD_FILE=/run/secrets/zammad_postgres_superuser_password \
    -e ZAMMAD_DB=zammad_production -e ZAMMAD_DB_USER=zammad -e ZAMMAD_DB_PASS_FILE=/run/secrets/zammad_postgres_password \
    -v "$TMP/secrets/zammad_postgres_password:/run/secrets/zammad_postgres_password:ro" \
    -v "$TMP/secrets/zammad_postgres_superuser_password:/run/secrets/zammad_postgres_superuser_password:ro" \
    -v "$ROOT/docker/zammad/postgres-init.sh:/docker-entrypoint-initdb.d/10-create-zammad-role.sh:ro" \
    "$POSTGRES_IMAGE" >/dev/null
# The compose healthcheck: TCP, as Zammad's own role, so the initdb hook has really run.
zammad_sql() {
    docker exec "$ID-zammad-postgres" sh -c \
        "PGPASSWORD=\"\$(cat /run/secrets/zammad_postgres_password)\" psql --no-password -q -A -t --host 127.0.0.1 --username zammad --dbname zammad_production -v ON_ERROR_STOP=1 -c \"$1\""
}
for _ in $(seq 1 60); do zammad_sql 'SELECT 1' >/dev/null 2>&1 && break; sleep 2; done
zammad_sql 'SELECT 1' >/dev/null || die "the Zammad Postgres never accepted the role the initdb hook creates"
# The two tables the restore drill counts, with enough rows for the drift allowance to matter.
zammad_sql 'CREATE TABLE tickets (id serial PRIMARY KEY, title text); INSERT INTO tickets (title) SELECT md5(i::text) FROM generate_series(1, 700) AS i; CREATE TABLE users (id serial PRIMARY KEY, login text); INSERT INTO users (login) SELECT md5(i::text) FROM generate_series(1, 120) AS i' >/dev/null
backup_image backup-job
[ "$(snapshots_tagged helpdesk-db)" = 1 ] || die "the run did not store exactly one Zammad dump"
[ "$(snapshots_tagged helpdesk-counts)" = 1 ] || die "the run did not store the Zammad counts"
echo "one Zammad dump and its counts are in the repository"
throwaway
docker rm -f "$ID-helpdesk-throwaway" >/dev/null 2>&1 || true
run -d --name "$ID-helpdesk-throwaway" --network "$NET" --network-alias restore-drill-helpdesk-db \
    --cap-drop ALL --cap-add CHOWN --cap-add SETUID --cap-add SETGID --cap-add DAC_OVERRIDE --cap-add FOWNER \
    -e POSTGRES_HOST_AUTH_METHOD=trust --tmpfs /var/lib/postgresql/data:size=1g "$POSTGRES_IMAGE" >/dev/null
drill | tee "$TMP/zammad-drill.log"
grep -q '2 Zammad counts match, 0 do not' "$TMP/zammad-drill.log" || die "the drill did not compare Zammad's tickets and users"
echo "the Zammad dump restored and its ticket and user counts match"

step "Zammad: a dump older than the cap is forgotten, even when the monthly knob would keep it"
# An old dump, backdated with restic's own `--time`. `BACKUP_KEEP_MONTHLY=24` makes the ordinary policy
# keep it, so only the cap (BACKUP_HELPDESK_MAX_DAYS, the erasure ledger's retention) can remove it.
backup_image bash -c 'source /usr/local/lib/backup/common.sh
    echo old | restic backup --host "$BACKUP_HOST" --tag helpdesk-db --tag run:old --stdin --stdin-filename zammad.pgdump \
        --time "$(date -u -d "300 days ago" "+%Y-%m-%d %H:%M:%S")"' >/dev/null
[ "$(snapshots_tagged run:old)" = 1 ] || die "the backdated dump was not stored"
EXTRA=(-e BACKUP_KEEP_MONTHLY=24 -e BACKUP_HELPDESK_MAX_DAYS=220)
backup_image backup-job >/dev/null
EXTRA=()
[ "$(snapshots_tagged run:old)" = 0 ] || die "a Zammad dump older than the cap survived a run"
echo "the 300-day-old dump is gone; the recent one stays"
[ "$(snapshots_tagged helpdesk-db)" -ge 1 ] || die "the cap removed the recent Zammad dump too"
# The later steps (a damaged repository, the second machine) are about Mongo: take Zammad's snapshots out
# with the Postgres, so they do not fail for a reason that is not theirs.
backup_image bash -c 'source /usr/local/lib/backup/common.sh
    restic snapshots --tag helpdesk-db --tag helpdesk-counts --json | jq -r ".[].id" | xargs -r restic forget' >/dev/null
docker rm -f "$ID-helpdesk-throwaway" "$ID-zammad-postgres" >/dev/null

step "the heartbeat: Gatus sees a green ping after a good run and a red one after a bad run"
mkdir -p "$TMP/gatus"
cat >"$TMP/gatus/config.yaml" <<'YAML'
storage:
    type: memory
external-endpoints:
    - name: backup
      group: drill
      token: drill-token
      heartbeat:
          interval: 10m
endpoints:
    - name: placeholder
      group: drill
      url: http://127.0.0.1:1/
      interval: 1h
      conditions:
          - '[STATUS] == 200'
YAML
chmod 0644 "$TMP/gatus/config.yaml"
chmod 0755 "$TMP/gatus"
run -d --name "$ID-gatus" --network "$NET" --network-alias gatus -e GATUS_CONFIG_PATH=/config/config.yaml \
    -v "$TMP/gatus:/config:ro" "$GATUS_IMAGE" >/dev/null
for _ in $(seq 1 30); do
    run --rm --network "$NET" --entrypoint curl "$IMAGE" -fsS http://gatus:8080/health >/dev/null 2>&1 && break
    sleep 1
done
# The newest result Gatus holds for the `backup` external endpoint: `true` or `false`.
heartbeat_state() {
    run --rm --network "$NET" --entrypoint bash "$IMAGE" -c \
        "curl -fsS http://gatus:8080/api/v1/endpoints/statuses | jq -r '.[] | select(.name==\"backup\") | .results | last | .success'"
}
# Waits for the newest result to be the expected one: Gatus caches its status API for a few seconds.
expect_heartbeat() {
    for _ in $(seq 1 20); do
        [ "$(heartbeat_state)" = "$1" ] && return 0
        sleep 1
    done
    die "Gatus did not record success=$1"
}
BACKUP_HEARTBEAT_URL='http://gatus:8080/api/v1/endpoints/drill_backup/external?success=true'
export BACKUP_HEARTBEAT_URL
# The good run hands the token over as a file (production's form, on both machines), the failing one as
# a plain variable (the development form): both reach Gatus, which refuses a wrong token.
EXTRA=(-e BACKUP_HEARTBEAT_TOKEN_FILE=/run/secrets/backup_heartbeat_token)
backup_image backup-job >/dev/null
expect_heartbeat true
echo "after a good run: success=true"
# A wrong database user makes the dump fail: the job must go red and say so.
EXTRA=(-e BACKUP_HEARTBEAT_TOKEN=drill-token -e MONGO_BACKUP_USER=nobody)
if backup_image backup-job >/dev/null 2>&1; then die "the job passed with a wrong database user"; fi
expect_heartbeat false
echo "after a failed run: success=false"
EXTRA=()
unset BACKUP_HEARTBEAT_URL

step "the scheduler: an every-minute schedule produces runs, and an empty repository stays dormant"
run -d --name "$ID-scheduled" --network "$NET" --user 1000:1000 --read-only --cap-drop ALL --tmpfs /tmp:mode=1777,size=256m \
    -v "$TMP/secrets/restic_password:/run/secrets/restic_password:ro" \
    -v "$TMP/secrets/mongo_backup_password:/run/secrets/mongo_backup_password:ro" \
    -v "$TMP/secrets/media_secret_key:/run/secrets/media_secret_key:ro" \
    -v "$ID-ca:/ca-dir:ro" -v "$ID-storage:/data/storage:ro" \
    -v "$ID-cache:/cache" -v "$ID-repo:/repo" -v "$ID-media-mirror:/media-mirror" \
    -e BACKUP_MEDIA_ENDPOINT=http://media:3900 -e BACKUP_MEDIA_ACCESS_KEY_ID="$MEDIA_KEY_ID" \
    -e BACKUP_HOST=drill -e BACKUP_REPOSITORY=/repo -e 'BACKUP_SCHEDULE=* * * * *' "$IMAGE" >/dev/null
run -d --name "$ID-dormant" --network "$NET" --user 1000:1000 --read-only --cap-drop ALL --tmpfs /tmp:mode=1777,size=16m \
    "$IMAGE" >/dev/null
for _ in $(seq 1 80); do
    docker logs "$ID-scheduled" 2>&1 | grep -q 'backup: done' && break
    sleep 2
done
docker logs "$ID-scheduled" 2>&1 | grep -q 'backup: done' || die "the scheduled container never completed a run"
echo "scheduled run: $(docker logs "$ID-scheduled" 2>&1 | grep 'backup: done' | head -1)"
for name in scheduled dormant; do
    docker exec "$ID-$name" curl -fsS http://127.0.0.1:9746/health >/dev/null || die "$name container is not healthy"
done
docker logs "$ID-dormant" 2>&1 | grep -qi 'fail\|error' && die "the dormant container logged an error"
echo "both containers answer /health; the dormant one ran nothing"
docker rm -f "$ID-scheduled" "$ID-dormant" "$ID-gatus" >/dev/null

step "a damaged repository must fail the drill"
run --rm --user 0 --entrypoint bash -v "$ID-repo:/repo" "$IMAGE" -c 'f=$(find /repo/data -type f | head -1); rm "$f"'
throwaway
EXTRA=(-e DRILL_CHECK_SUBSET=100%)
if drill >"$TMP/damaged.log" 2>&1; then
    cat "$TMP/damaged.log"
    die "the drill passed on a damaged repository"
fi
EXTRA=()
tail -n 3 "$TMP/damaged.log"

step "the second machine: append-only server, refused forget, upkeep on its own disk"
mkdir -p "$TMP/server/clients/acme"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=backup-server -addext subjectAltName=DNS:backup-server \
    -keyout "$TMP/server/tls.key" -out "$TMP/server/tls.crt" 2>/dev/null
printf 'acme:%s\n' "$(openssl passwd -apr1 clientpass)" >"$TMP/server/htpasswd"
cp "$TMP/secrets/restic_password" "$TMP/server/clients/acme/password"
chmod -R a+rX "$TMP/server"
volume "$ID-data"
run --rm --user 0 --cap-drop ALL --cap-add CHOWN --entrypoint sh -v "$ID-data:/data" "$IMAGE" \
    -c 'mkdir -p /data/repos && chown 1000:1000 /data/repos'
# The same flags compose.backup-server.yaml gives the `rest` service.
run -d --name "$ID-rest" --network "$NET" --network-alias backup-server --user 1000:1000 --read-only --cap-drop ALL \
    --tmpfs /tmp:mode=1777,size=64m -e HOME=/tmp -v "$ID-data:/data" -v "$TMP/server:/run/secrets:ro" \
    "$RCLONE_IMAGE" serve restic /data/repos --addr=:8000 --append-only --private-repos --htpasswd=/run/secrets/htpasswd \
    --cert=/run/secrets/tls.crt --key=/run/secrets/tls.key --min-tls-version=tls1.2 >/dev/null
sleep 3
# The repository's login travels as a secret file, the way the compose file mounts it.
printf 'RESTIC_REST_USERNAME=acme\nRESTIC_REST_PASSWORD=clientpass\n' >"$TMP/secrets/restic_repository_env"
chmod 0644 "$TMP/secrets/restic_repository_env"
CLIENT_ENV=(-v "$TMP/server/tls.crt:/tls.crt:ro" -e RESTIC_CACERT=/tls.crt
    -v "$TMP/secrets/restic_repository_env:/run/secrets/restic_repository_env:ro")
export BACKUP_REPOSITORY=rest:https://backup-server:8000/acme/
EXTRA=("${CLIENT_ENV[@]}" -e BACKUP_PRUNE=false)
backup_image backup-job >/dev/null
backup_image backup-job >/dev/null
backup_image backup-job >/dev/null
echo "three backups accepted by the append-only server"
snapshots() { backup_image bash -c 'source /usr/local/lib/backup/common.sh; restic snapshots --json | jq length'; }
before="$(snapshots)"
EXTRA=("${CLIENT_ENV[@]}" -e BACKUP_PRUNE=true)
if backup_image backup-job >"$TMP/forget.log" 2>&1; then cat "$TMP/forget.log"; die "forget was accepted by the append-only server"; fi
grep -i -E "forbidden|403|not allowed|refus" "$TMP/forget.log" | head -2 || true
tail -n 3 "$TMP/forget.log"
EXTRA=("${CLIENT_ENV[@]}")
echo "snapshots after the refused forget: $(snapshots) (was $before plus one new backup)"
# A 300-day-old Zammad dump, backdated with restic's `--time`: the append-only server accepts it, the client
# never deletes (BACKUP_PRUNE=false), and the keep-hourly knob below would keep it. Only the server's cap
# (BACKUP_HELPDESK_MAX_DAYS) can remove it.
backup_image bash -c 'source /usr/local/lib/backup/common.sh
    echo old | restic backup --host "$BACKUP_HOST" --tag helpdesk-db --tag run:old --stdin --stdin-filename zammad.pgdump \
        --time "$(date -u -d "300 days ago" "+%Y-%m-%d %H:%M:%S")"' >/dev/null
[ "$(snapshots_tagged run:old)" = 1 ] || die "the append-only server did not accept the backdated Zammad dump"
# The upkeep, on the server's own disk: keep only the newest of each kind.
run --rm --user 1000:1000 --read-only --cap-drop ALL --tmpfs /tmp:mode=1777,size=64m \
    -v "$ID-data:/data" -v "$TMP/server/clients:/clients:ro" -v "$ID-cache:/cache" \
    -e BACKUP_SERVER_DATA_DIR=/data/repos -e BACKUP_KEEP_HOURLY=1 -e BACKUP_KEEP_DAILY=0 -e BACKUP_KEEP_WEEKLY=0 -e BACKUP_KEEP_MONTHLY=0 \
    -e BACKUP_HELPDESK_MAX_DAYS=220 -e BACKUP_CHECK_SUBSET=100% --entrypoint backup-server-maintenance "$IMAGE" >"$TMP/upkeep.log" 2>&1 || { cat "$TMP/upkeep.log"; die "the server's upkeep failed"; }
tail -n 4 "$TMP/upkeep.log"
after="$(snapshots)"
echo "snapshots after the upkeep: $after"
[ "$after" -eq 3 ] || die "the upkeep should leave one snapshot per kind (3), found $after"
[ "$(snapshots_tagged run:old)" = 0 ] || die "the server's upkeep kept a Zammad dump older than the cap"
echo "the 300-day-old Zammad dump is gone from the second machine"
throwaway
EXTRA=("${CLIENT_ENV[@]}")
step "restore from the second machine"
drill
unset BACKUP_REPOSITORY
EXTRA=()

PASS=1
