---
source: src/modules/account/tests/contract/two-factor.contract.test.ts
source_sha256: 2ee03c52d3cf275860dfa3bfd92481364e431158c65fb63565af626ad0970c99
context_sha256: c5ecd6dafda4aae24339e3a7baa0472a546c2d9f5d2ec0d115f8f4c1d7467131
generated_at: 2026-12-14T11:28:26.246900+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/contract/two-factor.contract.test.ts

## Purpose
Contract tests for the account module's second-factor endpoints: status read, disable, remove one method, regenerate backup codes, and mailing a login code. Each test checks that a success or refusal response matches the shape `openapi.yaml` publishes. The behaviour behind each endpoint is tested in `src/modules/account/tests/integration/two-factor.test.ts`, not here.

## Key elements
- **`mockOutbox`**: an array that captures `{ template, data }` for every queued email. `jest.mock` replaces `enqueueEmail` from `@infrastructure/adapters/mailer` with a version that pushes to it and sends nothing. The rest of the mailer module is kept real.
- **`beforeEach` hooks**: one sets `NODE_MAIL_TRANSPORT` to `outbox` through `setEnvironment`. The default `log` transport drops mailed codes. The other clears `mockOutbox`.
- **`Session`** (interface): holds the stored `user` and its `bearer` header value.
- **`verifiedSession()`**: creates a verified user (`ada@example.com`) and logs in. The email factor refuses unverified addresses.
- **`carryOn(session)`**: arming or removing a factor revokes all sessions. This helper uses `mintSession` with `amr: ['pwd', 'otp']` to replace the session's bearer.
- **`armTotp(session)`**: runs TOTP setup and confirm, stores the returned backup codes in `backupCodesOf`, calls `carryOn`, and returns the secret.
- **`backupCodesOf`**: a `Map` from secret to backup codes. A second factor uses these as proof when it is armed.
- **`armEmail(session, proof?)`**: runs email setup and reads the latest `account.two-factor-code` mail from `mockOutbox`. It then confirms with that code and calls `carryOn`.
- **`stopped()`**: arms TOTP, then sets `mfaTotalFailures: 100` on the user through `userRepository.updateMany`. This puts the account in the "factors switched off" state.
- **Describe blocks**:
  - `GET /account/2fa`: status with a factor armed.
  - Switched-off account: `factorsOff: true` on status. An app code on `/account/2fa/backup-codes` returns 422 with error code `TWO_FACTOR_FACTORS_OFF`.
  - `POST /account/2fa/backup-codes`: 200 with a fresh set on a valid code, 422 on a wrong code.
  - `POST /account/2fa/methods/{method}/remove`: 200 when one of two factors is removed, 404 for an unknown method (`carrier-pigeon`).
  - `POST /account/2fa/disable`: 200, and the status then shows no methods. The old `DELETE /account/2fa` returns 405 and `DELETE /account/2fa/methods/totp` returns 404.
  - `POST /account/login/2fa/send`: 200 with a masked `sentTo` (`a***a@example.com`) for a real challenge, 401 for a forged one.
  - `POST /account/2fa/methods/{method}/send`: 200 for an armed method and for a pending email enrolment while an app is armed. 422 for a method that is not armed.
  - A `POST /account/2fa/methods/{method}/setup` block begins at the end of the visible content.

## Relationships
- Uses `tests/support/*`: `contract` (imported for its side effects), `setup-test-db` (`setupTestDb`), `environment` (`setEnvironment`), `http` (`api`, `loginBearer`), and `totp` (`codeFor`, which generates time-offset codes from a secret).
- Uses `../factories` (`mintSession`) from the account module's test factories.
- Uses `@modules/users/tests/factories` (`createUser`, `userRepository`, `PLAIN_PASSWORD`). Tests also edit user documents directly through `userRepository`.
- The `mfaTotalFailures` value of 100 relates to the lockout logic in `src/modules/account/services/two-factor-lockout.ts`, but this file does not import it.

## Notes
- Tests assume `armTotp` and `armEmail` always succeed. They do not assert on setup or confirm responses.
- A second factor needs proof from an already-armed one. Tests pass a backup code from `backupCodesOf`.
- The `DELETE` test expects `[405, 404]`: `/account/2fa` still answers `GET`, so the wrong verb gets 405, while the method path no longer exists.
- Codes minted with `codeFor(secret, 1)` use an offset of 1, apparently so they differ from the offset-0 code used at setup confirmation. The file does not say so.
