---
source: src/modules/observability/tests/unit/metrics-overview.test.ts
source_sha256: bb839234cfa4517479b129b6032dd6c546ad969779a87a372b763b165f60d294
context_sha256: f09074b41985d5cfec2b25752790ae7d0f62f8af20b1508562dd56ef283c6a8a
generated_at: 2026-12-14T12:12:40.436541+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/tests/unit/metrics-overview.test.ts

## Purpose
Unit tests for the `GET /observability/metrics/overview` endpoint, checking that the domain rows carry real numbers. The controller looks up each counter by metric name on the shared prom registry instead of importing `account` directly. A renamed metric or an unregistered module would therefore silently degrade to zero. This spec has one test per wired row, each incrementing the real counter. It also tests the absent-counter path.

## Key elements
- **`describe('observability metrics overview')`**: the suite. `beforeEach` calls `jest.clearAllMocks()`.
- **Login test**: increments `auth_login_total` with `status: 'success'` (+2) and `status: 'failure'` (+3). It expects `auth.loginSuccess` and `auth.loginFailure` to rise by those amounts.
- **Signup test**: increments `auth_signup_total` with `status: 'success'` by 1. It expects `auth.signupSuccess` to rise by 1.
- **Database test**: observes three samples on the `db_client_operation_duration_seconds` histogram. Two are `find` on `users` with `outcome: 'success'`. One is `update` on `orders` with `outcome: 'error'`. It expects `database.queriesTotal` to rise by 3 and `database.errorsTotal` to rise by 1.
- **Absent-counter test**: removes `auth_signup_total` from the registry. It expects `auth.signupSuccess` to be `0` and the call not to throw. It then re-registers the metric.
- **`jest.mock('@infrastructure/http/response', ...)`**: replaces `successResponse` and `rejectResponse` with `jest.fn()`.

Each test calls `runOverview()` before and after the change and asserts on the delta. The only exception is the absent-counter test, which asserts an absolute `0`.

## Relationships
- **`src/infrastructure/observability/metrics-registry.ts`**: supplies `metricsRegistry`. The absent-counter test uses it directly through `getSingleMetric`, `removeSingleMetric` and `registerMetric`.
- **`src/modules/account/module.ts`**: imported for its side effects only. Loading the manifest pulls in the module's routes, controllers and metrics. That registers the real account counters on the shared registry without the spec naming any account internals.
- **`src/infrastructure/persistence/command-metrics.ts`**: imported for its side effects only. It supplies the database command histogram the database test observes.
- **`src/modules/observability/tests/unit/metrics-overview.support.ts`**: supplies the helpers `counter`, `histogram` and `runOverview`. This file only calls them. Their implementations are not visible here.

## Notes
- The registry is process-global and shared with later suites. The absent-counter test must restore `auth_signup_total` (`if (removed) registerMetric(removed)`).
- Importing the module manifests rather than the counters is deliberate. It keeps the spec on the same boundary as the controller under test, so the spec survives a domain being deleted.
- Because the tests assert deltas, they don't depend on the counters' starting values.
