---
type: reference
audience: [anyone]
---

# Observability Endpoints

The `/observability/*` routes expose operational data for dashboards and monitoring tooling.

**None of these are public.** Every one of them is a PLATFORM-scope route: they answer about the
installation, not about one site, so the key they check is `read:ObservabilitySnapshot` and a
a tenant's own unrestricted role can never satisfy it — see
[Authorization](../understand/authorization.md). `/observability/events` and `/observability/metrics`
each carry their own guard rather than a bearer token, because neither caller can present one: an
`EventSource` cannot set an `Authorization` header, and a Prometheus scraper is not a user.

- **`read:ObservabilitySnapshot` via bearer token**: `/observability/health`, `/observability/metrics/overview`, `/observability/audit`
- **`read:ObservabilitySnapshot` via the `__Host-session` cookie** (the refresh token in `jwt` mode, the session id in `cookie` mode): `/observability/events` (`requirePermissionViaCookie`)
- **Scrape credential**: `/observability/metrics` (`isMetricsScraper` — `Bearer $NODE_METRICS_TOKEN`; with the variable unset the route answers 503 to everyone)

## Available endpoints

| Endpoint                              | Auth                                    | Description                                                                                         | Observability equivalent                                                             |
| ------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `GET /observability/events`           | `read:ObservabilitySnapshot`, by cookie | SSE stream: live metrics snapshot every 5 s                                                         | [Frontend Observability](../operate/frontend-observability.md)                       |
| `GET /observability/metrics`          | scraper                                 | Raw Prometheus exposition (text/plain)                                                              | [Prometheus](../operate/prometheus.md) scrape target                                 |
| `GET /observability/health`           | `read:ObservabilitySnapshot`            | Full health snapshot: DB status, memory, CPU, integrations, uptime                                  | [Grafana](../operate/grafana.md) health panels                                       |
| `GET /observability/metrics/overview` | `read:ObservabilitySnapshot`            | Curated KPI JSON: HTTP totals, error rate, latency p50/p95, auth counters, totals other modules add | [Prometheus](../operate/prometheus.md) / [Grafana](../operate/grafana.md) KPI panels |
| `GET /observability/audit`            | `read:ObservabilitySnapshot`            | A page of incident events from the persisted audit trail, newest first                              | [Loki](../operate/loki.md) log search                                                |

## Observability API vs Grafana

These endpoints return **the same underlying numbers you see in Grafana, but as a JSON snapshot** — no time axis, no historical trend. The one exception is the overview's `figures`: totals a module counts itself in the database, which Grafana does not chart.

| Endpoint                              | Grafana equivalent           | Notes                                                                                                                                                               |
| ------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /observability/metrics/overview` | Grafana KPI panels           | Reads the same prom-client counters/histograms that Prometheus scrapes. Identical numbers, point-in-time. `figures` is not one of them: each module counts its own. |
| `GET /observability/health`           | Grafana health/uptime panels | Overlaps with Prometheus data but also adds Node version, OS info, integration flags.                                                                               |
| `GET /observability/audit`            | Loki log search              | **Not** a Prometheus metric. Persisted incident events — security/access refusals, the kind of data Loki also ingests via Winston.                                  |

**When to use which:**

- **Grafana** → historical time-series, trends, alerts, operator/SRE workflows.
- **`/observability/*`** → current point-in-time snapshot; data layer for a custom product dashboard without the full Grafana stack.

## GET /observability/health

The **readiness** answer: can this instance serve what it promises, and which backing service is
missing when it cannot.

This is neither the liveness probe (`GET /livez`) nor the load-balancer readiness check (`GET /readyz`)
— see [The Observability Layer](../understand/observability-layer.md#the-four-properties-any-change-has-to-preserve)
for how the three divide up.

```json
{
    "status": "ok",
    "environment": "production",
    "service": "boilerplate-node-backend",
    "runtimeVersion": "v26.x.x",
    "uptimeSeconds": 3600,
    "dependencies": {
        "database": { "status": "ready" },
        "cache": { "status": "ready" },
        "queue": { "status": "disabled" }
    },
    "telemetry": {
        "loki": true,
        "otel": true,
        "umami": true,
        "faro": false,
        "analytics": { "provider": "umami", "configured": true }
    },
    "memory": {
        "rss": 125829120,
        "heapUsed": 47185920,
        "heapTotal": 83886080,
        "external": 2097152
    },
    "system": { "platform": "linux", "cpuCount": 4, "loadAvg": [0.5, 0.3, 0.2] },
    "jobs": [{ "name": "reap-orders", "lastSuccessAt": "2026-05-29T08:00:00.000Z" }],
    "queues": [{ "name": "worker.email.send", "parked": 0 }],
    "outbox": { "pending": 0, "dead": 0 },
    "timestamp": "2026-05-29T09:00:00.000Z"
}
```

`status` is `ok` when every dependency is `ready` or `disabled`, and `degraded` otherwise.

| Dependency status | Means                                                                            |
| ----------------- | -------------------------------------------------------------------------------- |
| `ready`           | connected and usable                                                             |
| `connecting`      | handshake in flight — a deploy inside its start-up grace period, not an outage   |
| `unavailable`     | configured but not reachable                                                     |
| `disabled`        | not configured in this deployment. A supported state: it never degrades `status` |

`telemetry` reports which sinks this deployment is **wired to**, read off the environment and never
probed. It is deliberately outside the `status` fold: losing a telemetry sink costs visibility, not
capability — an unreachable Loki does not make a checkout fail.

`analytics` carries two facts because neither answers on its own. `provider` is a choice between
three implementations, so a boolean could not tell "PostHog is unconfigured" from "this deployment
uses Umami". `configured` is whether that provider has the credentials it needs: a provider selected
without them warns once at boot and then discards every event for the life of the process, which is
the most common analytics failure there is. `none` is always configured — collecting nothing is its
configuration. Note that `umami` above is a different fact: the public origin a browser loads the
tracking script from, which says nothing about the website id the API needs.

`jobs` is each scheduled job's last observed outcome (`lastSuccessAt`, `lastError`), listed once it has
attempted to run, and `queues` the current dead-letter depth per worker queue. `outbox` counts the
domain events still waiting to be delivered (`pending`, retries included) and the ones parked after
their last attempt (`dead`), read live; it is optional in the contract. Like `telemetry`, none of the
three folds into `status`; `queues` is absent when the broker is disabled or unreachable. See
[ops](ops.md#scheduled-jobs) and [the outbox](../understand/outbox.md#operating-it).

`memory` is in **bytes**, identical to what the SSE stream publishes, so a dashboard showing both
compares numbers instead of converting units.

## GET /observability/metrics/overview

Returns curated operational KPIs, and the totals other modules add as `figures`: a list of `{ key, value? }`.
`key` is `<module>.<name>`, unique in the list. `value` is a whole number, and is absent when it could not
be read this time (the server logs it): absent is not zero. The whole `figures` member is absent when no
module adds one. See [What other modules add to the overview](../modules/observability.md#overview-figures).

```json
{
    "http": {
        "totalRequests": 12500,
        "totalErrors": 23,
        "errorRate": 0.00184,
        "inFlight": 3,
        "latencyMs": { "p50": 12, "p95": 85 }
    },
    "auth": { "loginSuccess": 340, "loginFailure": 12, "signupSuccess": 58 },
    "figures": [
        { "key": "inventory.lowStock", "value": 4 },
        { "key": "inventory.unitsReserved" },
        { "key": "users.total", "value": 1520 }
    ],
    "database": { "queriesTotal": 9000, "errorsTotal": 1 },
    "process": {
        "uptimeSeconds": 3600,
        "memory": {
            "rss": 125829120,
            "heapUsed": 47185920,
            "heapTotal": 83886080,
            "external": 2097152
        }
    },
    "timestamp": "2026-05-29T09:00:00.000Z"
}
```

## GET /observability/audit

Returns a page of the platform's INCIDENT events (security refusals, failed sign-ins, worker failures), newest first, addresses pseudonymised. What customers did is the admin's `GET /audit`. Supports query filters:

| Param              | Type                   | Description                                                                                         |
| ------------------ | ---------------------- | --------------------------------------------------------------------------------------------------- |
| `actor`            | string                 | Filter by actor user ID                                                                             |
| `action`           | string                 | Filter by action (e.g. `order.created`)                                                             |
| `outcome`          | `success` \| `failure` | Filter by outcome                                                                                   |
| `since`            | ISO-8601               | Return events strictly after this timestamp                                                         |
| `until`            | ISO-8601               | Return events up to and including this timestamp                                                    |
| `page`, `pageSize` | integer                | Standard pagination; the response carries `meta` with `totalItems` counting every matching incident |

## Related pages

- [Endpoints Overview](./endpoints.md)
- [Grafana](../operate/grafana.md)
- [Prometheus](../operate/prometheus.md)
- [Loki](../operate/loki.md)
- [Winston & Audit Logs](../operate/winston.md)
