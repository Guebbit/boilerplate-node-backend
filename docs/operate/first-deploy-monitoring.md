---
type: task
audience: [operator]
---

# Monitoring and alerts on a first deploy

Turn on the monitoring set and prove one alert reaches you.

## Before you start

- The stack is up and healthy: [Check it worked](./first-deploy.md#check-it-worked).
- A way to receive alerts: mail, a phone push (ntfy, Telegram or Pushover) or a webhook.

## Steps

### 1 · Monitoring and alerts {#monitoring-and-alerts}

Two profiles, both **off by default**:

- **`monitoring`**: Prometheus (evaluates the alert rules), Alertmanager (routes what fires) and
  node_exporter (the host's disk, for `DiskAlmostFull`). Turn it on with `COMPOSE_PROFILES=bundled,monitoring`.
- **`logs`**: Loki (stores container logs) and Alloy (ships them). It needs `monitoring`, because Loki's
  ruler posts to Alertmanager: `COMPOSE_PROFILES=bundled,monitoring,logs`. Compose refuses `logs` alone.
  Without this profile the only log store is the containers' own files. They are capped by size (five files of
  10 MB per container with the default driver), so how many days they hold depends on the traffic.

There is no Grafana: it costs about a gigabyte of memory and the alerts do not need a screen.

```mermaid
flowchart LR
    host["node_exporter<br/>(the host's disk)"] --> prom["prometheus"]
    prom -- "the host rules" --> am["alertmanager"]
    am -- "your receiver" --> you(["mail / chat / pager"])
    logs[("container log files")] --> alloy["alloy"]
    alloy --> loki["loki"]
    loki -- "ruler" --> am
    alloy -. "audit lines only,<br/>if you configure it" .-> offhost[("off-host store")]
```

On a tier that has the observability module, Prometheus also scrapes `app` and both workers, behind the
`metrics_token` secret, and evaluates the app's rules.

- **No host ports.** Prometheus and Alertmanager have web UIs with no login, so none of these
  services publishes a port; they reach each other and `app` over the compose network. Reach a UI with
  `docker compose exec` or an SSH tunnel, not a published port.
- **The rules** are the files the local stack loads: `docker/observability/prometheus.infra-rules.yaml`
  for the host, and on a tier with the observability module `docker/observability/prometheus.alert-rules.yaml`, <!-- doc-paths:ignore -->
  whose `security` group carries a "tune to your traffic" comment on every threshold. With the `logs` profile,
  Loki's ruler also loads `docker/observability/loki.app.rules.yaml`: a warning when the backend logs more than a few error lines in
  15 minutes ([Loki](loki.md#alert-rule)).
- **You need an alert receiver.** Alerts that fire into nothing are a dashboard nobody opens.
  With no `ALERT_*` knob set, Alertmanager sends every alert to `null`, which notifies no one.
  Set `ALERT_EMAIL_TO` / `ALERT_EMAIL_FROM` (sent through the app's own `NODE_SMTP_*`),
  `ALERT_HEARTBEAT_URL`, and for a buzz on the phone the [push channels](prometheus.md#phone-push)
  (`ALERT_NTFY_URL`, `ALERT_TELEGRAM_BOT_TOKEN` + `ALERT_TELEGRAM_CHAT_ID`, `ALERT_PUSHOVER_USER_KEY` +
  `ALERT_PUSHOVER_TOKEN`) in the client's `.env`; in production the webhook URL, the heartbeat token and the
  push credentials are not variables but the `alert_*` secret files. [Alert routing](prometheus.md#alert-routing)
  has the table.
- **Prove it once, on staging.** Stop `alertmanager`: Gatus reports the missing heartbeat
  ([the drill](gatus.md#the-local-drill)). On a tier that scrapes the app, also `docker compose ... stop app`:
  within about two minutes `[FIRING] ApiDown` reaches your `ALERT_*` receiver, and `start app` sends the
  resolution. An alert nobody has ever seen fire is not known to work.
- **Logs.** Alloy tails the engine's container log files (Docker: `/var/lib/docker/containers`; set
  `CONTAINER_LOGS_PATH` for Podman, together with `CONTAINER_LOG_DRIVER=k8s-file`, because Podman's
  default driver writes no file). It reads the Docker and the Podman format at once. It sits inside
  the client's trust domain: [what it can read](#what-the-log-shipper-can-read).
- **The audit stream, off the host.** An audit trail the application can write is one an attacker
  who owns the application can rewrite, so the strongest copy lives on a system the application
  cannot reach. The pipeline can forward the lines tagged `log_type=audit` to a target you choose:
  copy `docker/observability/alloy.audit-forward.example.alloy`, fill in the target, and point
  `ALLOY_AUDIT_FORWARD_CONFIG` at the copy. Where it goes is yours to pick; the options worth
  weighing are object storage with object lock (WORM retention), a separate log host, or a managed
  log service with its own access control. This boilerplate picks none: **with no target there is
  no off-host copy**, and the audit entries live only in the host's logs and the application's
  database. Why not a protected database instead: its role needs `createIndex`, so a compromised
  app could plant a TTL index with `expireAfterSeconds: 0` and wipe the trail.

Traces are not in the profiles: set `OTEL_EXPORTER_OTLP_ENDPOINT` to a collector you already run (an
empty value is a valid choice and means no traces leave the process). To run Tempo and Grafana here
anyway, copy their definitions from `compose.override.yaml` into your own override file rather than
layering the development file onto production (`-f compose.yaml -f compose.production.yaml -f compose.override.yaml` drags the
dev bind-mounts back in).

### What the log shipper can read {#what-the-log-shipper-can-read}

Alloy is the one container in the `logs` profile that reaches past its own files.

- **What it mounts:** the engine's whole container directory, read-only (`CONTAINER_LOGS_PATH`),
  and it runs as root, because the engine's log files are root-owned. Every capability is dropped and
  the root filesystem is read-only: its state sits in the `alloy-data` volume, which it writes through
  the image's own group (`group_add: ['473']`), not through root's power to override permissions.
- **What it can read:** every container's log on the host, and each container's config file
  (Docker keeps it as config.v2.json, Podman as userdata/config.json). That file holds the container's
  environment, which here means `_FILE` paths and, as secret values, only `MEDIA_SECRET_KEY` (in `media` and every
  service that reads the client's `.env`), `NODE_ADMIN_KEY` on a tier that has it (the same services) and
  `OTEL_EXPORTER_OTLP_HEADERS` if you set it ([OpenTelemetry](opentelemetry.md#configuration)). The other secrets are
  [files in `clients/<name>/secrets/`](first-deploy.md#secrets), bind-mounted, and never under that
  directory. `docker/deploy-drill.sh` inspects `app`, `worker`, `worker-heavy`, `cron` and `setup` for a plain value.
- **So:** it sits inside the client's trust domain, like the host's root. **One client per machine** is
  the supported shape ([tenancy](../understand/tenancy.md), the README's Silo line).
- **Two stacks on one host** ([Two Client Stacks](two-client-stacks.md)): with `logs` on, each
  Alloy reads the other stack's logs, audit lines and personal data included, and forwards them if
  `ALLOY_AUDIT_FORWARD_CONFIG` is set. Run that set-up without the profile, or accept the shared trust.

### Browser telemetry (optional) {#browser-telemetry}

On a tier that ships the `faro` profile, the frontend can report its errors, console lines and web vitals
(LCP, INP, CLS) to your Loki, through Grafana Faro. It is **off by default**: nothing listens until you do
the steps. Logs only: no traces,
so no OTel Collector or Tempo is needed.

```mermaid
flowchart LR
    browser["visitor's browser<br/>(Faro SDK)"] -- "POST /collect" --> proxy["your proxy<br/>faro.nginx.conf"]
    proxy -- "127.0.0.1:ALLOY_FARO_PORT" --> faro["alloy-faro<br/>(redacts URLs)"]
    faro --> loki["loki"]
    loki -- "p75 LCP / INP / CLS rules" --> am["alertmanager"]
```

1. **Allow the site's origin.** In the client's `.env`: `ALLOY_FARO_ALLOWED_ORIGINS=https://shop.example`
   (comma-separated, no spaces). Empty allows none, and every browser post is refused. `ALLOY_FARO_PORT` is
   the loopback port, `12347` by default.
2. **Start it next to `logs`:** `COMPOSE_PROFILES=bundled,monitoring,logs,faro`. It writes to that Loki, so
   without `logs` it has nowhere to send, and `logs` needs `monitoring`.
3. **Put the proxy in front.** Copy `docker/proxy/faro.nginx.conf` into your nginx `conf.d`, set its <!-- doc-paths:ignore -->
   `server_name` (a host of its own, such as `telemetry.example.com`) and TLS lines, and set `proxy_pass` to
   your `ALLOY_FARO_PORT`. It limits each address to 5 posts a second and refuses a body over 256 KB.
   Alloy itself has no login: the allowed origin stops a browser from another site, not a script, so
   keep the proxy's limit.
4. **Point the frontend at it.** Set `VITE_FARO_URL=https://telemetry.example.com/collect` on the
   frontend's container ([the frontend's environment page](https://github.com/Guebbit/boilerplate-vue-frontend/blob/main/docs/operate/environment.md)).
   It reaches the app as the runtime `FARO_URL`, so no rebuild.
5. **Check it.** Open the site, then in Loki: `{service="frontend"}`. A line per error, log and web
   vital shows up. A URL in it ends in `?[redacted]` or `#[redacted]`.

- **What is kept out.** Before a line is stored, `alloy.faro.production.alloy` replaces a URL's query string
  and fragment (the account links carry their one-time token in `#token=` or `?t=`) and a long segment after a
  token route such as `/password-reset/`. Stack traces and messages are scrubbed the same way. A message
  the application writes with a secret in plain words is not caught: write none.
- **The rules.** `docker/observability/loki.faro.rules.yaml` alerts when the p75 of LCP, INP or CLS stays <!-- doc-paths:ignore -->
  past Google's "poor" line for 15 minutes, with at least 20 samples in the window. Tune the thresholds to
  your site. It reaches you through the Alertmanager receiver above.
- **Personal data.** Page URLs and browser details are personal data under GDPR. The visitor's
  consent and the retention are yours: [data protection](../understand/data-protection.md).

See [Docker & Podman](../build/docker-and-podman.md) for what each of those containers does.

## Read next

- [Getting Started — Production](./first-deploy.md)
