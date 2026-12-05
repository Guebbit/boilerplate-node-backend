---
type: task
audience: [operator]
---

# Backups

The production compose file ships a `backup` service: a small container that dumps the database
and copies the uploaded files into an encrypted [restic](./restic.md) repository, on a schedule.
It is **off until you ask for it** (the `backup` profile) and **dormant until you name a
repository** (`BACKUP_REPOSITORY`).

## Before you start

- A running stack with the `backup` profile enabled: `COMPOSE_PROFILES=bundled,backup`.
- A restic repository to write to ([which one](#the-knobs)).

A backup you have never restored is a hope, not a backup. [The restore drill](./backups-restore-drill.md#the-restore-drill)
restores the latest one, for real, with one command; CI runs the same thing on every change.

## The design

```mermaid
flowchart LR
    subgraph stack["one client stack"]
        DB[("database<br/>replica set of one")]
        Files[("media bucket<br/>read-only")]
        B["backup container<br/>supercronic"]
        DB -->|"mongodump --oplog<br/>the backup role"| B
        Files --> B
    end
    B -->|"restic backup<br/>encrypted before it leaves"| Repo[("restic repository<br/>local disk, SFTP, S3,<br/>or the second machine")]
    B -->|"ping every run"| G["Gatus<br/>(off-host)"]

    classDef proc fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef store fill:#dcfce7,stroke:#16a34a,color:#111827;
    class B proc;
    class DB,Files,Repo store;
```

| Piece          | What                                                                                                                                                      |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Image          | `docker/Dockerfile.backup`: restic, the [MongoDB Database Tools](./mongodb-database-tools.md), the PostgreSQL 17 client, supercronic. Non-root, read-only |
| Service        | `backup` in `compose.production.yaml`, `profiles: [backup]`. One per client stack                                                                         |
| Mounts         | `storage` **read-only**, the Mongo CA certificate, `backup-media` (the bucket mirror, writable). **No Docker socket**                                     |
| Secrets        | `restic_password`, `mongo_backup_password`, `restic_repository_env`: this container holds them, the app and `cron` do not                                 |
| Scheduler      | supercronic builds its crontab at start from the knobs below (`docker/backup/entrypoint.sh`). It serves `/health` for the check                           |
| Why not `cron` | the `cron` container runs the app image with the app's keys. Backups need other secrets, and each secret lives in one container                           |

Start it by adding `backup` to the stack's profiles and creating the three secret files:

```bash
# in clients/acme/.env
COMPOSE_PROFILES=bundled,backup
BACKUP_REPOSITORY=/repo            # a local disk; see "The knobs" for the others

# once, next to the other secrets (docs/operate/first-deploy.md#secrets)
openssl rand -hex 32 > clients/acme/secrets/restic_password
openssl rand -hex 32 > clients/acme/secrets/mongo_backup_password
: > clients/acme/secrets/restic_repository_env     # empty for a local disk
```

**Keep the restic password somewhere that is not this host.** It encrypts every snapshot: lose it
and every backup is unreadable.

**The keys are not in the backups, on purpose.** `clients/<name>/secrets/` (on Kubernetes, the Secret
`app-secrets`) holds the encryption keys of every stored 2FA secret, phone and webhook secret, and a
backup that held both would hand them over together. Copy the folder apart, off the host, and each
quarter compare a hash of that copy with the live files. A restore without the key a row was written
under leaves it unreadable: [how to check: step 4e](./backups-restoring.md).

## One run

`docker/backup/backup.sh`, on `BACKUP_SCHEDULE`. In order:

1. **The dump.** `mongodump --oplog --archive --numParallelCollections=1`, streamed into restic.
   No gzip: restic compresses and deduplicates raw bytes, and a gzip stream defeats both.
   restic runs the command itself (`--stdin-from-command`) and refuses the snapshot if the dump
   exits non-zero, so a half-written dump is never kept.
2. **The counts.** The dump's own log says how many documents each collection had
   (`done dumping api.users (4100 documents)`). They are saved as a tiny snapshot of the same run
   (tagged `counts`), for a restore to compare against.
3. **Zammad, when the `helpdesk` profile runs** ([Zammad](./zammad.md#backup)). `pg_dump -Fc` of its
   Postgres, streamed into restic the same way (tag `helpdesk-db`), and its ticket and user counts as a
   tiny snapshot (tag `helpdesk-counts`). Skipped, without a warning, while `zammad-postgres` does not
   answer by name.
4. **The files.** The media bucket (mirrored first into the `backup-media` volume with `rclone sync`, which only
   reads it) and Zammad's attachment volume when it
   keeps them on disk. The rendered invoice PDFs are left out: regenerable.
5. **Forget.** `restic forget` per the keep knobs, unless `BACKUP_PRUNE=false`. Zammad's dumps get a
   second pass: none is kept longer than `BACKUP_HELPDESK_MAX_DAYS`. With `BACKUP_PRUNE=false` (an append-only
   repository) the client skips both, and [the second machine's upkeep](./backup-server.md#the-upkeep) applies the cap.
6. **The heartbeat.** Green when all of it worked, red with the reason when any step failed.

All snapshots of one run share a `run:<timestamp>` tag. Each stack labels its snapshots with its own
`--host` (the compose project name), so two stacks sharing one repository never prune each other.

The first run creates the repository (`restic init`) when it does not exist yet; any other failure
to open it (wrong password, unreachable server) stays a failure.

### Why the dump is one stream

`mongodump --oplog` is the only way to a copy that is **consistent across collections** while orders
keep arriving: an order, its payment and its stock reservation are captured together or not at all.
It refuses to run scoped to one database ("`--oplog mode only supported on full dumps`"), so the
dump covers the whole deployment: `admin`, the client's database and the few `config` collections it
keeps. `local` is skipped by design.

Measured against a real replica set: an unchanged database stores **zero** new
bytes on the second run. A small change costs about the ~1 MiB restic chunks it touches: 100 added
documents (2.5%) stored 1.5 MiB on a 6 MiB database. That is chunk granularity, not a failure of
deduplication, and it shrinks in proportion as the database grows.

### The database login

The dump logs in as `backup`, never as root. `docker/mongo-init.js` creates it on the first boot of an
empty volume, from the `mongo_backup_password` secret, in the `admin` database with MongoDB's built-in
[`backup` role](https://www.mongodb.com/docs/manual/reference/built-in-roles/#backup). The role reads
everything a full `--oplog` dump needs (the oplog included) and **can neither write nor delete**: a
compromised backup container cannot drop the database, which root could.

`mongo-init.js` runs only against an empty data directory. On an existing volume, create the account
once by hand, then add the secret file:

```js
db.getSiblingDB('admin').createUser({
    user: 'backup',
    pwd: '<the contents of mongo_backup_password>',
    roles: [{ role: 'backup', db: 'admin' }]
});
```

The Database Tools take the password from a `0600` config file in the container's tmpfs, so it never
appears in `ps` or in `/proc/*/cmdline`.

## Steps

### 1 · The knobs {#the-knobs}

All in the client's `.env` (the block is in `.env-example`, Part D6). The compose file passes them
to the container; none reaches the app.

| Knob                                                     | Default                                    | Meaning                                                                                                                                        |
| -------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `BACKUP_REPOSITORY`                                      | empty                                      | Any restic repository. **Empty = dormant**: the container idles, healthy, runs nothing, no warning                                             |
| secret `restic_password`                                 | -                                          | Encrypts the repository                                                                                                                        |
| secret `restic_repository_env`                           | empty file                                 | The repository's own login as `NAME=value` lines (`RESTIC_REST_USERNAME`, `AWS_SECRET_ACCESS_KEY`...)                                          |
| `BACKUP_SCHEDULE`                                        | `0 * * * *`                                | Cron expression (UTC). Hourly: cheap once deduplication works                                                                                  |
| `BACKUP_KEEP_HOURLY` / `_DAILY` / `_WEEKLY` / `_MONTHLY` | 24 / 7 / 4 / 6                             | How many snapshots to keep. The only "size" control restic has; a hard cap is the storage's quota                                              |
| `BACKUP_PRUNE`                                           | `true`                                     | `false` when the repository is append-only: that side deletes, this one only adds                                                              |
| `BACKUP_CHECK_SCHEDULE` / `BACKUP_CHECK_SUBSET`          | `30 3 * * 0` / `5%`                        | The [weekly upkeep](#integrity-check)                                                                                                          |
| `BACKUP_DATABASE`                                        | `true`                                     | `false` when the database is not in this stack (a managed Mongo): the files are still backed up                                                |
| `BACKUP_HEARTBEAT_URL` / `_TOKEN`                        | empty                                      | The [off-host freshness check](#the-heartbeat); the token is the `backup_heartbeat_token` secret file in production, on the second machine too |
| `MONGO_BACKUP_USER`                                      | `backup`                                   | The database account name                                                                                                                      |
| `BACKUP_HELPDESK`                                        | `auto`                                     | `auto` backs [Zammad](./zammad.md#backup) up when its Postgres answers by name, `true` insists (a missing one fails the run), `false` skips it |
| `BACKUP_HELPDESK_MAX_DAYS`                               | `NODE_ERASURE_LEDGER_RETENTION_DAYS` (220) | No Zammad dump is kept longer, so a restore can always replay the [erasure ledger](./backups-restoring.md#erasures-after-a-restore) over it    |
| `BACKUP_MEDIA_ENDPOINT` / `_ACCESS_KEY_ID`               | the bundled `media` / its key id           | The S3 bucket to mirror into the files snapshot (the secret is `media_secret_key`). Empty endpoint = no bucket in this stack                   |
| `BACKUP_IMAGE`                                           | `boilerplate-backup-<client>:latest`       | The image tag. `docker/deploy.sh` builds `boilerplate-backup-<client>:<git sha>` and sets this itself                                          |

`BACKUP_PRUNE` defaults to `true` on purpose. Forgotten `false` on a plain disk or S3 repository, the
repository grows forever, silently. Forgotten `true` on an append-only server, `forget` is refused,
the run goes red and the heartbeat alerts: loud on day one, one line to fix.

**Which repository:**

| `BACKUP_REPOSITORY`                        | What it is                                                                                             |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `/repo`                                    | The `backup-repo` volume. Same host as the stack: a convenience, **not** an off-site copy              |
| `rest:https://host:8000/<client>/`         | The second machine ([Backup server](./backup-server.md)): append-only, off-site, tamper-proof          |
| `sftp:user@host:/path`, `s3:...`, `b2:...` | restic's other backends. Credentials go in `restic_repository_env`; SFTP keys need a mount of your own |

[Where to run it](./hosting.md) is a choice a deployment makes, never one this repo makes for it.

No size cap exists in restic. The keep knobs bound the number of snapshots, and because identical
data is stored once, the repository grows with what _changed_, not with how often you back up.

**An external database** (`bundled` profile off): the provider backs it up. Set `BACKUP_DATABASE=false`:
the dump is skipped, the images are still backed up.

### 2 · The second machine {#the-second-machine}

A backup on the same machine dies with the machine, and an attacker who owns the server finds the restic
password on it, deletes every backup, then encrypts the database: encryption does not help, they have the
key. The answer is a repository on **another machine that refuses deletes**: the
[Backup server](./backup-server.md), shipped as `compose.backup-server.yaml`.

On the client side it is two knobs: `BACKUP_REPOSITORY=rest:https://<host>:8000/<client>/` and
`BACKUP_PRUNE=false`. The cleaning up (`forget --prune`, the keep knobs) then runs **on the second machine**,
weekly, against its own disk. It stays dormant until someone starts it there.

### 3 · The heartbeat {#the-heartbeat}

`BACKUP_HEARTBEAT_URL` is a [Gatus](./gatus.md) external endpoint, with `?success=true` in it, the
same shape as `ALERT_HEARTBEAT_URL`. Every run pings it: green on success, red (`success=false`
and the reason) on failure. Gatus raises the alarm when a ping is **late** too, so a dead container,
a dead host and a failing job all end in the same alert.

```yaml
# on the Gatus machine: a second external endpoint per client (docs/operate/gatus.md)
- name: acme-backup
  group: clients
  token: ANOTHER_LONG_RANDOM_TOKEN
  heartbeat:
      interval: 2h # hourly schedule; one missed run is an alert
  alerts:
      - type: ntfy
```

Gatus has no "started" signal, so there is no start ping: the endpoint only knows finished runs.
Left empty, nothing is sent and nothing warns.

### 4 · Integrity check {#integrity-check}

`restic check --read-data-subset=5%`, on `BACKUP_CHECK_SCHEDULE` (weekly). Each run reads a
different 5% slice of the stored data, so a corrupted pack is found weeks before the day you
restore. The same weekly job first runs `restic prune` when `BACKUP_PRUNE=true`, to reclaim what the
hourly `forget` released. A failure turns the heartbeat red; the next good backup turns it green.

## The restore drill

One command proves a backup restores: [The restore drill](./backups-restore-drill.md#the-restore-drill).

## Restoring

How to restore the database and the images: [Restoring](./backups-restoring.md#restoring). Erasures after a restore are in [the same page](./backups-restoring.md#erasures-after-a-restore).

### Erasures after a restore

A restore can resurrect erased data; re-apply the erasures: [Restoring](./backups-restoring.md#erasures-after-a-restore).

## Uploaded images

The images are not in the database dump: [Restoring](./backups-restoring.md#uploaded-images).

The files snapshot no longer includes `/data/storage/mail-spool`, so restic starts a new group for it (`forget --group-by host,paths`) and never trims the old one. A deployment that ran an earlier release deletes the old group's snapshots by hand with `restic forget`.

## The tools

| Tool                                                                             | Role                                                                           | Page                                          |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------- |
| [restic](https://restic.net)                                                     | encrypted, deduplicating snapshots                                             | [restic](./restic.md)                         |
| [MongoDB Database Tools](https://www.mongodb.com/docs/database-tools/)           | `mongodump`, `mongorestore`                                                    | [Database Tools](./mongodb-database-tools.md) |
| [PostgreSQL client 17](https://www.postgresql.org/docs/17/reference-client.html) | `pg_dump`, `pg_restore`, `psql`, for Zammad's database                         | [Zammad](./zammad.md#backup)                  |
| [supercronic](https://github.com/aptible/supercronic)                            | the scheduler, also in the `cron` container                                    | [Health checks](./health-checks.md)           |
| [rclone](https://rclone.org)                                                     | `serve restic --append-only` on the second machine; `sync` of the media bucket | [rclone](./rclone.md)                         |

Considered and not used: **resticprofile** (restic now does natively what it added: `--stdin-from-command`,
`--retry-lock`, `RESTIC_*` variables; one maintainer), **Percona Backup for MongoDB** (see
[When you outgrow this](#when-you-outgrow-this)) and **kopia / S3 object lock** (would replace restic;
the append-only server needs no S3).

## When you outgrow this

`mongodump` reads the whole database on every run and evicts the working set; MongoDB calls it a tool
for small deployments. Past tens of GB, or when minutes of data loss matter:

- **[Percona Backup for MongoDB](https://docs.percona.com/percona-backup-mongodb/index.html)**:
  logical backups with point-in-time recovery (needs a real replica set, not one node). Physical
  backups need Percona Server, not the stock MongoDB this stack runs.
- **Disk snapshots** (LVM or ZFS) of the data volume.

## Read next

| You want to                                   | Read                                            |
| --------------------------------------------- | ----------------------------------------------- |
| Prove a backup restores                       | [The restore drill](./backups-restore-drill.md) |
| Restore                                       | [Restoring](./backups-restoring.md)             |
| Understand the replica set this backs up      | [Two Client Stacks](./two-client-stacks.md)     |
| See every index/data-migration concept        | [Data](../reference/data.md)                    |
| Pick where the restic repository itself lives | [Hosting](./hosting.md)                         |
