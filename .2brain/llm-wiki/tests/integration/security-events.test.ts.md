---
source: tests/integration/security-events.test.ts
source_sha256: b67b40153f87602082cfbf9ccf1519ad18c0c3aa2accf0e272b396d7728a6a22
context_sha256: ae295e518898630384d544b725624ef653a8490da44ccf68986c03f6ce41ff46
generated_at: 2026-12-14T13:16:31.632663+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/security-events.test.ts

## Purpose
Integration test that drives the real app over HTTP to check which credential refusals the auth guards audit and count. A forged credential (bad JWT, bad `sk_` key, wrong metrics token) is an attack: it emits a `security.*` audit event and is stored as a row. An expired session, a suspended key holder, or a request with no credential is only a log line, plus a counter in the expired case. There is one test per event. The file also checks the failed-login identity, because it goes through the same audit path.

## Key elements
- `setupTestDb()`: sets up the test database for the file.
- `audited(spy)`: pulls the audit entry (the third argument) out of each call recorded on the spy.
- `waitForStored(action)`: polls `auditLogRepository.search` up to 50 times at 20 ms intervals until a row for `action` exists, and throws if none appears. It is needed because the sink write is fire-and-forget.
- `storedSecurityActionsAfterFlush()`: checks that no `security.*` row was stored. Absence can't be polled for, so it first sends a forged-token request and waits for that row, which flushes earlier writes. It then returns all stored `security.*` actions.
- `auditSpy`: a `jest.spyOn(auditLogger, 'log')` mock installed in `beforeEach`. `afterEach` restores it and switches back to real timers.
- `describe('a refused bearer JWT')`: covers these cases:
  - A malformed token is audited as `SECURITY_TOKEN_MALFORMED`.
  - A tampered signature is audited as `SECURITY_TOKEN_INVALID_SIGNATURE`.
  - No credential gives `SECURITY_UNAUTHORIZED` (`not_authenticated`) as a log line only, with no stored row.
  - A forged token is stored with `outcome: 'failure'`.
  - An expired token is logged as `SECURITY_UNAUTHORIZED` with reason `expired`, increments `staleCredentialsTotal` with labels `{kind: 'session', reason: 'expired'}`, is not stored, and doesn't leak the token.
- `describe('a refused sk_ credential')`: covers these cases:
  - A revoked key is audited as `SECURITY_API_KEY_REVOKED`, with `actorCredentialId` set to the first 11 characters of the secret.
  - A key whose owner is deactivated is a single `SECURITY_UNAUTHORIZED` line with reason `suspended`. It is neither stored nor logged as a revoked-key event, and the secret doesn't appear in the logs. Once the user is reactivated, the same key works again (200).
  - A well-formed key that was never minted is audited as an invalid signature.
  - A key's secret part in the request path is redacted to `sk_abcdefgh_[REDACTED]`, in both the stored row and the logged calls.
- `describe('a wrong metrics token')`: a wrong token on `/observability/metrics` is audited as `SECURITY_METRICS_TOKEN_INVALID` (with `NODE_METRICS_TOKEN` overridden). A scrape with no token is not audited.

## Relationships
- Uses the `@tests/*` helpers for requests, credentials, time and config. `api`, `authenticateAs` and `http` come from `tests/support/http.ts` and `api.ts`. `credentialHolding` comes from `credentials.ts` and mints an `sk_` key. `freezeDate` and `advanceDate` come from `clock.ts`. `withEnvironmentOverrides` comes from `environment.ts`. `setupTestDb` comes from `setup-test-db.ts`.
- Spies on `auditLogger` from `src/infrastructure/adapters/logger.ts`.
- Takes action names from `src/infrastructure/observability/audit.ts` (`coreAuditActions`) and `src/modules/observability/audit.ts` (`observabilityAuditActions`).
- Reads `staleCredentialsTotal` from `src/infrastructure/observability/security-events.ts`.
- Uses these repositories:
  - `auditLogRepository` and `AUDIT_SORT` (`audit-logs/repository`) to read stored audit rows.
  - `apiKeyRepository` (`api-keys/repository`) to revoke keys.
  - `userRepository` (re-exported from `users/tests/factories`) to deactivate and reactivate users.
- Passes `UNSCOPED` from `create-repository.ts` to `search` calls.

## Notes
- Audit storage is asynchronous. Tests that expect a stored row must call `waitForStored`. Tests that expect no row must use `storedSecurityActionsAfterFlush`.
- The expired-token test freezes and advances the clock by 24 hours. `afterEach` restores real timers.
- The route recorded for the path-redaction case is `/sk_abcdefgh_[REDACTED]`, without `/users`. This is because `request.path` is relative to the router the guard sits on.
- Several tests assert that raw secrets and tokens never appear in the logged calls.
