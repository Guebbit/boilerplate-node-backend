---
type: task
audience: [operator]
---

# Rotate keys and credentials

The steps to replace an encryption key, a database password or the broker's. None of them is automated: each is a `mongosh` or `rabbitmqctl` command, or an env-var edit plus a deploy.
How the rings work: [Security: key and credential rotation](../understand/security-rotation.md).

## Database and backup credentials

Three separate secrets, three procedures.

**`mongo_app_password` / `mongo_root_password`** (files under `clients/<name>/secrets/`).
`docker/mongo-init.js` only runs against an empty data directory, so editing the file alone does
nothing to an existing volume.

1. Change the password inside Mongo:

    ```bash
    docker compose --env-file "clients/<name>/.env" -f compose.yaml -f compose.production.yaml \
      exec database mongosh -u "$MONGO_ROOT_USER" -p --authenticationDatabase admin --eval '
        db.getSiblingDB("<MONGO_DB>").updateUser("<MONGO_APP_USER>", { pwd: "<new password>" })
      '
    ```

2. Write the new value into the secret file.
3. Recreate the services that mount it: the running `app`/`worker`/`worker-heavy`/`cron` containers keep
   the old password in memory until they restart.

`mongo_root_password` is the same against the `admin` database:
`db.getSiblingDB("admin").updateUser("<MONGO_ROOT_USER>", ...)`.

**`mongo_backup_password`** (the `backup` role's login, used only by the `backup` container):

1. `db.getSiblingDB("admin").updateUser("backup", { pwd: "<new password>" })`.
2. Rewrite the file.
3. Recreate `backup`.

**`restic_password`** encrypts every existing snapshot, so changing the file alone locks the repository:

1. `restic key add` the new key.
2. Switch the file.
3. `restic key remove` the old one ([Backups](./backups.md)).

## The broker password

RabbitMQ reads `rabbitmq_password` only when it creates its user, on an empty data folder
([the production broker](../understand/rabbitmq.md#the-production-broker)). So the broker changes first, the
file second. Export `COMPOSE_PROJECT_NAME`, the client's name, first.

1. Write the new password beside the old one, and give it to the broker (`api` is `RABBITMQ_USER`):

    ```bash
    openssl rand -hex 32 > "clients/$COMPOSE_PROJECT_NAME/secrets/rabbitmq_password.new"
    docker compose --env-file "clients/$COMPOSE_PROJECT_NAME/.env" -f compose.yaml -f compose.production.yaml \
      exec -T -u rabbitmq queue rabbitmqctl change_password api < "clients/$COMPOSE_PROJECT_NAME/secrets/rabbitmq_password.new"
    ```

2. Rewrite the file, then remove the copy:

    ```bash
    cat "clients/$COMPOSE_PROJECT_NAME/secrets/rabbitmq_password.new" > "clients/$COMPOSE_PROJECT_NAME/secrets/rabbitmq_password"
    rm "clients/$COMPOSE_PROJECT_NAME/secrets/rabbitmq_password.new"
    ```

3. Recreate `app`, `worker`, `worker-heavy` and `cron`: they keep the old password in memory until they
   restart. `queue` stays as it is. `APP_IMAGE` is the image that runs now, the last line of the deploy log:

    ```bash
    export APP_IMAGE="$(tail -n 1 "clients/$COMPOSE_PROJECT_NAME/deploys.log" | cut -d' ' -f3)"
    docker compose --env-file "clients/$COMPOSE_PROJECT_NAME/.env" -f compose.yaml -f compose.production.yaml \
      up -d --no-deps --force-recreate app worker worker-heavy cron
    ```

## Encryption keys

The encryption key rotates as a ring (`NODE_PII_ENCRYPTION_KEY`). How the ring works: [Encryption-key rings](../understand/security-rotation.md#encryption-key-rings).

1. Prepend the new secret, keep the old one, newest first: `NODE_PII_ENCRYPTION_KEY=<new>,<old>`. No
   labels to write: each key's label is derived from the key itself, so two keys can never share
   one. Deploy — every new write now uses `<new>`; every row
   still stamped with `<old>`'s label keeps decrypting against the entry that wrote it.
2. Re-encrypt existing rows onto the new key: `npm run tool -- reencrypt`. In a deployed container, which
   has no npm, run it from `/app` as `node --import tsx scripts/ops/reencrypt.ts` (same flags). Nothing re-encrypts a row lazily:
   only a fresh write of that same field or this script moves it, so skipping it leaves rows
   on the old key that the next step would strand. `npm run tool -- reencrypt --dry-run` writes nothing but DECRYPTS every
   value: it prints, per field, how many sit on each key label (`unknown` when the ring has none of that
   label), then lists the values no ring key opens (field and document id, never the value) and exits 1.
   Run it after every [restore](./backups-restoring.md) too (step 4e). Batched, and safe to repeat: a value already on
   the newest key is not touched, so a second run writes nothing. The run logs `rewritten` (values the database changed)
   and `skipped`: a skipped value was changed or deleted during the run and is left as it is; the dry run of step 3
   shows whether any is still on the old key; if so, run this step again. Each owning module declares its own walk
   on its manifest (`reencrypt` in `module.ts`); `scripts/ops/reencrypt.ts` runs every
   enabled module's, so it names none. Not scheduled: a rotation is an event, not a cadence.
   Until it finishes, both entries must stay in the ring.
3. Once `npm run tool -- reencrypt --dry-run` reports nothing on the old key's label, drop it from the ring and deploy
   again. A row still stamped with a dropped key's label fails loudly (`Unknown <name> key version: <label>`)
   rather than reading as garbage.

## Read next

- [Security: key and credential rotation](../understand/security-rotation.md): how the rings work.
- [Backups](./backups.md): `restic_password`, and what a key change does to the snapshots.
