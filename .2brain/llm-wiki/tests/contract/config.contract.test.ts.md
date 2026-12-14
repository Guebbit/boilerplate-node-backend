---
source: tests/contract/config.contract.test.ts
source_sha256: cf82f2f7862c992f8c98fecb98f4ce711b5890975abb9fdf6fcfd280e46ed955
context_sha256: e8a5927b554017039a0c9543309899c551e3b857c7a71268f7b189be35ca6911
generated_at: 2026-12-14T08:23:57.680258+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/config.contract.test.ts

## Purpose
Contract tests for the public `GET /config` endpoint, the response a client boots from. Per the header comment, it carries the kernel's part (the support address) plus each module's member. `site`'s `operator` appears only once set, and that case is covered in `src/modules/site/tests/contract/operator.contract.test.ts`.

## Key elements
- `withoutEnvironmentInThisFile([...])`: removes the `NODE_LEGAL_NAME`, `NODE_LEGAL_STREET`, `NODE_LEGAL_CITY`, `NODE_LEGAL_ZIP` and `NODE_LEGAL_COUNTRY` env vars for this file, so no operator is configured.
- `setupTestDb()`: sets up the test database for the suite.
- `describe('GET /config')` with three cases:
  - Responds 200 without a credential, and the body's only key is `supportEmail`.
  - After `setEnvironment({ NODE_SUPPORT_EMAIL: 'help@app.example' })`, `supportEmail` equals that value.
  - The `cache-control` header is exactly `public, max-age=60`. The test title gives the reason: nothing in the response is live per request.

## Relationships
- `@tests/contract` (`tests/support/contract.ts`): imported for its side effects only, as the shared contract-test setup.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): provides `setupTestDb`.
- `@tests/http` (`tests/support/http.ts`): provides `api()`, used to issue `GET /config` requests.
- `@tests/environment` (`tests/support/environment.ts`): provides `setEnvironment` and `withoutEnvironmentInThisFile`, used to control env vars.

## Notes
- The "only `supportEmail`" assertion depends on the legal-name env vars being removed. Those vars drive the `operator` member, which is why they are cleared at the top of the file.
- Tests are checked at the HTTP level through `api()`, not by calling internals.
