---
source: src/modules/observability/tests/unit/health-identity.test.ts
source_sha256: 43ba67db8398fc24220199d26220ffb49526ca47a178a27a2d8a2a5d3a6e45f0
context_sha256: 34facff7e7305ae0b75b77a0c5abc9544ba3fa4a6c6e45d353d0723404021fec
generated_at: 2026-12-14T12:12:09.193792+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/tests/unit/health-identity.test.ts

## Purpose
Unit tests for the two identity fields in the `GET /observability/health` payload, `environment` and `service`. These fields say which process answered. The tests call `buildObservabilityHealth()` and check only those two fields.

## Key elements
- **Module mocks**: `../../services/job-health` (`jobHealth`), `../../services/parked-jobs` (`queueHealth`) and `@kernel/outbox` (`outboxCounts`) are mocked to resolve with empty or zero values (`[]`, `[]`, `{ pending: 0, dead: 0 }`). What those functions read is covered by their own suites.
- **`describe('buildObservabilityHealth identity')`** has four cases:
  - An unset `NODE_ENV` gives `environment: 'unset'`. The test name says an unset value means a deployment, not development.
  - `NODE_ENV='staging'` gives `environment: 'staging'`, reported as written.
  - An unset `NODE_SERVICE_NAME` gives `service: 'api'`. The test name says this matches how logs and traces name the service.
  - `NODE_SERVICE_NAME='app-api'` gives `service: 'app-api'`.

## Relationships
- **`src/modules/observability/services/health.ts`**: the module under test. The file imports `buildObservabilityHealth` from it and asserts on the result with `toMatchObject`.
- **`tests/support/environment.ts`**: supplies `setEnvironment` (imported as `@tests/environment`). The tests use it to set or unset `NODE_ENV` and `NODE_SERVICE_NAME` before each call.

## Notes
- The `jest.mock` calls sit above the imports so the mocks are in place when `health.ts` loads.
- Assertions use `toMatchObject`, so other fields in the health payload are deliberately not checked.
- The file does not reset the environment itself. Any restoration between tests would have to come from `setEnvironment` or global test setup, which this file doesn't show.
