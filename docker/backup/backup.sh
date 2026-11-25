#!/usr/bin/env bash
# One backup run, in order:
#   1. the database dump streamed into restic (no gzip: restic deduplicates raw bytes)
#   2. the per-collection counts the dump reported, as a tiny snapshot of the same run
#   3. Zammad's Postgres (`pg_dump -Fc`) and its ticket and user counts, when the helpdesk profile runs
#   4. the media bucket (mirrored first), the mail spool and Zammad's attachments, as plain files
#   5. `restic forget` per the keep knobs (skipped when BACKUP_PRUNE=false)
# then the heartbeat goes green, or red with the reason. Run by supercronic on BACKUP_SCHEDULE.
# Design and failure behaviour: docs/operate/backups.md#one-run
# shellcheck source=common.sh
source /usr/local/lib/backup/common.sh

# Every snapshot of one run carries the same `run:` tag, so the drill can pair a dump with its counts.
RUN_ID="$(date -u +%Y%m%dT%H%M%SZ)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# Step 1+2: the dump, then its counts.
backup_database() {
    write_mongo_config "$WORK"
    # The Database Tools spell TLS `--ssl` (mongosh spells it `--tls`).
    # `mongodump --oplog`: consistent across collections while writes continue. Full dumps only.
    # `--numParallelCollections=1`: the lightest read on the live database. `--archive` with no
    # file = stdout. The log (stderr) is kept: its "done dumping" lines are the counts.
    # https://www.mongodb.com/docs/database-tools/mongodump/
    local dump=(
        mongodump --host "$MONGO_HOST" --port "$MONGO_PORT"
        --ssl --sslCAFile "$MONGO_CA_FILE"
        --username "$MONGO_USER" --authenticationDatabase admin --config "$WORK/mongo.yaml"
        --oplog --archive --numParallelCollections=1
    )
    # `--stdin-from-command`: restic runs the command itself and refuses the snapshot when it
    # exits non-zero, so a half-written dump is never kept. The shell wrapper only redirects the log.
    # https://restic.readthedocs.io/en/stable/040_backup.html#reading-data-from-a-command
    restic_run backup --host "$BACKUP_HOST" --tag db --tag "run:$RUN_ID" \
        --stdin-from-command --stdin-filename mongodump.archive \
        -- bash -c '"$@" 2>"$0" || { c=$?; cat "$0" >&2; exit "$c"; }' "$WORK/dump.log" "${dump[@]}"
    cat "$WORK/dump.log" >&2
    count_lines <"$WORK/dump.log" >"$WORK/counts.tsv"
    [ -s "$WORK/counts.tsv" ] || { log "the dump reported no collections"; return 1; }
    restic_run backup --host "$BACKUP_HOST" --tag counts --tag "run:$RUN_ID" \
        --stdin --stdin-filename counts.tsv <"$WORK/counts.tsv"
}

# Step 3: Zammad's database, then its counts. Postgres' own dump format (`-Fc`) is compressed and
# restores with `pg_restore`; it is still streamed straight into restic, which refuses the snapshot
# when `pg_dump` exits non-zero. https://www.postgresql.org/docs/17/app-pgdump.html
backup_helpdesk() {
    write_pgpass "$WORK"
    local dump=(
        pg_dump --host "$HELPDESK_HOST" --port "$HELPDESK_PORT" --username "$HELPDESK_USER"
        --dbname "$HELPDESK_DB" --no-password --format=custom
    )
    restic_run backup --host "$BACKUP_HOST" --tag helpdesk-db --tag "run:$RUN_ID" \
        --stdin-from-command --stdin-filename zammad.pgdump -- "${dump[@]}"
    helpdesk_counts "$HELPDESK_HOST" "$HELPDESK_PORT" "$HELPDESK_USER" "$HELPDESK_DB" >"$WORK/helpdesk-counts.tsv"
    [ -s "$WORK/helpdesk-counts.tsv" ] || { log "Zammad reported no counts"; return 1; }
    restic_run backup --host "$BACKUP_HOST" --tag helpdesk-counts --tag "run:$RUN_ID" \
        --stdin --stdin-filename helpdesk-counts.tsv <"$WORK/helpdesk-counts.tsv"
}

# Step 4: durable files. The images live in the media bucket, so they are mirrored into
# `MEDIA_MIRROR_DIR` first (`rclone sync` also drops what the bucket no longer has) and the folder is
# backed up with the rest. The mail spool is the one directory of `storage` worth keeping; the
# rendered PDFs there are regenerable. Zammad's attachments are kept only while its profile runs.
# https://rclone.org/commands/rclone_sync/
backup_files() {
    local paths=()
    if [ -n "$MEDIA_ENDPOINT" ]; then
        mkdir -p "$MEDIA_MIRROR_DIR"
        s3_rclone "$MEDIA_ENDPOINT" "$MEDIA_ACCESS_KEY_ID" "$MEDIA_SECRET_KEY_FILE" \
            sync ":s3:$MEDIA_BUCKET" "$MEDIA_MIRROR_DIR"
        paths+=("$MEDIA_MIRROR_DIR")
    fi
    [ -d "$MAIL_SPOOL_DIR" ] && paths+=("$MAIL_SPOOL_DIR")
    if helpdesk_wanted && [ -d "$ZAMMAD_STORAGE_DIR" ]; then paths+=("$ZAMMAD_STORAGE_DIR"); fi
    [ "${#paths[@]}" -gt 0 ] || { log "no files to back up"; return 0; }
    restic_run backup --host "$BACKUP_HOST" --tag files --tag "run:$RUN_ID" "${paths[@]}"
}

# Step 5: drop what the keep knobs no longer want. Space is reclaimed by `prune`, weekly, in
# maintenance.sh. `--group-by host,paths`: each dump, its counts and the files are separate groups,
# each with its own history; the run tag must not split them further.
# Zammad's dumps get a second pass, by absolute age: none outlives BACKUP_HELPDESK_MAX_DAYS, whatever the
# monthly knob says (`forget_helpdesk_expired`, common.sh).
# https://restic.readthedocs.io/en/stable/060_forget.html
forget_old() {
    [ "${BACKUP_PRUNE:-true}" = true ] || { log "BACKUP_PRUNE=false, not forgetting"; return 0; }
    restic_run forget --host "$BACKUP_HOST" --group-by host,paths \
        --keep-hourly "${BACKUP_KEEP_HOURLY:-24}" --keep-daily "${BACKUP_KEEP_DAILY:-7}" \
        --keep-weekly "${BACKUP_KEEP_WEEKLY:-4}" --keep-monthly "${BACKUP_KEEP_MONTHLY:-6}"
    forget_helpdesk_expired "$BACKUP_HOST"
}

# The whole run, in order.
backup_run() {
    [ -n "$RESTIC_REPOSITORY" ] || { log "BACKUP_REPOSITORY is empty: dormant"; return 0; }
    ensure_repository
    if [ "${BACKUP_DATABASE:-true}" = true ]; then backup_database; fi
    if helpdesk_wanted; then backup_helpdesk; fi
    backup_files
    forget_old
}

run_job backup backup_run
