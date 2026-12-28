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
   Leave the rest of the stack running (the database, the broker, Redis, monitoring). They stay stopped until step 5.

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

    ```sh
    docker compose --env-file "clients/$COMPOSE_PROJECT_NAME/.env" -f compose.yaml -f compose.production.yaml \
        run --rm --no-deps cron \
        node --import tsx scripts/ops/reapply-erasures.ts --since <the snapshot time, ISO> --snapshot <restic id> --by <your name>
    ```

    `--env-file` is not optional: without it the client's settings never reach `cron` and the script stops
    with "DB connection refused by configuration". A manual run also needs `APP_IMAGE` exported: the image
    currently deployed, the image on the last line of `clients/<name>/deploys.log` (`docker/deploy.sh` sets
    it for you). `docker compose` stands for your engine's compose: `podman compose` where the engine is
    podman (the repo's `npm run compose` picks it).

    Run it in `cron`: it reaches the media bucket, so an erased account's avatar is deleted again too, and the
    production image has no npm. `--no-deps` because step 1 stopped `app`, `worker`, `worker-heavy` and `cron`, and
    `run` would otherwise start their dependencies. Step 1 is the guard: nothing checks that they are stopped, and
    the purge job (which has no HTTP port to probe) must not run beside it. It erases again each account the
    ledger names since `--since`, keeping the original erasure date, and writes one restoration-log audit row
    (`auth.erasures.reapplied`: who, which snapshot, the counts and ids). Safe to repeat; it exits non-zero
    while any account could not be erased.

    It also deletes the **held jobs** that still name an erased account's address (a mail waits in `jobs`
    while the broker is down, and a dead one keeps its payload for 7 days). It
    does this twice: inside each erasure, and once more at the end, because re-sending the restored outbox
    rows can hold a new job for an address that was just erased. The log row lists the ids of the jobs removed
    (`heldJobsRemoved`), never the addresses. If it fails in the final sweep (the account is then listed under
    `failed` and the exit code is 1), restart from step 2 (restore again) and rerun: the restored accounts bring
    their addresses back.

    **4b · Empty the work queues.** The broker still holds messages from before the restore: mails and
    exports for accounts the restored database may not know, and for people just erased. With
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

    **4c · Log everyone out.** The restored `sessions` table holds sessions that were revoked after the
    snapshot (a logout, a password change, a stolen device) and brings them back to life. Delete every session and
    every one-time token except the two kinds a person needs after a restore (the link that cancels a deletion, and
    the link that undoes an email change):

    ```sh
    docker compose --env-file "clients/$COMPOSE_PROJECT_NAME/.env" -f compose.yaml -f compose.production.yaml \
        exec database mongosh --tls --tlsCAFile /keyfile-dir/mongo-ca.crt \
        -u "$MONGO_ROOT_USER" -p --authenticationDatabase admin "<MONGO_DB>" --eval '
          db.sessions.deleteMany({});
          db.verificationtokens.deleteMany({ type: { $nin: ["account-restore", "email-change-undo"] } });
          db.users.updateMany({ deletedBy: "unverified" }, { $unset: { deletedAt: "", deletedBy: "" } });
          db.users.updateMany({ unverifiedDueAt: { $exists: true } }, { $unset: { unverifiedDueAt: "", unverifiedRemindersDue: "" } });
        '
    ```

    The last two lines open what the unconfirmed-account job locked and drop every one of its dates, so everyone not yet
    confirmed gets a fresh week, two reminders and new links: nobody is erased on the strength of an old snapshot.

    Everyone signs in again. In `jwt` mode an access token already issued still works until it expires (10
    minutes). Then give staff the **post-snapshot security list**: what the restore undid that no script can redo.
    Read it from `auditlogs` (`timestamp` after the snapshot) or, if the database is gone, from Loki
    (`{service="api"} |= "<action>"`):

    | Look for                                                                                                             | What staff do                                                                                                                                                                                               |
    | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
    | `admin.api_key.revoked`, `system.api_keys.revoked_on_compromise`, `system.api_keys.revoked_on_erasure`               | Revoke those API keys again (`DELETE /api-keys/{id}`): the restore made them valid                                                                                                                          |
    | `auth.personal_token.revoked`, `admin.personal_token.revoked`, `system.personal_tokens.revoked_on_compromise`        | Revoke those personal tokens again (`DELETE /personal-tokens/{id}`): the restore made them valid. A wholesale revoke names only the person, so find the rows with `GET /personal-tokens?owner=<account id>` |
    | `admin.webhook_subscription.secret_removed`, `admin.webhook_subscription.secret_rotated`                             | Remove or rotate the signing secret again: a dropped secret came back                                                                                                                                       |
    | `auth.password.changed`, `auth.password_reset.completed`, `auth.two_factor.*`, `auth.oauth.*`, `auth.email_change.*` | Tell those users (the audit rows name the account) to redo the change. Nothing is reset for them                                                                                                            |

    With no surviving source, write it in the incident log, as for the erasures below. If a secret may have
    leaked, also rotate it: [Key and credential rotation](../operate/key-rotation.md).

    **4d · Clear the response cache.** The restored database moved under Redis, which keeps answering with what it
    cached. Same `--env-file` and `APP_IMAGE` as step 4; `limits` (the rate-limit Redis) is left alone:

    ```sh
    docker compose --env-file "clients/$COMPOSE_PROJECT_NAME/.env" -f compose.yaml -f compose.production.yaml \
        run --rm --no-deps cron node --import tsx scripts/db/cache-clear.ts
    ```

    **4e · Prove every secret opens.** Still with the stack stopped, and the
    same `--env-file` and `APP_IMAGE` as step 4. The dry run writes nothing, but decrypts every stored
    secret (TOTP and the replace waiting to arm, phones, notes, webhook secrets):

    ```sh
    docker compose --env-file "clients/$COMPOSE_PROJECT_NAME/.env" -f compose.yaml -f compose.production.yaml \
        run --rm --no-deps cron node --import tsx scripts/ops/reencrypt.ts --dry-run
    ```

    Exit 0: every value opens. Exit 1: the log lists each one that does not, by field and document id.
    Put the missing key back in the ring and run it again. If the key is gone for good, take a backup
    first, then clear only those values and tell the people to enter them again; for a phone:
    `db.users.updateOne({ _id: ObjectId("<id>") }, { $unset: { phone: "" } })`. A lost TOTP secret is
    a person locked out of their second factor: [the procedure](./locked-out-account.md).

5. **Start the stack** and look: send an authenticated request, fetch an image.

#### Erasures after a restore

A backup kept for six months holds whatever was erased since. The duty to **re-apply every erasure after a restore, before use** is the EDPB's: its 2025 coordinated enforcement report (p. 20) asks controllers to keep track of erasure requests and comply with them on restored systems. A stack whose modules keep no erasure ledger has nothing to re-apply but the owner's own list: what was deleted on the screens for a [request](./requests-without-an-account.md) is deleted again, once step 5 has started the app, over its loopback port and before the normal proxy block goes back. A module that erases personal data brings its ledger, its re-application script and the step above. The ledger records accounts only: what else was deleted by hand for a [request](./requests-without-an-account.md) is repeated from that list too. A waiting address and an unsent mail are repeated in step 4, before anything starts, because a worker sends a restored mail at once: run the [search block](./requests-without-an-account.md#search-by-hand), then the [delete block](./requests-without-an-account.md#delete-by-hand) and, where your list says that an old address was removed, [its own block](./requests-without-an-account.md#delete-old-address) (the database is up then, as in 4c). A note is repeated once step 5 has started the app. The promise is stated at [Data retention](../understand/data-retention.md#backups-and-erasure).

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
