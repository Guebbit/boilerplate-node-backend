---
source: tests/cross-cutting/metric-names.test.ts
source_sha256: f6283808b6695bcb0dc5ebab5683b22bb63d3b595ec07c5f4eff8685a15fb020
context_sha256: 24888ac307691d95925406895b224874729749803f41988902ceb3dd1f7d6fa5
generated_at: 2026-12-14T08:30:08.361778+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/metric-names.test.ts

## Purpose
A cross-cutting guard test for Prometheus metric names. Names are declared in code, but they are consumed by Prometheus, Grafana and alerts outside this repo, and only the declaration is type-checked. A rename compiles and passes unit tests, yet the overview endpoint silently reports the counter as absent and dashboards go flat. The test reads source text, not imported modules, because importing would boot Mongoose and collect a metric that aggregates a collection.

## Key elements
- `withoutComments(source)`: strips block and full-line `//` comments so a note between `new Counter({` and `name:` doesn't hide a declaration.
- `metricFiles()`: discovers every `<MODULES_ROOT>/<module>/metrics.ts` by scanning the modules directory rather than using a fixed list.
- `Declaration`: interface holding the `module` and metric `name`.
- `declarations()`: extracts names from `new Counter|Gauge|Histogram|Summary({ name: '...' })` via regex over comment-stripped text. It also adds the names in `infrastructureMetricData` (imported from `@infrastructure/observability/metrics.generated`) under the module `infrastructure`.
- Test `finds the metrics and the readers it means to check`: a canary asserting at least one metrics file and at least one declaration, so later sweeps can't pass vacuously over an empty list.
- Test `registers every metric on the shared registry`: for each metrics file, the count of metric constructors must equal the count of `registers: [metricsRegistry]` occurrences. Mismatches are reported as `<module>: N metric(s) declared, M on metricsRegistry`.

## Relationships
- `tests/support/paths.ts`: supplies `MODULES_ROOT` (imported as `@tests/paths`), the directory scanned for module metrics files.
- `tests/unit/scripts/mutation/ci/waves.test.ts`: no interaction is visible in this file.

## Notes
- The registry check is what justifies reading text: a metric on its own registry would never be exposed by `/metrics` or found by the overview, yet would still look declared.
- Deliberately not asserted: one owner per name (`prom-client` throws on duplicates) and naming style (snake_case, `_total`, `help`), which are left to review.
- The header invites forks that add an overview endpoint reading names by string to add their own case here.
- The registration check only compares counts, so it does not verify which constructor each `registers:` entry belongs to.
