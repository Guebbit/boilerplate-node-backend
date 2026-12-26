---
source: docker/observability/loki.faro.rules.yaml
source_sha256: 1e16e46a1c95b26824c6f3b27f2b3f0e1b49418d71eb3d0f40229fe203567faa
context_sha256: 172f01982bd06201d6fe089e2149b70f0b282366c0b94eeeb47cac5d9953f8b1
generated_at: 2026-12-24T23:25:24.327156+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/loki.faro.rules.yaml

## Purpose
Loki ruler rules that alert on Core Web Vitals (LCP, INP, CLS) for the `frontend` service. They are computed from the measurement log lines that `alloy-faro` stores (compose profile `faro`). Loki's ruler evaluates them and sends firing alerts to the Alertmanager named in `loki.config.yaml`. If there is no browser traffic, there are no lines and no alerts. The thresholds are meant to be tuned per site.

## Key elements
All rules are in one group, `web-vitals`. Each rule is a `warning` alert with `for: 15m`.

- **`FrontendLcpSlow`**: fires when p75 `lcp` is over 4000 (4 s).
- **`FrontendInpSlow`**: fires when p75 `inp` is over 500 (500 ms).
- **`FrontendClsHigh`**: fires when p75 `cls` is over 0.25.

Each `expr` has two parts joined with `and`:
- `quantile_over_time(0.75, {service="frontend", kind="measurement"} | logfmt | __error__="" | unwrap <field> [30m]) by (service) > <threshold>`.
- A volume guard: `sum by (service) (count_over_time(... | <field> != "" [30m])) > 20`. It requires more than 20 lines containing that field in the 30-minute window.

## Relationships
- `loki.config.yaml` configures the Loki ruler and the Alertmanager that receives the alerts. This file only defines the rules and sets no destination itself.
- The log lines come from `alloy-faro`, which is not in the neighbor list. The streams are selected by labels `service="frontend"` and `kind="measurement"`.

## Notes
- The thresholds are Google's "poor" boundaries, applied to the p75 over 30 minutes.
- `__error__=""` drops lines where logfmt parsing fails or the field is missing. This matters because the SDK may send each vital in a separate line.
- The more-than-20-lines guard keeps the alerts quiet when there are too few visitors.
- LCP and INP values are compared in milliseconds. CLS is unitless.
