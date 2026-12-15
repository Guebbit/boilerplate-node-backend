---
source: tests/cross-cutting/metric-names.test.ts
source_sha256: 80beeb549ae85b3d315c8358136a9fd8eaa8b6ac33ffebece131de743d651a9e
context_sha256: 24888ac307691d95925406895b224874729749803f41988902ceb3dd1f7d6fa5
generated_at: 2026-12-14T12:57:42.255606+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/metric-names.test.ts

## Purpose
A cross-cutting test that guards metric names, which are agreed on in three places but type-checked in only one. Metrics are declared in each module's `metrics.ts`, read by string in the observability overview controller, and referenced by Prometheus, Grafana and alerts outside the repo. A rename would compile and pass unit tests, but the overview would report the counter as absent and the dashboard would go flat instead of red. This test catches that.

## Key elements
- `OVERVIEW_CONTROLLER`: path to `src/modules/observability/controllers/get-observability-metrics-overview.ts`, built from `MODULES_ROOT`.
- `withoutComments(source)`: strips block and line comments so a note between `new Counter({` and `name:` doesn't hide a declaration. `src/modules/account/metrics.ts` has such a note.
- `metricFiles()`: discovers every `<module>/metrics.ts` under `MODULES_ROOT` instead of using a fixed list.
- `Declaration`: `{ module, name }` for one declared metric.
- `declarations()`: regex-extracts names from `new Counter|Gauge|Histogram|Summary({ name: '...'`. It also adds names from `infrastructureMetricData` (imported from `metrics.generated`) under the module `infrastructure`.
- `namesReadByLiteral()`: extracts the names in `readCounter('...')` calls from the controller source.
- Test cases:
  - **Canary:** asserts at least 3 metric files, 12 declarations and 3 literal reads, so the sweeps can't pass on empty lists.
  - **Resolves names:** every name the controller reads must be declared by some module.
  - **Shared registry:** in each `metrics.ts`, the count of `new Counter|Gauge|Histogram|Summary(` must equal the count of `registers: [metricsRegistry]`.

## Relationships
- `tests/support/paths.ts`: supplies `MODULES_ROOT` (imported as `@tests/paths`), used to locate the module directories and the controller.
- `tests/unit/scripts/mutation/ci/waves.test.ts`: no interaction is visible in this file.

## Notes
- It reads source text on purpose. Importing the modules would boot Mongoose and collect `products_low_stock_total`, which aggregates a collection.
- The registry check is what makes text reading sound. A metric on a private registry would still count as declared but would never be exposed by `/metrics` or found by the overview.
- It deliberately does not check one owner per name, because `prom-client` throws on duplicates. It also does not check style (snake_case, `_total`, `help`).
- `getSingleMetric` returning `undefined` looks the same as a deleted module, so the endpoint can't tell a rename from a deletion.
