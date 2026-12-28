---
type: concept
audience: [operator]
---

# Gatus

Gatus is the **off-host heartbeat service**: a small status-page and health-check server (Apache-2.0) that
lives on a **different machine** from the stack it watches.

## What it is

It does two jobs:

- **Heartbeat.** Alertmanager pushes the always-firing `Watchdog` alert to it every minute or so. When the
  pings **stop**, Gatus raises the alarm. That is the only way to notice that the host, Prometheus,
  Alertmanager or the network is dead, because a dead pipeline cannot report itself.
- **Outside checks.** It calls each client's `/livez` and reads the TLS certificate from the outside, which
  nothing on the host can do.

One Gatus watches every client. Its own alert channel must **not** go through the host it watches.

```mermaid
flowchart LR
    subgraph host["client host"]
        P["Prometheus"] -->|"Watchdog, always firing"| A["Alertmanager"]
    end
    subgraph other["second machine"]
        G["Gatus"]
    end
    A -->|"POST /external, every ~1 min"| G
    G -->|"GET /livez + TLS expiry"| host
    G -->|"no heartbeat in 5 min"| N["ntfy / email / Telegram"]
```

## Where it runs

| Where                | How                                                                                 |
| -------------------- | ----------------------------------------------------------------------------------- |
| Local stack          | the `gatus` container in the `observability` profile, mailing mailpit (below)       |
| Production           | **not shipped**: run it on another machine from the example config below            |
| A hosted alternative | any service that accepts an HTTP push and alerts on silence works; set the URL knob |

Dormant until it exists: an empty `ALERT_HEARTBEAT_URL` sends `Watchdog` to `null`, with no boot warning.

## The local drill

The `observability` profile starts Gatus beside Alertmanager (config:
`docker/observability/gatus.dev.config.yaml`). Mailpit lives in the `integrations` profile, so start both.

1. `npm run compose -- --profile observability --profile integrations up -d` (status page: `http://localhost:3071`)
2. `npm run compose -- stop alertmanager`.
3. Within about 3 minutes Gatus mails mailpit (`http://localhost:8025`) that `alertmanager-heartbeat` is missing.
4. `npm run compose -- start alertmanager`: the next ping resolves it, and Gatus mails the resolution.

The app's own drill, on a tier that scrapes the app, is in
[Alert routing](./prometheus.md#the-local-drill).

## Production: the second machine

One config for every client. Replace the values in capitals.

```yaml
# gatus/config.yaml
storage:
    type: sqlite # survives a restart; `memory` forgets every incident
    path: /data/gatus.db

alerting:
    # Any provider Gatus supports: https://github.com/TwiN/gatus#alerting
    ntfy:
        topic: YOUR_TOPIC
        url: https://ntfy.sh
        default-alert:
            failure-threshold: 1
            send-on-resolved: true

external-endpoints:
    # One per client. `ALERT_HEARTBEAT_URL` on that client is
    # https://GATUS_HOST/api/v1/endpoints/clients_acme-heartbeat/external?success=true
    # and the client's `alert_heartbeat_token` secret file holds the token below.
    - name: acme-heartbeat
      group: clients
      token: A_LONG_RANDOM_TOKEN
      heartbeat:
          interval: 5m # the Watchdog pings every ~1 min; 5 missed pings is a dead pipeline
      alerts:
          - type: ntfy

endpoints:
    # From the outside: is the app answering, and is the certificate going to renew in time?
    # This `[CERTIFICATE_EXPIRATION]` condition is the only certificate-expiry check: without Gatus
    # on the second machine nothing warns (Let's Encrypt stopped expiry emails on 2025-06-04).
    - name: acme-livez
      group: clients
      url: https://app.acme.example/livez
      interval: 1m
      conditions:
          - '[STATUS] == 200'
          - '[CERTIFICATE_EXPIRATION] > 336h' # two weeks: ACME clients renew at 30 days left
      alerts:
          - type: ntfy
    # Ready to serve: also red when the app has lost its database.
    - name: acme-readyz
      group: clients
      url: https://app.acme.example/readyz
      interval: 1m
      conditions:
          - '[STATUS] == 200'
      alerts:
          - type: ntfy
    # An image, out of the bucket: the image storage writes no line per visit, so this says when images stop.
    - name: acme-image
      group: clients
      url: https://app.acme.example/images/system/pending.png
      interval: 5m
      conditions:
          - '[STATUS] == 200'
          - '[BODY] == pat(*PNG*)' # the status is 200 even when the file cannot be read
      alerts:
          - type: ntfy
    # The real read path a visitor hits first, with no login.
    - name: acme-config
      group: clients
      url: https://app.acme.example/config
      interval: 5m
      conditions:
          - '[STATUS] == 200'
      alerts:
          - type: ntfy
```

Why `pending.png`: every installation has it (`setup` carries it into the bucket), and it is large enough for Garage to
keep it in its data folder, so a fault there shows. A small thumbnail sits in Garage's database instead. The body is
checked too, because Garage sends the status before it reads the file; Gatus reads a body only when a condition names it.

No login check: that would need a user's password stored on the watcher, for a path
the staging walk already covers.

Run it:

```bash
docker run -d --name gatus --restart unless-stopped \
  -p 8080:8080 \
  -v "$PWD/gatus/config.yaml:/config/config.yaml:ro" \
  -v gatus-data:/data \
  twinproduction/gatus:v5.38.0
```

Put it behind TLS (Caddy or Traefik on that machine) before opening port 8080: the heartbeat token travels
in a header.

## Backup freshness

The `backup` container pings Gatus after every run, so the same service that watches the alert pipeline
also notices a backup that stopped: one more external endpoint per client, beside the heartbeat above.

```yaml
external-endpoints:
    - name: acme-backup
      group: clients
      token: ANOTHER_LONG_RANDOM_TOKEN
      heartbeat:
          interval: 2h # hourly schedule: one missed run raises the alarm
      alerts:
          - type: ntfy
```

The client's `BACKUP_HEARTBEAT_URL` is
`https://GATUS_HOST/api/v1/endpoints/clients_acme-backup/external?success=true` and
the client's `backup_heartbeat_token` secret file holds the token above. A finished run pings green; a failed one pings
`success=false` with the reason, so a failing job, a dead container and a dead host all end in the same
alert. The second machine's weekly upkeep can have its own endpoint the same way, with `interval: 192h` (8 days), its token in
`backup-server/heartbeat_token` ([Backup server](./backup-server.md#the-upkeep)). See [Backups](./backups.md#the-heartbeat).

## Read next

- [Prometheus](./prometheus.md#alert-routing): the routing and the knobs
- [Docker & Podman](../build/docker-and-podman.md)
- [Backups](./backups.md#the-heartbeat)

## External references

- [Gatus: external endpoints](https://github.com/TwiN/gatus#external-endpoints)
- [Gatus: alerting](https://github.com/TwiN/gatus#alerting)
