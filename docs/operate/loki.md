---
type: concept
audience: [operator]
---

# Loki

[Grafana Loki](https://grafana.com/oss/loki/) is the **log store** of this boilerplate.
It receives container logs shipped by **Alloy** and makes them searchable, in Grafana where the stack runs one.

It runs in the `logs` compose profile in production, which needs `monitoring` (Loki's ruler posts to
Alertmanager), and in the `observability` profile locally:
[Monitoring and alerts](./first-deploy-monitoring.md#monitoring-and-alerts).

## How it is wired

**Docker**

```mermaid
flowchart LR
    C["All containers"] -->|stdout| J["Docker JSON log files"] --> A["Alloy"] --> L["Loki"] --> G["Grafana, where run"]
```

- Alloy reads `/var/lib/docker/containers/*/*-json.log` on the host.
- It parses Docker's JSON envelope, then turns three fields of Winston's JSON into Loki labels: `level`,
  `log_type` (`audit` on an audit line) and `service`, read from `service.name`, the OpenTelemetry name the
  logger writes. Every other field, `trace_id` included, stays in the line. See
  [Winston](./winston.md#field-names-in-the-log-line).

**Podman (rootless, k8s-file log driver)**

```mermaid
flowchart LR
    C["All containers"] -->|stdout| J["Podman k8s-file log files<br/>(CRI format)"] --> A["Alloy (CRI stage)"] --> L["Loki"] --> G["Grafana, where run"]
```

- Alloy reads `$HOME/.local/share/containers/storage/overlay-containers/*/userdata/*.log` on the host.
- Podman's default driver is `journald`, which writes no log file — set `CONTAINER_LOG_DRIVER=k8s-file` or Alloy tails nothing.
- `k8s-file` uses CRI format; `alloy.logs.config.alloy` reads both framings at once, so nothing selects a parser.
- `CONTAINER_LOGS_PATH` in `.env` points Alloy at that path.
- Run `npm run compose:rebuild` (or `compose:restart`) to use the Podman-ready stack.

## Querying logs

In Grafana (**Explore → Loki**), on a tier whose dev stack runs it, or in your own pointed at Loki:

```text
# All API logs
{service="api"}

# Errors only
{service="api", level="error"}

# Logs for a specific trace
{service="api"} | json | trace_id="abc123..."
```

::: warning Those labels depend on the log line being JSON
`service` and `level` are not attached by Loki — Alloy parses each line as JSON and promotes
the fields out of it. So the queries above work only while the app is emitting JSON, which is why
`resolveConsoleFormat` also checks `process.stdout.isTTY`, not `NODE_ENV` alone: a container has no
TTY and gets JSON, a developer's terminal gets the colourised layout. Key that choice off
`NODE_ENV` only and the compose stack (`NODE_ENV=development`) ships colourised prose — the
lines still arrive in Loki, but carry no labels and match none of these selectors, with no error
anywhere to say so.
:::

## Trace ↔ log correlation {#trace-log-correlation}

Because Winston logs include a `trace_id` field, you can:

On a tier whose dev stack runs Grafana and Tempo:

1. Find an error trace in Grafana → Tempo.
2. Click the **Loki** link in the trace panel to jump to the exact log lines.
3. Or vice-versa: find a `trace_id` in a log line and paste it into Tempo.

## Alert rule {#alert-rule}

Loki's ruler evaluates `docker/observability/loki.app.rules.yaml` and posts what fires to Alertmanager,
which routes it by severity like any other warning ([alert routing](./prometheus.md#alert-routing)).

- **`BackendErrorLogs`**: more than 5 error lines in 15 minutes from one `service`, as a warning. The API,
  the workers and the cron container each write their own `service`, so one rule covers all of them.
- **Why 5.** A failing request writes two error lines, so 6 lines is about three failures in a quarter of an hour:
  a stray bug stays quiet, a repeating one does not. The comment in the file says where to tune it.
- **Where an error is.** A line that logged an error carries `code.filepath`, `code.lineno` and `code.function`
  when one of the error's frames is the app's own ([an error line](./winston.md#what-an-error-log-looks-like)).
  The request log's own 5xx line carries no error, so it does not.
- It reads logs only, so it needs the `logs` profile (the `observability` profile locally) and nothing from the app.
- It does not watch Loki's own disk. `loki-data` has no size cap and the audit lines pile up for 180 days: in
  production the host-disk alert (`DiskAlmostFull`, [Prometheus](./prometheus.md)) is what warns you.
- `docker/observability/loki-rules-test.sh` starts a throwaway Loki from the pinned image and checks that the
  ruler loads and evaluates the file; CI runs it in the `alert-rules` job.

## Local config

Config file: `docker/observability/loki.config.yaml`

- Single-process mode, filesystem storage.
- Log retention: 7 days (`retention_period`), and 180 days for the audit lines (`retention_stream`, the
  `log_type="audit"` label). They are the security trail, and 180 days is the floor of the 6 to 12 months
  [CNIL](https://www.cnil.fr/fr/la-cnil-publie-une-recommandation-relative-aux-mesures-de-journalisation)
  recommends for security logs. The development and the production stack mount the same file.
- Loki reads the file when it starts: recreate the `loki` container after a change.
- Loki refuses a query over more than 30 days (`max_query_length`, 721h by default), so a search through
  180 days of audit lines runs in steps of 30 days or less.

## Works with

- **[Winston](./winston.md)** — Winston writes structured JSON to stdout; Alloy tails those container log files and ships them here. Without Winston's `trace_id` field there would be no link between log lines and traces.
- **Tempo and Grafana**, where the tier has them — log lines carry `trace_id`; Grafana uses it to jump from a Loki log entry to the Tempo trace for that request, and back. → [Trace ↔ log correlation](#trace-log-correlation)

## External references

- [LogQL query language](https://grafana.com/docs/loki/latest/query/) — needed to write log queries beyond the examples above

## Read next

- [Monitoring and alerts](./first-deploy-monitoring.md#monitoring-and-alerts)
- [Winston & Audit Logs](./winston.md)
- [OpenTelemetry](./opentelemetry.md)
