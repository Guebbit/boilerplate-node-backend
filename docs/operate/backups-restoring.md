---
type: task
audience: [operator]
---

# Restoring

Restore the database and the uploads, and handle erasures after a restore.

## Before you start

- A reachable restic repository and its `restic_password`.
- A stack with an empty or replaceable database.

## Steps

### 1 · Restoring

The drill proves the machinery. For a real incident:

| Situation                                           | Restore command                                                                        | Why                                                                                                                                                          |
| --------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Give one client its own data back                   | `mongorestore --archive --ssl --sslCAFile ... --nsInclude="<client>.*" --drop`         | `--nsInclude` and `--oplogReplay` cannot be combined; this restores the client's collections as of the dump's end, not perfectly cross-collection consistent |
| Disaster recovery: the host, or the volume, is gone | `mongorestore --archive --ssl --sslCAFile ... --oplogReplay` into a **fresh** instance | Full, oplog-consistent. Restoring `admin` and `config` over a LIVE replica set's own identity is not what you want, hence a fresh target                     |

Both read the dump from restic: `restic dump <snapshot> mongodump.archive | mongorestore --archive ...`.
The Database Tools spell TLS `--ssl --sslCAFile`, and the bundled `database` requires it.

0. **Silence the pages the restore will cause.** Stopping the stack on purpose fires the app alerts
   (`ApiDown`, `WorkerDown` and the stale-job alerts), on a tier that scrapes the app. Hold them back for
   the restore window; monitoring itself stays up. A tier without them matches nothing, so the silence is harmless:

    ```sh
    docker compose --env-file "clients/$COMPOSE_PROJECT_NAME/.env" -f compose.yaml -f compose.production.yaml \
        exec alertmanager amtool --alertmanager.url=http://localhost:9093 silence add \
        --author "<your name>" --comment "restore of <restic id>" --duration 2h \
        'alertname=~"ApiDown|WorkerDown|ScheduledJobStale|FrequentSweepStale|HeldJobsStuck"'
    ```

    Skip this step when the monitoring profile is off: there is no Alertmanager. The silence ends by itself. Expire it earlier with `amtool silence expire <id>` once step 5 is healthy.

1. **Stop every process that touches the database, by name.** `docker compose stop app worker worker-heavy cron backup`,
   after an optional "back soon" page on your proxy (below).
   Leave the rest of the stack running (the database, the broker, Redis). They stay stopped until step 5.

    The page answers every request with a 503 and `Retry-After` while the app is down. Put it in the
    site's block, reload, and put the normal block back **before step 5's check**: that check goes through the proxy.

    ```text
    header Retry-After 3600
    respond "Back soon: restoring." 503
    ```

    ```nginx
    default_type text/plain;
    add_header Retry-After 3600 always;
    return 503 "Back soon: restoring.";
    ```

    - nginx: at `server` level. A `location`-level `add_header` drops the server's own, HSTS included.
    - Reload with `caddy reload` or `nginx -s reload`, both after putting the page up and after putting the normal block back.

2. **Restore the database**, then the files: the images back into the bucket (see
   [step 2 below](#uploaded-images)). The keys come first: the ring must still hold every key the
   backup's rows were written under (the old entries of a rotation included), or step 4e finds them unreadable.
3. **Re-apply erasures, if your modules keep an erasure ledger.** A stack with no ledger, and nothing to delete on the owner's own list of [requests](./requests-without-an-account.md), has nothing to re-apply; one whose modules erase personal data does this step here, before anything starts (see [Erasures after a restore](#erasures-after-a-restore)).
4. **Before anything starts**, steps 4b to 4e run with the stack still stopped.

    **4b · Empty the work queues.** The broker still holds messages from before the restore: mails
    for people the restored database may not know, and for people just erased. With
    `app`, `worker`, `worker-heavy` and `cron` still stopped:

    ```sh
    docker compose --env-file "clients/$COMPOSE_PROJECT_NAME/.env" -f compose.yaml -f compose.production.yaml \
        exec -u rabbitmq queue sh -c 'rabbitmqctl -q list_queues name | grep "^worker\." | grep -v "\.dead$" | while read q; do rabbitmqctl -q purge_queue "$q" < /dev/null; done'
    docker compose --env-file "clients/$COMPOSE_PROJECT_NAME/.env" -f compose.yaml -f compose.production.yaml \
        exec -u rabbitmq queue sh -c 'rabbitmqctl -q list_queues name | grep -E "^worker\.email\..*\.dead$" | while read q; do rabbitmqctl -q purge_queue "$q" < /dev/null; done'
    ```

    - The first line empties every work queue and its `.retry` queue. The second empties the mail
      `.dead` queues: they hold full mail bodies, address included, for 7 days. The other `.dead` queues
      carry ids only and stay, for inspection.
    - **Never move `.dead` messages back after a restore.** They refer to the world before the restore,
      and they expire in 7 days.
    - `-u rabbitmq`: `rabbitmqctl` run as root breaks the broker ([why](../understand/rabbitmq.md#run-broker-tools-as-rabbitmq-never-root)).
      `^worker\.`: a broker shared with the twin keeps the twin's queues.
    - A broker with its own vhost: add `-p <vhost>` to `list_queues` and `purge_queue`. An external broker has no
      `queue` service: purge the same queues through its management API (`DELETE /api/queues/<vhost>/<name>/contents`).

    **4d · Clear the response cache.** The restored database moved under Redis, which keeps answering with what it
    cached. With the same `--env-file` and `APP_IMAGE` as any `run --rm` of the production stack; `limits` (the rate-limit Redis) is left alone:

    ```sh
    docker compose --env-file "clients/$COMPOSE_PROJECT_NAME/.env" -f compose.yaml -f compose.production.yaml \
        run --rm --no-deps cron node --import tsx scripts/db/cache-clear.ts
    ```

    **4e · Prove every secret opens.** Still with the stack stopped, and the
    same `--env-file` and `APP_IMAGE`. The dry run writes nothing, but decrypts every stored
    secret:

    ```sh
    docker compose --env-file "clients/$COMPOSE_PROJECT_NAME/.env" -f compose.yaml -f compose.production.yaml \
        run --rm --no-deps cron node --import tsx scripts/ops/reencrypt.ts --dry-run
    ```

    Exit 0: every value opens. Exit 1: the log lists each one that does not, by field and document id.
    Put the missing key back in the ring and run it again. If the key is gone for good, take a backup
    first, then clear only those values and tell the people to enter them again.

5. **Start the stack** and look: send an authenticated request, fetch an image.

#### Erasures after a restore

A backup kept for six months holds whatever was erased since. The duty to **re-apply every erasure after a restore, before use** is the EDPB's: its 2025 coordinated enforcement report (p. 20) asks controllers to keep track of erasure requests and comply with them on restored systems. A stack whose modules keep no erasure ledger has nothing to re-apply but the owner's own list: what was deleted by hand for a [request](./requests-without-an-account.md) is deleted again, once step 5 has started the app, over its loopback port and before the normal proxy block goes back. A module that erases personal data brings its ledger, its re-application script and the step above. The promise is stated at [Data retention](../understand/data-retention.md#backups-and-erasure).

### 2 · Uploaded images {#uploaded-images}

The dump covers the database only. One place holds durable state of its own: the media bucket
(uploaded images). A restore that skips it brings back rows pointing at files that no longer exist. The
backup container mirrors the bucket with `rclone sync` into its own
`backup-media` volume before each files snapshot; restic backs it up as plain files. The mirror is
incremental, so a run copies only what changed. The bucket is only read, never written.

**Putting the images back.** Copying files into `media-data` does nothing: that volume is Garage's own data
directory, not a folder of images. Restore the mirror and load it into the bucket through S3, with the app's key,
from the `backup` image (the bucket, `media`, must be running):

```bash
docker compose --env-file "clients/$COMPOSE_PROJECT_NAME/.env" -f compose.yaml -f compose.production.yaml \
    run --rm --no-deps --entrypoint bash backup -c '
  source /usr/local/lib/backup/common.sh
  restic restore latest --tag files --target / --include /media-mirror
  s3_rclone "$MEDIA_ENDPOINT" "$MEDIA_ACCESS_KEY_ID" "$MEDIA_SECRET_KEY_FILE" sync /media-mirror ":s3:$MEDIA_BUCKET"'
```

The same `rclone sync` is what the [restore drill](./backups-restore-drill.md) does into a throwaway bucket. On a new
host the bucket starts empty and `setup` (the next deploy) switches its website back on.

**Moving to a new host:** bring the stack up, put the images back as above before the new
stack serves traffic.
Skipping this looks fine until a customer clicks a broken image.

### 3 · The repository does not open {#repository-does-not-open}

Every `restic` command, a restore included, first reads the repository's key files. A bad one that is listed before
the good one stops it, or keeps it busy without end. Whoever holds a client's repository login can add such a file, and the
[append-only server](./backup-server.md) then lets no client delete it. The snapshots are untouched. The weekly job on the second machine gives up on a client that hangs and names it
in its log ([Backup server](./backup-server.md)). What you see, one of these:

```text
Fatal: LoadRaw(<key/0123456789>): invalid data returned
Fatal: Unmarshal: invalid character ...
Fatal: only supported KDF is scrypt()
```

Or nothing at all: restic runs for minutes, uses a whole processor and does not react to Ctrl-C.

The hint (`--key-hint <file name>`) makes restic try that key file first. It only helps when your password opens
that key: a wrong name, and a second key with another password, give the same error as no hint. A repository may hold
several good keys (`restic key add`, [Backup server](./backup-server.md#what-the-maintenance-password-means),
[key rotation](./key-rotation.md)), so never remove a key file only because it is not the one you know.

1. **List the key files**, on the second machine. The oldest is normally a good one:

    ```bash
    docker compose -f compose.backup-server.yaml exec maintenance ls -ltr /data/repos/acme/keys
    ```

2. **Find a good one and list all readable keys:**

    ```bash
    docker compose -f compose.backup-server.yaml exec -e RESTIC_PASSWORD_FILE=/clients/acme/password maintenance \
        timeout -s KILL 60 restic --no-cache -r /data/repos/acme --key-hint <good file name> key list
    ```

    If you do not know which name is good, run it once per file name from step 1, until one prints a table; `timeout`
    ends a name that hangs after a minute. The `*` marks the key that opened. A `LoadKey() failed` line is a file
    restic cannot read. A file in the table can still be a bad one (step 4).

    **To restore now**, keep the hint: `--key-hint <good file name>` by hand, `export RESTIC_KEY_HINT=<good file name>`,
    or `-e RESTIC_KEY_HINT=<good file name>` after `run --rm` in the commands of this page and of the
    [restore drill](./backups-restore-drill.md).

3. **Move the other files out of `keys/`.** A file whose name starts with an ID in the table is a readable key: **never
   delete it**. Move every other file, with `mv`, not `rm`, so a mistake can be undone. Only the second machine can:

    ```bash
    docker compose -f compose.backup-server.yaml exec maintenance mkdir -p /data/repos/acme.removed-keys
    docker compose -f compose.backup-server.yaml exec maintenance \
        mv /data/repos/acme/keys/<bad file name> /data/repos/acme.removed-keys/
    ```

4. **Check the repository**, now without a hint:

    ```bash
    docker compose -f compose.backup-server.yaml exec -e RESTIC_PASSWORD_FILE=/clients/acme/password maintenance \
        restic --no-cache -r /data/repos/acme check
    ```

    Then run the command that failed again, the same way: the second machine may read the key files in another order
    than a client gets them.

    A `check` that hangs has no limit and ignores Ctrl-C. This ends it:

    ```bash
    docker compose -f compose.backup-server.yaml restart maintenance
    ```

    **Still an error, or restic never ends, and every file left is in the table?** One of them is the bad one. Never
    move the `*` file. Move all the others to `acme.removed-keys` as in step 3, and run the command that failed again.
    Then put them back one at a time, running it after each: a file that brings the error back goes out again and
    stays out. When the second machine has a key of its own, that is the `*` file, and with all the others out the
    client's command says `wrong password or no key found` until the client's own key is back.

5. **Change that client's repository login**: somebody had it. Replace the client's line in `backup-server/htpasswd`, a restart of `rest`, and the
   same password in the client's `restic_repository_env` ([Backup server](./backup-server.md#set-it-up)).

## Read next

- [Backups](./backups.md)
