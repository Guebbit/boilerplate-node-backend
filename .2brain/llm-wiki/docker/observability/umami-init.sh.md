---
source: docker/observability/umami-init.sh
source_sha256: 5710ab1a075a121932ac50e13445066d976b8c2a4a2cea760bca9cedd1fb92e5
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T06:54:51.702870+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/umami-init.sh

## Purpose
A one-shot POSIX shell init script for Umami (the analytics service). Umami has no environment variable for admin credentials, because it always seeds a fixed `admin` / `umami` account on first boot. This script waits for that account to exist, then overwrites its username and password with values from the environment. It also pre-creates a website with a known ID, so the stack is ready to log in to and the frontend's `data-website-id` is known up front.

## Key elements
- **`ADMIN_ID`**: the fixed UUID (`41e2b680-648e-4b09-bcd7-3e2b10c06264`) of Umami's seeded admin user. The comment says it is stable across v2 and v3.
- **Wait loop**: polls `psql "$DATABASE_URL"` every 2 seconds until the `"user"` row for `ADMIN_ID` exists.
- **Credential `UPDATE`**: sets `username` to `$UMAMI_ADMIN_USER`. It sets `password` to a pgcrypto bcrypt hash (`crypt(..., gen_salt('bf', 10))`) of `$UMAMI_ADMIN_PASSWORD`. A `WHERE` guard restricts it to accounts that still have the factory password `umami`.
- **Website `INSERT`**: adds a `"website"` row using `$UMAMI_WEBSITE_ID`, `$UMAMI_WEBSITE_NAME` and `$UMAMI_WEBSITE_DOMAIN`, owned and created by the admin. It uses `ON CONFLICT (website_id) DO NOTHING`.
- **Environment inputs**: `$DATABASE_URL`, `$UMAMI_ADMIN_USER`, `$UMAMI_ADMIN_PASSWORD`, `$UMAMI_WEBSITE_ID`, `$UMAMI_WEBSITE_NAME` and `$UMAMI_WEBSITE_DOMAIN`. The values other than `$DATABASE_URL` are passed to `psql` as `-v` variables and used as `:'name'`, so they are quoted safely.

## Relationships
No graph neighbors. The comments refer to values from `.env`, to the `umami_db_volume` Postgres volume, and to the frontend's `data-website-id`. These are not files in the dependency graph, so the script's wiring is not visible here.

## Notes
- **First-run only**: after the password has been changed, later runs leave the credentials alone. That includes a change made in the Umami UI, and `down`/`up` with the Postgres volume intact does not reset it. Changing `UMAMI_ADMIN_PASSWORD` in `.env` afterwards does **not** re-apply. Change it in the UI instead, or reset `umami_db_volume`.
- **`$2b$` vs `$2a$`**: Umami 3 seeds a `$2b$` bcrypt hash, which pgcrypto's `crypt()` can't read. The guard rewrites the prefix to `$2a$` before comparing. The comment says this is the same algorithm for a password this short. The new hash is written as `$2a$`, which the comment says Umami's bcryptjs verifies.
- The script requires the `pgcrypto` extension and runs `CREATE EXTENSION IF NOT EXISTS pgcrypto`.
- The script uses `set -e`, and the main `psql` call uses `ON_ERROR_STOP=1`.
- The SQL heredoc is unquoted, so the shell expands `$ADMIN_ID`, and the `$2b$`/`$2a$` dollar signs are backslash-escaped to survive that expansion.
- The wait loop has no timeout. It runs forever if the admin row never appears.
- The website `INSERT` is idempotent, and edits made later in the UI are preserved.
