---
source: docker/observability/loki.faro.rules.yaml
source_sha256: 1e16e46a1c95b26824c6f3b27f2b3f0e1b49418d71eb3d0f40229fe203567faa
context_sha256: e0bba4a2949ea4db9731e3ec4afb8f158900f4ab9868a495a80964f919cb577d
generated_at: 2026-12-14T09:40:42.974969+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/loki.faro.rules.yaml

## Purpose
Loki ruler alert rules for Core Web Vitals (LCP, INP, CLS) of the `frontend` service. They are evaluated against the measurement log lines that `alloy-faro` stores (compose profile `faro`). Alerts that fire go to the Alertmanager named in `loki.config.yaml`. With no browser traffic there are no lines, so no alert fires. Thresholds are meant to be tuned per site.

## Key elements
- Group `web-vitals`, containing three alerts, all `severity: warning` with `for: 15m`.
- `FrontendLcpSlow`: p75 Largest Contentful Paint over 4000 (4 s).
- `FrontendInpSlow`: p75 Interaction to Next Paint over 500 (ms).
- `FrontendClsHigh`: p75 Cumulative Layout Shift over 0.25.
- Common query shape: `quantile_over_time(0.75, {service="frontend", kind="measurement"} | logfmt | __error__="" | unwrap <field> [30m]) by (service) > <threshold>`.
- Each alert is `and`-ed with a volume guard: `sum by (service) (count_over_time(... | <field> != "" [30m])) > 20`. It requires more than 20 lines containing that field in the 30 m window.

## Relationships
- `docker/observability/loki.config.yaml`: configures the Loki ruler and the Alertmanager that receives these alerts, per the file's header comment.
- `compose.production.yaml`: the header ties the logs to the compose profile `faro`, which runs `alloy-faro`. This file only describes that link and does not itself reference the compose file.

## Notes
- Thresholds are Google's "poor" boundaries, applied to the p75 value.
- `__error__=""` drops lines missing the field instead of failing the query, since the SDK may send each vital alone.
- The `!= ""` filter in the guard counts only lines that carry the specific vital.
- Units are taken from the logged values: LCP and INP compared as 4000 and 500, which correspond to ms; CLS is unitless.
