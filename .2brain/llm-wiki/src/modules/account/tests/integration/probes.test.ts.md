---
source: src/modules/account/tests/integration/probes.test.ts
source_sha256: 4225016a39ee9ebb2cebaf007b06442e251b861af8bc038443676865c350d9a4
context_sha256: 2d92a44803053ae2ef64e2cee13d9093e2f633d607617e590a5e00d7e3fe2741
generated_at: 2026-12-14T11:33:28.488297+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/probes.test.ts

## Purpose
Integration test that checks each request registered in `src/modules/account/probes.ts` actually returns the HTTP status its own name claims (for example, `'Probe: 409 on a signup that already exists'` should return 409). The probes are shipped in every generated API client collection because the contract can't describe them. This test runs them against the real app, so their descriptions aren't taken on trust.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `claimedStatus(name)`: pulls the first standalone three-digit number out of a probe name and returns it as the expected status. It throws if the name contains no status.
- `probeByName(name)`: looks a probe up in the `probes` array. It throws a descriptive error if none matches, so renaming a probe fails loudly.
- Test `401 with a bogus token`: sends a GET to the probe's `path` with `Authorization: Bearer not.a.real.token`. It expects the claimed status.
- Test `409 on a signup that already exists`: creates a user with `createUser({ email: 'admin@example.com' })`. It then POSTs to the probe's `path` with the probe's `body`, overriding `email`, `password` and `passwordConfirm` with that user's email and `PLAIN_PASSWORD`. It expects the claimed status.

## Relationships
- `@modules/account/probes` (`src/modules/account/probes.ts`): provides the `probes` list under test. The test uses each probe's `name`, `path` and `body`.
- `@modules/users/tests/factories`: provides `createUser` and `PLAIN_PASSWORD`, used to seed the existing user for the 409 case.
- `@tests/http`: provides `api()`, the request helper used to call the app. The spec's `tests/support/api.ts` neighbor is not imported directly here.
- `@tests/setup-test-db`: provides `setupTestDb`, which sets up the DB lifecycle.

## Notes
- The seeded email (`admin@example.com`) is a local stand-in for the `{{seedToken}}` placeholders that resolve against the full demo dataset (`scenarios/subjects.ts`). The test doesn't apply the whole scenario.
- Only probes that can be reproduced with local fixtures are covered. A new probe needs its own test case that looks it up by name.
- Each probe's expected status comes from its name, so a probe name must contain a three-digit status.
