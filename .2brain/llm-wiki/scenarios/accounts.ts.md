---
source: scenarios/accounts.ts
source_sha256: e8cde1504d7e6d704041b8571ead2d373aed8a7a4e07fab3d6ad7d740a9491fc
context_sha256: 8ab18b5c094d79078cfc8c6a910ca6199cfd1cb1aea56467eac66163c9349998
generated_at: 2026-12-14T07:02:13.890010+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/accounts.ts

## Purpose
Defines the two seed accounts (admin and ordinary user) that a generated API client collection signs in with: their fixed ids and their logins. It also builds the JSON body that describes the current scenario to the paired frontend and harness. Login names and states come from `shared/scenarios/personas.generated.yaml`. Passwords are deliberately plain text, because the collection must send them.

## Key elements
- `SEED_ADMIN_ID` – fixed 24-char hex id of the demo owner (admin). It is a real ObjectId whose leading bytes date it to February 2024.
- `SEED_USER_ID` – fixed id of the demo non-admin user, in the same format.
- `SeedLogin` – interface with `email` and plain-text `password`. The password is the env override or the committed default.
- `seedCredentials` – `Record<'admin' | 'user', SeedLogin>`, built once at module load. Emails come from `personas.accounts.admin/user.email`, and passwords come from `seedPasswords()`.
- `describeSeed(scenario, subjects)` – returns the body published by `GET /__test/scenario` and `--describe-to`. It contains:
  - `scenario`: the name, or `undefined` before the first build.
  - `accounts`: always `{}`, since no account is seeded.
  - `adminKey`: `adminKeyConfig().NODE_ADMIN_KEY`.
  - `subjects`: the name-to-id map passed in.

## Relationships
- `./config` – supplies `seedPasswords()`, which provides the passwords for `seedCredentials`.
- `./personas-schema` – supplies `personas`, the source of the admin and user emails.
- `@modules/admin-key/config` (`src/modules/admin-key/config.ts`) – supplies `adminKeyConfig()`, which `describeSeed` uses for the admin key.
- `scenarios/apply.ts`, `scenarios/subjects.ts` and `scenarios/support/demo.ts` are graph neighbors. This file does not import them, and the content shown does not say how they use it. `subjects` is a parameter of `describeSeed`, so a caller supplies that map.

## Notes
- Passwords are plain text by design, so don't treat them as secrets.
- `seedCredentials` is evaluated at import time, so the passwords from `seedPasswords()` are read once at that point.
- The `accounts: {}` in `describeSeed` is intentional: it is empty because no account is seeded.
