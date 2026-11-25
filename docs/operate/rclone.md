---
type: concept
audience: [operator]
---

# rclone

[rclone](https://rclone.org) is a command-line tool for moving files between storage systems. This
repo uses three commands. [`rclone serve restic`](https://rclone.org/commands/rclone_serve_restic/)
speaks restic's REST protocol over a folder on disk: the server half of the
[Backup server](./backup-server.md). [`rclone sync`](https://rclone.org/commands/rclone_sync/) mirrors the
[media bucket](./garage.md) into a folder restic can back up, and [`rclone check`](https://rclone.org/commands/rclone_check/)
compares a restored mirror with a throwaway bucket in the restore drill. Both run in the backup image.

## What it is

| Fact        | Value                                                                                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Licence     | MIT                                                                                                                                                                       |
| Pinned      | 1.76.0 (released 2026-11-06): the `docker.io/rclone/rclone` image, by digest, on the server; `docker/Dockerfile.backup`, by SHA-256 per architecture, in the backup image |
| Maintenance | very active: frequent releases, a large contributor base                                                                                                                  |

## Why it was chosen

- **restic's own server is stale.** `rest-server`, restic's reference implementation, was last released
  2025-05, past the 12-month maintenance rule in [Dependency Vetting](../build/dependency-vetting.md).
  `rclone serve restic` serves the same protocol.
- **Append-only built in.** `--append-only` accepts new files and refuses deletes; `--private-repos`
  confines each user to the folder named like them; `--htpasswd` takes bcrypt; `--cert` and `--key`
  add TLS.
- **No lock-in.** The repository format is restic's, documented, and has an independent compatible
  implementation (rustic). Swapping the server never touches the data.

## What it is used for here, and not

| Used                                                     | Not used                                     |
| -------------------------------------------------------- | -------------------------------------------- |
| `serve restic /data/repos --append-only --private-repos` | rclone's mount and crypt backends            |
| `sync :s3:media /media-mirror`, from the media bucket    | `sync` towards any remote: it only reads one |
| `check /restore/media-mirror :s3:media`, in the drill    |                                              |

## External references

- [rclone serve restic](https://rclone.org/commands/rclone_serve_restic/)
- [restic: REST server protocol](https://restic.readthedocs.io/en/stable/REST_backend.html)

## Read next

- [Backups](./backups.md)
