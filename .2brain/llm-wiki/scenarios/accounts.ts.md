---
source: scenarios/accounts.ts
source_sha256: b5982a25e380f0cf0a0b445d041b2bb0b30a3f14abcc6ea0296866e13b66e053
context_sha256: 5a01dca472b47a11541723210bebf29533a8acdb25ca9794d45a81e611b3aafd
generated_at: 2026-12-24T23:27:53.656624+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/accounts.ts

## Purpose
Defines the seed (demo/e2e) accounts: their fixed ObjectId-style ids, how to log in as each, and the credentials published to the paired frontend. Logins, states and roles come from `shared/scenarios/personas.generated.yaml` (via `personas-schema`). The ids live here because other scenario files seed rows owned by these people and import the id from this file. Passwords stay plaintext because the schema's pre-save hook hashes them.

## Key elements
- **`SEED_*_ID` constants** — fixed 24-char hex ids for each named account:
  - Demo accounts: admin, user, editor, moderator.
  - Customer personas: unverified, two-factor, pending-email, banned, second-user.
  - Staff accounts: manager, support, operator.
- **`SEED_IDS`** — `Record<PersonaName, string>` mapping every persona name to its id. It spreads in `modulePersonaIds` (from a generated persona-ids file) for module-owned accounts.
- **`SEED_STAFF_TOTP_SECRET`** — plaintext base32 authenticator secret, read from `seedPasswordsConfig().NODE_SEED_STAFF_TOTP_SECRET`.
- **`SEED_PENDING_EMAIL_TARGET`** — the unconfirmed new email, taken from the `pendingEmail` persona's state.
- **`SEED_TWO_FACTOR_BACKUP_CODES`** — five fixed, plaintext, single-use backup codes (10 hex chars each). The reset restores them.
- **`SeedLogin`** — interface with `email`, `password`, and optional `totpSecret` and `backupCodes`.
- **`seedCredentials`** — `Record<PersonaName, SeedLogin>`, built once at import time. Passwords come from `seedPasswords()` (an env override or the committed default). `totpSecret` is added when `state.authenticator` is set. `backupCodes` is added when `state.twoFactor` is set.
- **`SEED_ADMIN_PASSWORD` / `SEED_USER_PASSWORD`** — convenience exports taken from `seedCredentials`.
- **`describeSeed(scenario, subjects)`** — builds the JSON body `{ scenario, accounts, subjects }`. It is published by `GET /__test/scenario` and `--describe-to`.

## Relationships
- Imports `seedPasswords` and `seedPasswordsConfig` from `config.ts`.
- Imports `personas`, `PERSONA_NAMES` and `PersonaName` from `personas-schema.ts`.
- `users.ts` builds the user rows from these ids and the persona definitions.
- The comments say other scenario files seed rows that belong to these accounts and import the ids from here. Likely candidates among the neighbors are `api-keys.ts`, `personal-tokens.ts`, `notes.ts`, `access-model.ts` and `subjects.ts`, but the imports aren't visible in this file.
- `describeSeed` takes the subject-name-to-id map as a parameter. Its callers (such as `apply.ts` and `scenarios/support/demo.ts`) aren't visible here.
- Covered by `tests/unit/scenarios/accounts.test.ts`. The integration tests `tests/integration/access.test.ts` and `tests/integration/scenarios/apply.test.ts` are neighbors, and they presumably use the exported ids and credentials.

## Notes
- Passwords, the TOTP secret and backup codes are intentionally plaintext. The stored rows hold hashed or encrypted forms.
- `SEED_STAFF_TOTP_SECRET` and `seedCredentials` are evaluated at module load, so config and env values are read once on import.
- The paired frontend e2e reads logins from the published scenario description (`seedCredentials`) and keeps no copy of its own.
- Adding a persona means updating the YAML and the generated files. `SEED_IDS` is typed over `PersonaName`, so every name needs an id.
- `seedCredentials` uses an `as` cast because `Object.fromEntries` widens the type. It relies on `PERSONA_NAMES` listing each key exactly once.
