#!/usr/bin/env bash
# End-to-end proof of the backup system, with plain `docker run` (no compose, no host ports):
#   1. a real replica-set Mongo, started the way compose.production.yaml starts `database`
#      (keyFile, TLS, the `backup` role created by docker/mongo-init.js), seeded with data
#   2. the backup image backs it up into a local-disk repository: dump, counts, the images; they come
#      from a real Garage bucket, mirrored by rclone, and the drill loads them into a throwaway one
#   3. a second run after a small change: restic deduplicates (the second run stores little)
#   4. the restore drill restores into a throwaway Mongo and compares the counts
#   5. a damaged repository makes the drill fail
#   6. the second-machine kit (rclone append-only server): backup accepted, `forget` refused,
#      the maintenance job prunes on the server's own disk
#   7. a hang: a client whose key file keeps restic busy for hours is stopped, the next client is cleaned,
#      a forced stop leaves no child program and no lock, and a restore has no limit
# Everything runs on one private `--internal` network; nothing publishes a port. Leaves nothing behind.
# Containers are named `boilerplate-bdrill<pid>-*` and labelled `crew=boilerplate`, so a leftover is traced to its owner;
# the image built here is removed at the end.
# Run it: `npm run backup:drill` (CI: the `backup-drill` job). Docs: docs/operate/backups.md#the-restore-drill
set -euo pipefail

cd "$(dirname "$0")/../.."
ROOT="$PWD"
# Plain `docker` here, as below; `drill-lib.sh` takes it from `ENGINE`.
ENGINE=docker
# shellcheck source=docker/drill-lib.sh
. docker/drill-lib.sh
ID="boilerplate-bdrill$$"
NET="$ID"
TMP="$(mktemp -d)"
IMAGE="${BACKUP_DRILL_IMAGE:-boilerplate-backup:drill}"
# The same pinned images the compose files use.
MEDIA_IMAGE="$(sed -n -E 's/^ +image: (docker.io\/dxflrs\/garage:[^ ]+).*/\1/p' compose.yaml | head -1)"
# The drill's own bucket and key, on its private network; the live ones are never read.
MEDIA_KEY_ID=GK64726c6c000000000000000b
MONGO_IMAGE="$(sed -n -E "s/^ +image: (docker.io\/library\/mongo:[^@ ]+@sha256:[0-9a-f]+).*/\1/p" compose.yaml | head -1)"
RCLONE_IMAGE="$(sed -n -E 's/^ +image: (docker.io\/rclone\/rclone:[^ ]+).*/\1/p' compose.backup-server.yaml | head -1)"
GATUS_IMAGE="${BACKUP_DRILL_GATUS_IMAGE:-docker.io/twinproduction/gatus:v5.38.0}"
PASS=0
# Extra `docker run` flags for `backup_image` (none by default).
EXTRA=()

# Prints a step heading.
step() { printf '\n=== %s\n' "$*"; }

# Fails the drill with a message.
die() { printf 'BACKUP DRILL FAILED: %s\n' "$*" >&2; exit 1; }

# Removes what the drill made.
remove_drill() {
    docker ps -aq --filter "label=$ID" | xargs -r docker rm -f -v >/dev/null 2>&1 || true
    docker volume ls -q --filter "label=$ID" | xargs -r docker volume rm -f >/dev/null 2>&1 || true
    docker network rm "$NET" >/dev/null 2>&1 || true
    # `--iidfile` is written only by a build that succeeded, so a failed one leaves an older tag alone.
    # `--no-prune`: a plain `rmi` also takes unnamed parents, however old. The build's own layers
    # are the ones `drill_remove_built` reads from the log.
    if [ -s "$TMP/image.id" ]; then docker rmi -f --no-prune "$IMAGE" >/dev/null 2>&1 || true; fi
    drill_remove_built "$TMP/built.log"
    rm -rf "$TMP"
}

# Removes every container, volume, the network and the drill image, whatever happened.
cleanup() {
    local code=$?
    # A second signal must not cut the removal short.
    trap '' HUP INT TERM
    if [ -n "${BACKUP_DRILL_KEEP:-}" ]; then echo "kept: label $ID, tmp $TMP"; return; fi
    drill_apart remove_drill
    if [ "$code" -eq 0 ] && [ "$PASS" -eq 1 ]; then echo "BACKUP DRILL PASSED"; else echo "BACKUP DRILL DID NOT PASS (exit $code)" >&2; fi
    exit "$code"
}
trap cleanup EXIT
# A signal ends the script through `cleanup`, after a build in progress (`drill_build`).
trap 'exit 130' HUP INT TERM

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
        -v "$TMP/secrets/media_secret_key:/run/secrets/media_secret_key:ro" \
        -v "$ID-ca:/ca-dir:ro" \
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

# How many data blobs (file chunks, not trees) the repository holds.
# https://restic.readthedocs.io/en/stable/manual_rest.html (restic list blobs)
data_blobs() {
    backup_image bash -c 'source /usr/local/lib/backup/common.sh; restic list blobs' | grep -c '^data '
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
# Not `-q`: the `--> <id>` lines in the log are what the cleanup removes.
drill_build "$TMP/built.log" docker build --iidfile "$TMP/image.id" -f docker/Dockerfile.backup -t "$IMAGE" .

step "secrets and network"
mkdir -p "$TMP/secrets"
for name in mongo_root_password mongo_app_password mongo_backup_password restic_password media_secret_key; do
    openssl rand -hex 32 >"$TMP/secrets/$name"
    chmod 0644 "$TMP/secrets/$name"
done
# The Gatus endpoint below accepts exactly this token (the heartbeat's own secret file).
printf '%s\n' drill-token >"$TMP/secrets/backup_heartbeat_token"
chmod 0644 "$TMP/secrets/backup_heartbeat_token"
chmod 0755 "$TMP" "$TMP/secrets"
docker network create --internal --label "$ID" "$NET" >/dev/null
for v in mongo-data keyfile ca repo cache media-mirror; do volume "$ID-$v"; done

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

step "seed: three collections and an upload"
seed='
    const words = () => Array.from({ length: 40 }, () => Math.random().toString(36).slice(2)).join(" ");
    const target = db.getSiblingDB("api");
    for (const name of ["users", "sessions", "notes"]) {
        const rows = Array.from({ length: 4000 }, (_, i) => ({ n: i, text: words() }));
        target.getCollection(name).insertMany(rows);
    }
    print("seeded " + ["users", "sessions", "notes"].map((n) => n + "=" + target.getCollection(n).countDocuments()).join(" "));
'
mongosh_root "$seed"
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
blobs1="$(data_blobs)"

step "a small change, then backup 2, then backup 3 with nothing changed"
mongosh_root 'db.getSiblingDB("api").users.insertMany(Array.from({length: 100}, (_, i) => ({ n: 9000 + i, text: "late" })))' >/dev/null
backup_image backup-job
raw2="$(raw_size)"
blobs2="$(data_blobs)"
# restic cuts the stream into ~1 MiB chunks, so a small change costs about the chunks it touches.
echo "raw data after run 2: $raw2 bytes (a small change added $((raw2 - raw1)) bytes, $((blobs2 - blobs1)) data blobs)"
backup_image backup-job
raw3="$(raw_size)"
blobs3="$(data_blobs)"
echo "raw data after run 3: $raw3 bytes (nothing changed, added $((raw3 - raw2)) bytes, $((blobs3 - blobs2)) data blobs)"
# The dump's last chunk is rewritten by every run (the archive ends with the oplog entry that moved), and a
# chunk boundary may shift with it: two new data blobs at most. Anything more means restic stopped
# deduplicating, which is what the choice of an uncompressed archive buys. Counted in blobs, not bytes:
# a byte threshold near one chunk's size (up to 8 MiB) would flap with the dump's size.
[ "$((blobs3 - blobs2))" -le 2 ] || die "an unchanged database added $((blobs3 - blobs2)) data blobs (2 at most): restic is not deduplicating"

# A fresh throwaway Mongo (a restored one cannot be restored into twice).
throwaway() {
    docker rm -f -v "$ID-throwaway" >/dev/null 2>&1 || true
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
    -v "$ID-ca:/ca-dir:ro" \
    -v "$ID-cache:/cache" -v "$ID-repo:/repo" -v "$ID-media-mirror:/media-mirror" \
    -e BACKUP_MEDIA_ENDPOINT=http://media:3900 -e BACKUP_MEDIA_ACCESS_KEY_ID="$MEDIA_KEY_ID" \
    -e BACKUP_HOST=drill -e BACKUP_REPOSITORY=/repo -e 'BACKUP_SCHEDULE=* * * * *' "$IMAGE" >/dev/null
run -d --name "$ID-dormant" --network "$NET" --user 1000:1000 --read-only --cap-drop ALL --tmpfs /tmp:mode=1777,size=16m \
    "$IMAGE" >/dev/null
# No `grep -q` in these pipelines: it exits on the first match, `docker logs` dies of SIGPIPE, and `pipefail`
# turns that into a failure although the text was found.
for _ in $(seq 1 80); do
    docker logs "$ID-scheduled" 2>&1 | grep 'backup: done' >/dev/null && break
    sleep 2
done
docker logs "$ID-scheduled" 2>&1 | grep 'backup: done' >/dev/null || die "the scheduled container never completed a run"
echo "scheduled run: $(docker logs "$ID-scheduled" 2>&1 | grep 'backup: done' | head -1)"
for name in scheduled dormant; do
    docker exec "$ID-$name" curl -fsS http://127.0.0.1:9746/health >/dev/null || die "$name container is not healthy"
done
docker logs "$ID-dormant" 2>&1 | grep -i 'fail\|error' >/dev/null && die "the dormant container logged an error"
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
# The upkeep, on the server's own disk: keep only the newest of each kind. Extra `docker run` flags as arguments.
upkeep() {
    run --rm "$@" --user 1000:1000 --read-only --cap-drop ALL --tmpfs /tmp:mode=1777,size=64m \
        -v "$ID-data:/data" -v "$TMP/server/clients:/clients:ro" -v "$ID-cache:/cache" \
        -e BACKUP_SERVER_DATA_DIR=/data/repos -e BACKUP_KEEP_HOURLY=1 -e BACKUP_KEEP_DAILY=0 -e BACKUP_KEEP_WEEKLY=0 -e BACKUP_KEEP_MONTHLY=0 \
        -e BACKUP_CHECK_SUBSET=100% --entrypoint backup-server-maintenance "$IMAGE" >"$TMP/upkeep.log" 2>&1
}
upkeep || { cat "$TMP/upkeep.log"; die "the server's upkeep failed"; }
tail -n 4 "$TMP/upkeep.log"
after="$(snapshots)"
echo "snapshots after the upkeep: $after"
[ "$after" -eq 3 ] || die "the upkeep should leave one snapshot per kind (3), found $after"

step "a client that hangs the upkeep is stopped, and the next client is cleaned"
# A key file says how much work opening it takes: with `p` this high restic computes for hours, deaf to a
# polite stop. The file is named after its own SHA-256. `aaa-stuck` comes before `acme`.
# https://restic.readthedocs.io/en/stable/100_references.html#keys-encryption-and-mac
run --rm --user 1000:1000 --cap-drop ALL --entrypoint bash -v "$ID-data:/data" "$IMAGE" -euc '
    cp -r /data/repos/acme /data/repos/aaa-stuck
    cd /data/repos/aaa-stuck/keys
    for key in *; do
        jq -c ".p = 100000" "$key" >/tmp/key
        rm -f "$key"
        mv /tmp/key "$(sha256sum </tmp/key | cut -d " " -f 1)"
    done'
cp -r "$TMP/server/clients/acme" "$TMP/server/clients/aaa-stuck"
if upkeep -e BACKUP_STEP_TIMEOUT=20s; then cat "$TMP/upkeep.log"; die "the upkeep passed with a client that hangs"; fi
cat "$TMP/upkeep.log"
grep 'restic stopped (exit 137)' "$TMP/upkeep.log" >/dev/null || die "the hanging client was not stopped by force"
grep 'no errors were found' "$TMP/upkeep.log" >/dev/null || die "the client after the hanging one was not cleaned"
grep 'failed: aaa-stuck$' "$TMP/upkeep.log" >/dev/null || die "the upkeep did not name the hanging client, and it alone"
# The same run once the bad client is gone: nothing of the stopped one is in the way.
rm -rf "$TMP/server/clients/aaa-stuck"
upkeep || { cat "$TMP/upkeep.log"; die "the upkeep after a stopped one failed"; }
echo "stopped by force, the next client cleaned, the next run green"

step "a forced stop leaves no child program and no lock"
# In a repository of its own. First a program and its children, all deaf to a polite stop; then a restic killed
# while it holds the lock (its own child kills it), which is what a forced stop leaves behind.
run --rm --user 1000:1000 --read-only --cap-drop ALL --tmpfs /tmp:mode=1777,size=64m --entrypoint bash \
    -v "$TMP/secrets/restic_password:/run/secrets/restic_password:ro" \
    -e RESTIC_CACHE_DIR=/tmp/cache -e BACKUP_REPOSITORY=/tmp/repo -e BACKUP_STEP_TIMEOUT=10s "$IMAGE" -c '
    source /usr/local/lib/backup/common.sh
    deaf() { run_step bash -c "trap \"\" TERM; sleep 1001 & sleep 1002; true"; }
    killed() { run_step restic backup --stdin-from-command --stdin-filename x -- bash -c "kill -KILL \$PPID"; }
    restic init
    for job in deaf killed; do
        code=0
        run_job "$job" "$job" || code=$?
        [ "$code" -eq 137 ] || { log "$job: exit $code, not the 137 of a forced stop"; exit 1; }
    done
    # Without this, an image with no pgrep would pass the line below.
    command -v pgrep >/dev/null || { log "no pgrep in the image: surviving child programs cannot be seen"; exit 1; }
    ! pgrep -a sleep || { log "child programs survived the forced stop"; exit 1; }
    [ -z "$(ls /tmp/repo/locks)" ] || { log "the lock of the killed restic is still there"; exit 1; }
' || die "a forced stop left something behind"

throwaway
# A limit no step could meet: the drill passes because a restore has none.
EXTRA=("${CLIENT_ENV[@]}" -e BACKUP_STEP_TIMEOUT=0.001s)
step "restore from the second machine, with no time limit"
drill
unset BACKUP_REPOSITORY
EXTRA=()

PASS=1
