---
source: docker/mongo-rs-init.sh
source_sha256: c3210db77444c1ca103cc20c33bc30d7cda2ed4a6b484c6e0c8b793be61000b2
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T06:52:20.814197+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/mongo-rs-init.sh

## Purpose
A one-shot Bash script that initiates the single-node MongoDB replica set `rs0` on the `database` service, then waits until that node is PRIMARY before exiting. It runs against the real `--replSet`-enabled mongod. A separate init script can't do this, because the entrypoint's temporary init-script standalone runs without `--replSet`, so `rs.initiate()` fails there.

## Key elements
- **`TLS_OPTS`**: `--tls --tlsCAFile /ca-dir/mongo-ca.crt`, passed to every `mongosh` call. `database` requires TLS, and the CA cert is shared via `/ca-dir`, mounted read-only on this service.
- **`AUTHENTICATE`**: a JS snippet prepended to `--eval` scripts that need root. It reads the password from `/run/secrets/mongo_root_password` and calls `auth` on the `admin` database with `MONGO_ROOT_USER`. The password never appears as a `-p` argument, so it stays out of `ps` and `/proc/<pid>/cmdline`.
- **Ping loop**: retries `db.adminCommand('ping').ok` once per second until mongod answers. `ping` needs no auth.
- **Idempotent initiate**: calls `rs.status()`. If it throws because the set is uninitiated, it calls `rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: 'database:27017' }] })`. Otherwise it only logs that the set already exists.
- **PRIMARY wait loop**: authenticates, then polls `rs.isMaster().ismaster` once per second until the output contains `true`. It then prints `[mongo-rs-init] database is PRIMARY`.

## Relationships
No graph neighbors. The script is written to run alongside the compose `database` service, which runs mongod with `--replSet rs0`, `--tlsMode requireTLS` and `--keyFile`. The compose `setup` service's `depends_on` relies on this script exiting 0, and `db:sync` should only run after that.

## Notes
- The script uses `set -euo pipefail`.
- The ping loop duplicates the readiness gate because podman-compose 1.6 doesn't check healthchecks the way Docker Compose does, so `depends_on`'s `service_healthy` isn't relied on alone.
- `rs.initiate()` returns before the election finishes, so the final loop is what guarantees the set can take writes when the script exits.
- The `rs.status()` try/catch treats any exception as "not initiated".
- The loops have no timeout. If mongod never becomes reachable or PRIMARY, the script hangs.
