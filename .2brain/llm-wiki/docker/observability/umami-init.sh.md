---
source: docker/observability/umami-init.sh
source_sha256: 5710ab1a075a121932ac50e13445066d976b8c2a4a2cea760bca9cedd1fb92e5
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:43:17.629905+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/umami-init.sh

## Purpose
A one-shot POSIX shell init script for Umami (the analytics service). Umami has no env var for admin credentials and always seeds a fixed `admin`/`umami` account on first boot. This script waits for that account to exist, then overwrites its username and password with values from the environment. It also creates a default website with a known ID, so the stack is ready to log in and track with no manual steps.

## Key elements
- **`ADMIN_ID`**: the fixed UUID (`41e2b680-648e-4b09-bcd7-3e2b10c06264`) of Umami's seeded admin user, which the script says is stable across v2 and v3.
- **Wait loop**: polls `psql "$DATABASE_URL"` every 2 seconds until the `"user"` row for `ADMIN_ID` exists.
- **Credential `UPDATE`**: sets `username` to `$UMAMI_ADMIN_USER` and `password` to a bcrypt hash of `$UMAMI_ADMIN_PASSWORD`. It uses `crypt(..., gen_salt('bf', 10))` from `pgcrypto`, which the script creates with `CREATE EXTENSION IF NOT EXISTS`.
- **Website `INSERT`**: adds a `"website"` row with `$UMAMI_WEBSITE_ID`, `$UMAMI_WEBSITE_NAME` and `$UMAMI_WEBSITE_DOMAIN`. The admin is both owner and creator. `ON CONFLICT (website_id) DO NOTHING` makes it idempotent.
- **Environment inputs**: `$DATABASE_URL`, `$UMAMI_ADMIN_USER`, `$UMAMI_ADMIN_PASSWORD`, `$UMAMI_WEBSITE_ID`, `$UMAMI_WEBSITE_NAME`, `$UMAMI_WEBSITE_DOMAIN`. The `UMAMI_*` values are passed to `psql` as `-v` variables and referenced as `:'name'`, so values are quoted safely.

## Relationships
No graph neighbors. The comments mention the `.env` file, the Postgres `umami_db_volume`, and the frontend's `data-website-id`, but none are linked in the dependency graph.

## Notes
- **First-run only.** The `UPDATE`'s `WHERE` clause matches only while the password is still the factory default `umami`. Later `up`s, and passwords changed in the UI, are left alone.
- **Changing `UMAMI_ADMIN_PASSWORD` in `.env` later has no effect.** Change the password in the Umami UI, or reset `umami_db_volume` to start fresh.
- **`$2b$` vs `$2a$`.** Umami 3 seeds a `$2b$` hash that pgcrypto's `crypt()` can't read. The guard rewrites the prefix to `$2a$` before comparing, which the script says is equivalent for a password this short. The new hash is `$2a$`, which Umami's bcryptjs verifies.
- **Unquoted heredoc.** The SQL heredoc is unquoted, so the shell expands `$ADMIN_ID`. The `$2b$` and `$2a$` literals are backslash-escaped (`\$`) to stop shell expansion.
- **Error handling.** `set -e` and `ON_ERROR_STOP=1` make the script abort on any SQL error. The wait loop discards `psql` errors (`2>/dev/null`), so it keeps retrying until the database and table are ready.
- **Logging.** On success it prints the login username and website ID, not the password.
