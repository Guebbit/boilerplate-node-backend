---
source: src/modules/observability/tests/unit/metrics-overview.support.ts
source_sha256: d5be3ecb79f6f29d20ea3b52ed747d154ea2f2ef4f63ecb7a20003ba4c3bd08d
context_sha256: f3f75b297e52377ee6d89d5c108713aeeec0fdef8ac2d2d504d47dcc2765937b
generated_at: 2026-12-14T12:12:27.103300+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/tests/unit/metrics-overview.support.ts

## Purpose
Shared test helpers for the metrics-overview unit suite. They look up registered metrics by name, run the overview controller, and return the payload the controller passed to `successResponse`. The file does not mock `@infrastructure/http/response`. Its header says the suite does that itself, because Jest module mocks are per test file and hoist there.

## Key elements
- `Overview` (interface): the subset of the controller payload the suite asserts on.
  - `auth`: `loginSuccess`, `loginFailure`, `signupSuccess`.
  - `database`: `queriesTotal`, `errorsTotal`.
- `counter(name)`: returns the metric registered under `name` from `metricsRegistry.getSingleMetric`. It is cast through `asStub` to an object with an `inc(labelsOrValue?, value?)` method.
- `histogram(name)`: same lookup by name, cast to an object with `observe(labels, value)`.
- `runOverview()`: calls `getObservabilityMetricsOverview` with two stubbed empty arguments. It then reads the `successResponse` mock's most recent call and returns that call's second argument as an `Overview`.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts`: `counter` and `histogram` read from its `metricsRegistry`. They resolve metrics by name the same way the controller does.
- `src/modules/observability/controllers/get-observability-metrics-overview.ts`: the controller `runOverview` invokes.
- `src/infrastructure/http/response.ts`: `runOverview` imports `successResponse` and reads its recorded calls as a mock. This only works if the importing test file has mocked that module.
- `tests/support/stub.ts`: supplies `asStub` (imported as `@tests/stub`), used for the loose typing and the dummy controller arguments.
- `src/modules/observability/tests/unit/metrics-overview.test.ts`: the suite that uses these helpers. It owns the mock of the response module.

## Notes
- `counter` and `histogram` are loosely typed on purpose. `getSingleMetric` returns the registry's `Metric` union, and narrowing it to `Counter` would assert the very thing the lookup leaves open.
- `runOverview` takes `calls.at(-1)?.[1]`, so it depends on the mock's call history. If the mock isn't reset between tests, the result depends on earlier calls.
