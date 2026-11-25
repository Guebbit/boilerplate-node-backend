#!/usr/bin/env bash
# The two image prunes of `docker/deploy.sh`, sourced by it and by `docker/deploy-drill.sh`.
# Both touch only this client's repositories (`boilerplate-api-<client>`, `boilerplate-backup-<client>`),
# so a deploy for one client never deletes an image another client on the host may roll back to.
# Needs, from the caller: ENGINE, KEEP, IMAGE_REPO, BACKUP_REPO, log_file (and BACKUP_IMAGE, optional).
# Docs: docs/operate/deploy-and-rollback.md

# No-registry path only: removes this client's local `<IMAGE_REPO>:<tag>` images older than the last $KEEP good ones.
# Podman reports a local build as `localhost/<IMAGE_REPO>:<tag>`; the log names it without that prefix.
# The `reference` filter selects IMAGES, then lists every tag of each: two clients that built the same sha share
# one image id, so the other client's tag shows up here too. Hence the `case`: only this repository's tags go on.
prune_images() {
    local keep image short
    keep="$(awk '{print $3}' "$log_file" | awk '!seen[$0]++' | tail -n "$KEEP")"
    $ENGINE images --format '{{.Repository}}:{{.Tag}}' --filter "reference=$IMAGE_REPO" | while read -r image; do
        short="${image#localhost/}"
        case "$short" in "$IMAGE_REPO":*) ;; *) continue ;; esac
        [ "$short" = "$IMAGE_REPO:latest" ] && continue
        grep -qxF "$short" <<<"$keep" || $ENGINE rmi "$image" >/dev/null 2>&1 || true
    done
}

# Removes this client's local backup images other than the one this deploy runs. `latest` stays: it is the tag the
# docs tell you to build by hand. An image a container still uses cannot be removed, so one that is
# still in use survives.
prune_backup_images() {
    local image short
    $ENGINE images --format '{{.Repository}}:{{.Tag}}' --filter "reference=$BACKUP_REPO" | while read -r image; do
        short="${image#localhost/}"
        case "$short" in "$BACKUP_REPO":*) ;; *) continue ;; esac
        [ "$short" = "$BACKUP_REPO:latest" ] || [ "$short" = "${BACKUP_IMAGE:-}" ] || $ENGINE rmi "$image" >/dev/null 2>&1 || true
    done
}
