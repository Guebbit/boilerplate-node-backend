---
type: concept
audience: [operator]
---

# Prometheus

Prometheus is the **metrics backend** of this boilerplate.
On every tier it scrapes the host (node_exporter's disk, itself and Alertmanager) every 15 s, stores numeric time-series, evaluates alert rules, and sends firing alerts to Alertmanager. A tier that has the observability module also scrapes the app's and the queue worker's `/observability/metrics` endpoints, behind the `metrics_token` secret, and evaluates the app's rules.

## What it is

Where the tier runs Grafana, Grafana reads Prometheus for all metric charts and dashboards.

## Where to find it

- Prometheus UI: `http://localhost:9090`
- Alertmanager UI: `http://localhost:9093`

## System ping

| Route   | Purpose                                                                                         | Success                 |
| ------- | ----------------------------------------------------------------------------------------------- | ----------------------- |
| `GET /` | **Ping** — public, always 200 while the process is up (the frontend's API-down banner calls it) | `200`, `API is running` |

Liveness and readiness are separate: `/livez` and `/readyz`, see [Health Checks](./health-checks.md).

## Alert rules

The host rules live in `docker/observability/prometheus.infra-rules.yaml` and their `promtool` cases in `prometheus.infra-rules.test.yaml`. They read Prometheus's and Alertmanager's own metrics and the host's, never the app's, so they load on every tier, with or without the app rules. Both compose files mount the file.

A tier that has the observability module adds the app rules, `prometheus.alert-rules.yaml`, a generated file: `npm run regenerate` joins `prometheus.alert-rules.root.yaml` with each module's own `alerts.yaml`, so a removed module takes its alerts with it. Its cases (`prometheus.alert-rules.test.yaml`) are joined the same way from `prometheus.alert-rules.test.root.yaml` and each module's `alerts.test.yaml`. Edit a root or a module file, never the output. The app rules are listed on the page of the module that owns them. <!-- doc-paths:ignore -->

**Certificate expiry is not an alert rule here.** The only certificate-expiry check is Gatus's `[CERTIFICATE_EXPIRATION]` condition on the second machine (see [Gatus](./gatus.md)). Without Gatus, nothing warns: Let's Encrypt stopped sending expiry emails on 2025-06-04.

| Alert                              | What it means                                                                                                                       |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `Watchdog`                         | always firing; the heartbeat pushed to `ALERT_HEARTBEAT_URL` (silence there = the pipeline is dead)                                 |
| `AlertmanagerNotificationsFailing` | Alertmanager failed to send a notification in 15 min (a failing email goes to the webhook, any other failing channel goes to email) |
| `PrometheusRuleEvaluationFailures` | a rule errored while running in the last 15 min                                                                                     |
| `DiskAlmostFull`                   | a real mount under 10 % free, or predicted full within 24 h by the last 6 h (needs the `monitoring` profile's node_exporter)        |
| `BackendErrorLogs`                 | a Loki rule, not a Prometheus one (needs the `logs` profile): over 5 backend error lines in 15 min, per service, as a warning       |

The expression, the `for` and the severity of each are in the rules file; the conditions above are the meaning, not a copy of the thresholds. `BackendErrorLogs` lives in `docker/observability/loki.app.rules.yaml` and reaches Alertmanager from Loki's ruler, so it is routed by its severity like the rest: [Loki](./loki.md#alert-rule).

### Considered and not used {#alerts-not-used}

The rules page on symptoms, not causes. Each of these was weighed and left out:

| Left out                             | Why                                                                                                                                      |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| MongoDB / Redis / RabbitMQ exporters | they measure causes; where the app is scraped, its own `dependency_up` gauge already sees up/down                                        |
| cAdvisor                             | heavy and privileged; `ApiRestarting` and `DependencyUnavailable` catch the same by symptom                                              |
| blackbox_exporter                    | a probe on the same host cannot see the host die (Gatus on a second machine does); certificate expiry is watched only by Gatus, off-host |
| A Loki rule per log message          | one rule counts backend error lines ([Loki](./loki.md#alert-rule)); a rule per message would only restate a counter                      |
| CPU / memory / event-loop lag alerts | causes; the latency and in-flight rules are the symptoms                                                                                 |

The image is Prometheus `v3.13.5` (the 3.13 LTS line). What the move from 2.x changed for us: [Upgrading the image](#upgrade).

## Alertmanager

The routing lives in `docker/observability/alertmanager.config.template.yaml`, rendered from the `ALERT_*` knobs by
`docker/observability/alertmanager-render.sh` when the container starts. The routing table and the knobs are written up with the rest of
the alerting set-up (see [Alert routing](#alert-routing)).

## Alert routing

Prometheus evaluates the rules; Alertmanager decides who is told. The routing is one template
(`alertmanager.config.template.yaml`), rendered when the container starts from the client's `.env`: Alertmanager
reads no environment variables, and its email `to` / `from` / `smarthost` have no `_file` form.
Same routing for every client and for dev; only the values differ.

| Alert                              | Goes to                           | Why                                                                                                                           |
| ---------------------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `Watchdog`                         | the heartbeat URL only            | silence on the other end = the pipeline is dead                                                                               |
| `AlertmanagerNotificationsFailing` | the OTHER channel                 | a failing email goes to the webhook, a failing webhook (or the heartbeat) goes to email: never to the receiver that is broken |
| `severity: critical`               | every channel that is on, at once | email, the webhook, and the [phone push](#phone-push) (ntfy, Telegram, Pushover): what cannot wait                            |
| everything else                    | email                             | through the app's own SMTP account (`NODE_SMTP_*`)                                                                            |

| Knob                                                 | Meaning                                                                                        |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `ALERT_EMAIL_TO`, `ALERT_EMAIL_FROM`                 | who receives the email, and from what address (`from` falls back to `NODE_SMTP_USER`)          |
| `ALERT_WEBHOOK_URL`                                  | Alertmanager's generic webhook, for a bridge you run; critical alerts and failed notifications |
| `ALERT_NTFY_URL`, `ALERT_NTFY_TOKEN`                 | [ntfy](#phone-push-ntfy): the topic URL (the credential), and an optional bearer token         |
| `ALERT_TELEGRAM_BOT_TOKEN`, `ALERT_TELEGRAM_CHAT_ID` | [Telegram](#phone-push-telegram): the bot, and the chat it writes to                           |
| `ALERT_PUSHOVER_USER_KEY`, `ALERT_PUSHOVER_TOKEN`    | [Pushover](#phone-push-pushover): the account's user key, and the application's token          |
| `ALERT_HEARTBEAT_URL`, `_TOKEN`                      | the off-host service that raises the alarm when the `Watchdog` pings stop                      |

- **The webhook is Alertmanager's generic one.** It posts a fixed JSON body (`{"version":"4","alerts":[...]}`) that
  Alertmanager cannot reshape. Slack, Discord and Matrix reject that body or need a bridge in front of it, and a bridge is
  yours to run. Telegram, Pushover and ntfy do not need one: they have their own groups below.
- **Empty knob, route off.** Its alerts go to `null` and nothing warns about it at boot. A group that needs two
  knobs (Telegram, Pushover) is on only when both are set. Email needs
  `ALERT_EMAIL_TO`, a sender and `NODE_SMTP_HOST`; with `NODE_SMTP_PASS` empty (in production, an empty `smtp_password` file) no SMTP login is sent.
- **Secrets stay out of the config.** The webhook and heartbeat URLs, every token and key and the SMTP password are
  written to `0600` files at start and read through Alertmanager's `url_file` / `*_file` forms, so they do not
  show in `/api/v2/status`.
- **In production the secrets are files.** The webhook URL, the heartbeat token, the push credentials and the SMTP
  password reach the container as `alert_webhook_url`, `alert_heartbeat_token`, `alert_ntfy_url`, `alert_ntfy_token`,
  `alert_telegram_bot_token`, `alert_pushover_user_key`, `alert_pushover_token` and `smtp_password`
  ([secret files](first-deploy.md#secrets)), through `ALERT_WEBHOOK_URL_FILE` and its siblings; an empty
  file is unset. Dev keeps the plain `ALERT_*` variables. The Telegram chat id is a number, not a secret, and stays in `.env`.
- **Values are escaped** (`/`, `&`, `\` and `'`) before they reach the template, so an address or a password can
  contain them.
- **Local stack.** Email defaults to mailpit (`integrations` profile, `http://localhost:8025`) and ntfy to a local
  `ntfy` service (`observability` profile, `http://localhost:3073`); neither needs a `.env` change.

### Phone push {#phone-push}

A `critical` alert reaches the operator's phone through whichever of three channels have their knobs set. They can
all be on at once, and they share one `critical` receiver, so adding a channel never changes the routes. Warnings
stay on email; the heartbeat and the "notifications failing" routes are untouched.

| Channel  | How                                                  | What the phone does                                       | Cost             |
| -------- | ---------------------------------------------------- | --------------------------------------------------------- | ---------------- |
| ntfy     | the webhook, ntfy's own `alertmanager` template      | Android: an urgent push overrides Do Not Disturb          | free, self-host  |
| Telegram | Alertmanager's native `telegram_configs`             | a normal chat notification                                | free             |
| Pushover | Alertmanager's native `pushover_configs`, priority 2 | repeats every 5 minutes until acknowledged, for up to 1 h | about 5 USD once |

The resolution is not pushed urgently: Pushover gets it as an ordinary message, and the ntfy push is sent for the
firing alert only (its priority is part of the URL, so a resolution would buzz too). Telegram carries both.

#### ntfy {#phone-push-ntfy}

Alertmanager has no native ntfy receiver, so the push is its generic webhook pointed at ntfy, and ntfy's built-in
`alertmanager` template (ntfy 2.14 or later) turns the JSON into a readable title and message. No bridge, no code of ours.
Set the **topic URL**; the render appends `?template=alertmanager&priority=urgent` itself:

```
ALERT_NTFY_URL=https://ntfy.example.com/some-long-random-topic
```

The topic name is the credential on a server with no access control, so pick a long random one and treat the URL as a
secret (in production it is the `alert_ntfy_url` file). On a server that does have access control, give Alertmanager a
token (`tk_…`, `ntfy token add`) in `ALERT_NTFY_TOKEN` and it sends it as a bearer header. Template reference:
<https://docs.ntfy.sh/publish/#message-templating>.

**Your own ntfy server.** A deployer who already runs one just points the URL at it. Otherwise this is enough beside the
stack (it is a recipe, not a service of ours, so the boilerplate picks no host or provider):

```yaml
ntfy:
    image: docker.io/binwiederhier/ntfy:v2.38.1
    command: ['serve']
    environment:
        NTFY_BASE_URL: 'https://ntfy.example.com'
        NTFY_CACHE_FILE: '/var/cache/ntfy/cache.db'
        # Behind a reverse proxy: take the visitor's address from its header, or every client is the proxy.
        NTFY_BEHIND_PROXY: 'true'
        # iOS only: Apple lets nobody but ntfy.sh's own server push to a phone. This forwards just a poll
        # request (the topic hash, not the message) to it, so the phone wakes up and fetches from yours.
        NTFY_UPSTREAM_BASE_URL: 'https://ntfy.sh'
        # Deny by default, then grant the alerts topic to one user: `ntfy user add`, `ntfy access`, `ntfy token add`.
        NTFY_AUTH_FILE: '/var/lib/ntfy/auth.db'
        NTFY_AUTH_DEFAULT_ACCESS: 'deny-all'
    volumes:
        - ntfy-cache:/var/cache/ntfy
        - ntfy-auth:/var/lib/ntfy
```

Put TLS in front of it (the same reverse proxy as the API). Install the ntfy app on the phone, point it at the server
and subscribe to the topic. On Android, allow the app to override Do Not Disturb for urgent messages.

#### Telegram {#phone-push-telegram}

1. Create a bot with `@BotFather` (`/newbot`) and keep its token: `ALERT_TELEGRAM_BOT_TOKEN`
   (production: the `alert_telegram_bot_token` file).
2. Send the bot any message from the chat that should receive the alerts, then read the chat id from
   `https://api.telegram.org/bot<token>/getUpdates` (`message.chat.id`): `ALERT_TELEGRAM_CHAT_ID`. A group's id is negative.

The message is Alertmanager's default text. A bot token is a credential: if it leaks, revoke it in `@BotFather`
(`/revoke`) and set the new one.

#### Pushover {#phone-push-pushover}

Register an application in the Pushover account for the **application token** (`ALERT_PUSHOVER_TOKEN`) and copy the
**user key** from the account page (`ALERT_PUSHOVER_USER_KEY`); production uses the `alert_pushover_token` and
`alert_pushover_user_key` files. While an alert is firing the message is priority 2 (emergency): it repeats every
5 minutes until someone acknowledges it in the app, and stops after an hour. Its resolution is an ordinary message.

### The push drill {#phone-push-drill}

Proves a critical alert reaches a phone-side receiver. On the local stack ntfy needs no phone: subscribe with `curl`.

1. `npm run compose -- --profile observability up -d alertmanager ntfy`
2. Fire a critical alert by hand:
   `npm run compose -- exec alertmanager amtool --alertmanager.url=http://localhost:9093 alert add PushDrill severity=critical`
3. After the 30 s grouping wait, read the topic:
   `curl -s 'http://localhost:3073/boilerplate-alerts/json?poll=1'`: a JSON line whose `title` names `PushDrill`.
4. With Telegram set in `.env`, the same alert also arrives in the chat; with Pushover, on the phone.

On a staging stack, use your own topic and repeat the drill from the phone: an alert nobody has seen buzz is not known to work.

### The local drill

Proves the whole chain on your machine: an alert fires, Alertmanager routes it, a mail arrives. (The phone push has [its own drill](#phone-push-drill).)
Mailpit lives in the `integrations` profile, so start it with the `observability` one.

1. `npm run compose -- --profile observability --profile integrations up -d`
2. Fire a warning by hand:
   `npm run compose -- exec alertmanager amtool --alertmanager.url=http://localhost:9093 alert add LocalDrill severity=warning`
3. After the 30 s grouping wait, `[FIRING:1] LocalDrill` is in the mailpit inbox (`http://localhost:8025`).

On a tier that scrapes the app, the drill that goes through a real rule is `npm run compose -- stop app`: within about
2 minutes `[FIRING:1] ApiDown` arrives (1 minute for the rule's `for`, 30 seconds of grouping), and `start app` sends the resolution mail.

The heartbeat drill is the same idea one level up: stop `alertmanager` instead, and within about 3 minutes Gatus
mails that the heartbeat is missing. See [Gatus](./gatus.md#the-local-drill).
Repeat the first drill on a staging stack before go-live.

## Upgrading the image {#upgrade}

The pin lives once, in `compose.yaml`; the CI promtool step in `ci.yml` reads it from there.

- **Rollback floor: `v2.55.1`.** The TSDB format of v3 is read by v2.55 and no earlier 2.x, so go back to that tag, never lower.
- **Back up the TSDB volume before the first start of a new major.** Find its real name, which carries the compose project prefix: `podman volume ls --filter name=prometheus` (the `prometheus_volume` volume in development, `prometheus-data` in production). With the container stopped, `podman volume export <name found> -o prometheus-tsdb.tar`.
- **Check the files with the new image before `up`:** `promtool check config`, `check rules` and `test rules` on every file in `docker/observability/`.
- **What v3 changed that touched us:** nothing in our files. We use no feature flags, `holt_winters`, `scrape_classic_histograms` or `remote_write`, and Alertmanager is reached over its v2 API, the only one v3 speaks. v3 makes range selectors left-open (a sample exactly on the left edge no longer counts) and normalises `le`; the rule tests cover both.

## Works with

- **Grafana**, where the tier runs one — Grafana is the primary consumer of Prometheus data there: every metric chart and KPI panel reads from Prometheus.
- **Alertmanager** — Prometheus evaluates the rules in `docker/observability/prometheus.infra-rules.yaml` (and the app's, where the tier has them) and pushes firing alerts to Alertmanager, which groups and routes them to notification receivers. The receivers are chosen by the `ALERT_*` knobs; locally the email route defaults to mailpit, and a knob set to empty switches its route off (to `null`, no notification).

## External references

- [PromQL basics](https://prometheus.io/docs/prometheus/latest/querying/basics/) — needed to write queries in the Prometheus UI or in Grafana's Explore view

## Read next

- [Monitoring and alerts](./first-deploy-monitoring.md#monitoring-and-alerts)
- [Gatus](./gatus.md)
- [Loki](./loki.md)
- [OpenTelemetry](./opentelemetry.md)
