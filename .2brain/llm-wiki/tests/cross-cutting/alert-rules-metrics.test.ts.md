---
source: tests/cross-cutting/alert-rules-metrics.test.ts
source_sha256: 827aa1e2623b959984ef91401b2dff942cd3e0ae6f6bd6e9a7b15a5df41b8d9f
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T12:52:33.392760+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/alert-rules-metrics.test.ts

## Purpose
A static guard test that checks every `*_total` counter read by a Prometheus alert rule is actually registered in the source code. A misspelled or renamed metric makes an alert expression evaluate to an empty vector, so the alert never fires and nothing reports it. The test reads the rule file and the source files as text, so it boots no process.

## Key elements
- `RuleFile`: interface for the parsed rules YAML (`groups[].rules[]` with `alert` and `expr`).
- `sourceFiles(directory)`: recursively lists `.ts` files under a directory. It skips any directory named `tests`.
- `rules`: `docker/observability/prometheus.alert-rules.yaml`, read from `REPO_ROOT` and parsed with `yaml`.
- `registered`: a `Set` of every metric name found by matching `name: '<metric>'` literals (regex `name:\s*'([a-z][a-z0-9_]*)'`) in all `.ts` files under `src/`.
- `readByRules`: a list of `{ alert, metric }` pairs, one for each `*_total` identifier found in a rule's `expr`.
- Test suite `alert rules and the metrics behind them`:
  - A sanity test asserts `readByRules.length > 10` and `registered.size > 30`, so the checks can't pass on empty lists.
  - A parameterized `it.each` test asserts, for each `(alert, metric)` pair, that `registered.has(metric)` is true.

## Relationships
- Imports `REPO_ROOT` from `@tests/paths` (`tests/support/paths.ts`). It uses it to locate both the alert rules YAML and the `src/` directory.

## Notes
- Only `*_total` counters are checked. The rules also read `up`, `http_*` and `nodejs_*` metrics. These come from Prometheus and prom-client's default collectors, not from `name:` literals in this repo, so they are excluded.
- Registration is detected by regex over source text, not by inspecting a live registry. A metric name that is built dynamically, or declared in a form other than `name: '...'`, would not be recognized.
- `registered` includes any `name: '...'` literal in `src/`, not only counters, so a name that matches a non-counter would still pass.
- The sanity thresholds (`> 10` rules, `> 30` registered names) are hard-coded. They would need updating if the rule set or metric count falls below them.
