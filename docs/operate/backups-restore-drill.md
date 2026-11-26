---
type: task
audience: [operator]
---

# The restore drill

Prove a backup restores, on the real deployment, against the real repository.

## Before you start

- A stack that has taken at least one backup ([Backups](./backups.md)).
- The `restore-drill` profile available in `compose.production.yaml`.

## Steps

### 1 · The restore drill

One command, on the real deployment, against the real repository:

```bash
BACKUP_IMAGE=boilerplate-backup-<client>:<git sha> \
docker compose --env-file "clients/$COMPOSE_PROJECT_NAME/.env" -f compose.yaml -f compose.production.yaml \
    --profile restore-drill run --rm restore-drill
```

`BACKUP_IMAGE` is the tag `docker/deploy.sh` built for the running stack: it prints it
(`deploy: backup image boilerplate-backup-<client>:<sha>`), and `docker images boilerplate-backup-<client>` lists it.

It starts a **throwaway** Mongo (`restore-drill-db`: a plain instance on a tmpfs, no auth, no published
port, gone afterwards) and never touches the live database. Then, in order:

1. Restores the latest `db` snapshot into it (`mongorestore --oplogReplay`).
2. Counts every collection in the restored copy and compares it with the counts saved at backup time.
   A live dump window moves a count a little (the oplog replay lands later writes), so a collection may
   drift by up to `max(5, 1%)`; a missing or emptied collection always fails.
3. When a Zammad dump exists ([Zammad](./zammad.md#backup)): restores it into a second throwaway,
   `restore-drill-helpdesk-db` (Postgres 17 on a tmpfs, no published port), with `pg_restore`, counts
   the tickets and users and compares them with the counts saved at backup time, the same
   `max(5, 1%)` allowance. No dump, no step.
4. Restores the latest `files` snapshot and verifies every byte (`restic restore --verify`). When it holds the
   media mirror, loads it into a third throwaway, `restore-drill-media` (a Garage on a tmpfs, no published port),
   with `rclone sync` and compares the two with `rclone check`: every object, both ways, by size and checksum.
5. `restic check --read-data-subset=10%` on the repository.
6. Prints how long it took: **that is how long the shop is down on a bad day**, plus your own reaction time.

```
ok       `api.orders` 4000
ok       `api.products` 4000
ok       `api.users` 4100
5 collections match, 0 do not
... [backup] DRILL PASSED: restore and verification took 6s.
```

Exit code 0 only when every step passed. Knobs: `DRILL_CHECK_SUBSET` (default `10%`) and
`DRILL_RESTORE_FILES` (default `true`; the files land in a 1 GB tmpfs, raise it for a large image bucket).
Point `BACKUP_REPOSITORY` at the second machine's `rest:` URL to drill the off-site copy.

**Run it quarterly**, and after any change to the backup settings. With more than a handful of clients,
rotate which one gets drilled rather than testing all of them every time.
On the real deployment, the first drill is the production readiness check for backups: this command, once, before launch.

#### CI proves it on every change

The `backup-drill` job (`npm run backup:drill`, which anyone with Docker can run, `docker/backup/drill.sh`)
builds the backup image and then, on one private network with no published port:

| Step                                                               | What it proves                                                                                                                                                           |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| a replica-set Mongo, started as the compose file starts `database` | `docker/mongo-init.js` really creates the `backup` account, and the role can run `mongodump --oplog`                                                                     |
| back up, change 2.5%, back up, back up again                       | the second run after a small change stores a chunk or two; the third, with nothing changed, stores nothing                                                               |
| the restore drill                                                  | dump, counts, files and `restic check` all pass                                                                                                                          |
| a Gatus container as the heartbeat                                 | a good run pings green, a failed run (wrong database user) pings red                                                                                                     |
| an every-minute schedule, and an empty repository                  | the scheduler really runs the job, and a dormant container idles healthy                                                                                                 |
| Zammad: no Postgres, then a real Postgres 17                       | the run skips it while `zammad-postgres` is absent; with it, dump, restore into a throwaway and ticket and user counts match; a backdated dump past the cap is forgotten |
| a repository with a data file deleted                              | the drill **fails**: it can say no                                                                                                                                       |
| the second machine's append-only server                            | a backup is accepted, `forget` is **refused** (403), the upkeep prunes on its own disk, and the drill restores from it                                                   |

Backup **and** restore are tested end to end, not just the config.

## Read next

- [Backups](./backups.md)
