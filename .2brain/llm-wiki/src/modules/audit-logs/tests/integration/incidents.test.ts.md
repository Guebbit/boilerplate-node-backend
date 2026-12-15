---
source: src/modules/audit-logs/tests/integration/incidents.test.ts
source_sha256: 5018790a93d0b282c93254e0af793fc547def753507395886f24d1b807a913c8
context_sha256: ed23ce0b386ec1c0cd7480db174a1199f4ddc67c8e2571b01b868baa9a34e056
generated_at: 2026-12-14T11:51:24.573082+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/tests/integration/incidents.test.ts

## Purpose
Integration tests for the platform operator's audit read, `auditLogService.searchIncidents`. They pin which audit rows the operator sees (an incident allow-list) and which are withheld, spelling out each action string and outcome. The file's header comment explains why: a prefix match alone would be wrong, because failed logins live under `auth.*` and `system.user.*` carries customer ids. The tests also check that IP addresses leave only as a keyed digest.

## Key elements
- `setupTestDb()` is called at module load to prepare the test database.
- `row(action, outcome, extra)` builds a partial `AuditLogDocument` with default actor fields (`user-1`, role `user`, scope `tenant`), a current timestamp, and a level of `warn` for failures or `info` for successes.
- `seed(rows)` creates one row per `[action, outcome]` pair.
- `seenByOperator()` runs `searchIncidents({})` and returns the sorted `action:outcome` strings.
- **"what it shows"** expects these failure rows to be visible:
  - `security.token.invalid_signature`, `security.forbidden`, `security.rate_limit_hit` and `security.reauth_required`.
  - `auth.login`, `auth.two_factor.challenge_failed`, `auth.oauth.failed` and `auth.refresh_token.reuse_detected`.
  - `system.webhook_subscription.auto_disabled`.
- **"what it withholds"** covers these cases:
  - A successful `auth.login` is hidden, while the failed one is shown.
  - Customer and admin activity is hidden: `order.*`, `payment.confirmed`, `admin.*`, `system.user.erased`, `system.user.soft_deleted`, `auth.signup`, `auth.password.changed` and `access.role.assigned`.
  - A `security.forbidden` row whose `metadata.reason` is `role_protected` is hidden. Other reasons, and rows with no metadata, stay visible.
  - `meta.totalItems` counts only incidents.
  - An `until` filter still returns the older incident.
  - An `actor` filter typed in capitals still matches, and the result stays inside the allow-list.
  - Operator-supplied filters such as `action: 'order.created'` are ANDed with the allow-list and never widen it.
- **"addresses"** covers three points:
  - `ip` becomes `hmac:` plus 12 hex characters, and the same address gives the same digest.
  - A row with no `ip` gets no `ip` property.
  - The admin's `auditLogService.search({})` still returns the raw IP.

## Relationships
- `src/modules/audit-logs/service.ts`: the system under test, through `searchIncidents` (operator) and `search` (admin).
- `src/modules/audit-logs/repository.ts`: the exported `auditLogRepository` is used to create (seed) the stored rows.
- `src/modules/audit-logs/model.ts`: supplies the `AuditLogDocument` type used to shape seed rows.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, which sets up the DB for the suite.

## Notes
- Timestamps in the `until` test are computed relative to now. The inline comment says the TTL index would drop rows older than the retention period, so fixed dates would be unsafe.
- The capitals test asserts `actor.toUpperCase() !== actor`, so it really exercises case handling.
- The test titles refer to the tenant's role protection as the source of `role_protected` forbidden rows. A comment says these name an account and are the tenant admin's business.
