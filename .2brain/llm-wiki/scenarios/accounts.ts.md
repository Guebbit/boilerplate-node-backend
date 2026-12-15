---
source: scenarios/accounts.ts
source_sha256: b5982a25e380f0cf0a0b445d041b2bb0b30a3f14abcc6ea0296866e13b66e053
context_sha256: d6878f22669dae6658333a804e3676885751185fe6b6f598d4cf4719c7a2248b
generated_at: 2026-12-14T09:50:00.729153+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/accounts.ts

## Purpose
Defines who the seed (demo/e2e) accounts are: their fixed ids, their login credentials, and the data published to the paired frontend. Logins, states and roles come from `shared/scenarios/personas.generated.yaml` (via `personas-schema`); the ids live here because other scenario files seed rows owned by these people and import the id from this file. Passwords stay plaintext because the user schema's pre-save hook hashes them.

## Key elements
- **`SEED_*_ID` constants** — fixed 24-char hex ObjectId strings: `SEED_ADMIN_ID`, `SEED_USER_ID`, `SEED_EDITOR_ID`, `SEED_MODERATOR_ID`; five customer personas (`SEED_UNVERIFIED_ID`, `SEED_TWO_FACTOR_ID`, `SEED_PENDING_EMAIL_ID`, `SEED_BANNED_ID`, `SEED_SECOND_USER_ID`); and staff (`SEED_MANAGER_ID`, `SEED_SUPPORT_ID`, `SEED_OPERATOR_ID`).
- **`SEED_IDS`** — `Readonly<Record<PersonaName, string>>` mapping every persona name to its id, spreading in `modulePersonaIds` from `persona-ids.generated`.
- **`SeedLogin`** — interface: `email`, `password`, optional `totpSecret` (authenticator armed), optional `backupCodes` (email-2FA persona).
- **`seedCredentials`** — `Record<PersonaName, SeedLogin>`, built once at module load by reading `seedPasswords()` and mapping over `PERSONA_NAMES`. `totpSecret` is added when the persona's `state.authenticator` is set; `backupCodes` when `state.twoFactor` is set.
- **`SEED_STAFF_TOTP_SECRET`** — plaintext base32 authenticator secret, from `seedPasswordsConfig().NODE_SEED_STAFF_TOTP_SECRET`.
- **`SEED_TWO_FACTOR_BACKUP_CODES`** — five fixed plaintext 10-hex-char codes (the row stores only digests; they are single-use, so the reset restores them).
- **`SEED_PENDING_EMAIL_TARGET`** — the pending email address, taken from `personas.accounts.pendingEmail.state.pendingEmail`.
- **`SEED_ADMIN_PASSWORD` / `SEED_USER_PASSWORD`** — plaintext passwords taken from `seedCredentials`.
- **`describeSeed(scenario, subjects)`** — returns `{ scenario, accounts: seedCredentials, subjects }`, the body for `GET /__test/scenario` and `--describe-to`.

## Relationships
- **`scenarios/config.ts`** supplies `seedPasswords` and `seedPasswordsConfig` (password overrides and the TOTP secret).
- **`scenarios/personas-schema.ts`** supplies `personas`, `PERSONA_NAMES` and the `PersonaName` type, which drive the credentials and the shape of `SEED_IDS`.
- **`scenarios/users.ts`** builds the user rows from these ids. Other scenario files such as `scenarios/subjects.ts`, `scenarios/notes.ts` and `scenarios/access-model.ts` seed data belonging to these accounts. The comments name only `users.ts` explicitly.
- **`scenarios/apply.ts`** and **`scenarios/support/demo.ts`** are graph neighbors, and `describeSeed` is what the describe/`__test/scenario` output uses.
- **Tests:** `tests/unit/scenarios/accounts.test.ts`, `tests/integration/scenarios/apply.test.ts` and `tests/integration/access.test.ts` cover this file's exports.

## Notes
- Credentials are evaluated at import time, so the env-derived passwords and TOTP secret are fixed once the module loads.
- Passwords, the TOTP secret and the backup codes are plaintext by design; the stored rows hold hashes or encrypted values.
- The paired frontend's e2e reads logins from the published description (`seedCredentials`) rather than keeping its own copy.
- The `Object.fromEntries` result is cast to `Record<PersonaName, SeedLogin>`, which is safe because `PERSONA_NAMES` lists every key once.
