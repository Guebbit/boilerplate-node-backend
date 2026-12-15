---
source: src/modules/account/tests/integration/auth-events.test.ts
source_sha256: d15f941834c8e5596e081c4f0677e04e731c48517c6351a1e5da196739cc8f39
context_sha256: 80d97a981a8fecaa4b1a0db997498489f9553b8915620557b0ae1d42b0a644d5
generated_at: 2026-12-14T11:28:35.043219+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/auth-events.test.ts

## Purpose
Integration tests for what the account module writes to the audit trail when a one-time link token is refused and when a login fails. Rejected tokens are recorded under `auth.*` rather than `security.*`, since a customer with a stale link is the usual cause. A failed login's target is a normalised keyed digest of the email, so a spray of attempts cannot hide behind letter case.

## Key elements
- `auditSpy`: a `jest.spyOn(auditLogger, 'log')` spy installed in `beforeEach` and restored in `afterEach`. `afterEach` also calls `jest.useRealTimers()`.
- `Entry`: the shape of an audit entry the logger receives (`action`, optional `targetId`, optional `metadata`).
- `entries()`: returns the third argument of every `auditLogger.log` call as an `Entry`.
- `rejectedFlows()`: returns the `metadata.flow` of every `AUTH_ONE_TIME_TOKEN_REJECTED` entry.
- `describe('an unknown one-time token')`:
  - A table-driven case hits five endpoints with `token: 'never-issued'`. The flows are `password_reset`, `email_verify`, `email_change`, `email_change_undo` and `account_restore`. Each must return 422, record exactly one rejected entry with that flow, and increment `authOneTimeTokenRejectedTotal` with label `{ flow }` and value 1.
  - An expired reset token (planted with a 60s TTL, then the clock advanced 1h) is audited as `password_reset`, the same as an unknown token.
  - A reset with mismatched `password` and `passwordConfirm` records no rejected-token entry.
- `describe('a failed login')`:
  - The email `'  Victim@Example.COM '` is audited with `targetId` equal to `pseudonymise('log', 'victim@example.com')`. The serialised entries never contain the raw address.
  - A non-string email (`{ $ne: '' }`) is still audited, but with no `targetId`.
  - Correct credentials plus an unknown extra field (`role`) return 422. The failure is still audited with the pseudonymised target.

## Relationships
- `@infrastructure/adapters/logger` supplies `auditLogger`, which the tests spy on.
- `@infrastructure/security/pseudonymise` supplies `pseudonymise`, which computes the expected `targetId`.
- `@modules/account/audit` supplies `accountAuditActions`, used to match `AUTH_ONE_TIME_TOKEN_REJECTED` and `AUTH_LOGIN` entries.
- `@modules/account/metrics` supplies `authOneTimeTokenRejectedTotal`, which is reset and read in the table-driven case.
- `../factories` supplies `plantToken`, which creates the expiring reset token.
- `@modules/users/tests/factories` supplies `createUser` and `PLAIN_PASSWORD`.
- `@tests/http` supplies `api()`, the HTTP client used for all requests.
- `@tests/clock` supplies `freezeDate` and `advanceDate`, used for the expiry case.
- `@tests/setup-test-db` supplies `setupTestDb()`, called at module level.

## Notes
- Request bodies are strict: only the reset flow carries password fields, and the unknown-field login case relies on the contract rejecting stray keys.
- In the unknown-field login case, the failure is recorded before the stray key refuses the request. The credentials themselves are correct.
- The log call is mocked to return `auditLogger`, so chaining still works. Entries are read from `call[2]`.
