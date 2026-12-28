---
type: reference
audience: [anyone]
---

# Ops & Assets

Everything that is not application code: the images the app runs in, the observability stack that
watches it, the CI that gates it, the templates it renders and the files it serves.

---

## The compose stack

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 35, 'rankSpacing': 45}}}%%
flowchart LR
    API["api"] --> Mongo[("mongo")]
    API --> Redis[("redis")]
    API --> Rabbit[("rabbitmq")]
    API -->|traces| Otel["otel-collector"]
    API -->|metrics| Prom["prometheus"]
    Alloy["alloy"] -->|logs| Loki["loki"]
    Otel --> Tempo["tempo"]
    Prom --> Alert["alertmanager"]
    Loki --> Graf["grafana"]
    Tempo --> Graf
    Prom --> Graf

    classDef app fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef data fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef obs fill:#ede9fe,stroke:#7c3aed,color:#111827;
    class API app;
    class Mongo,Redis,Rabbit data;
    class Otel,Prom,Alloy,Loki,Tempo,Alert,Graf obs;
```

| Folder / file               | What lives here                                                                                                                                                                                        | Read next                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `compose*.yaml` (repo root) | The shared base, the development stack (auto-loaded beside it), its production shape (built image, no dev tooling), the backup server's second machine, and the shared proxy for several client stacks | [Docker & Podman](../build/docker-and-podman.md) · [First deploy](../operate/first-deploy.md) |
| `docker/`                   | The Dockerfiles, the container scripts (Mongo init and replica-set bootstrap, `deploy.sh`, `boot-check.sh`, `ensure-deps.sh`), the generated `crontab`, the nginx and Caddy configs                    | [Deploy and rollback](../operate/deploy-and-rollback.md)                                      |
| `docker/backup/`            | The backup container's scripts: entrypoint, one backup run, weekly maintenance                                                                                                                         | [Backups](../operate/backups.md)                                                              |
| `docker/observability/`     | The Prometheus, Alertmanager, Loki, Tempo, Alloy and Grafana configs the stack mounts                                                                                                                  | [Observability](../operate/grafana.md)                                                        |
| `.dockerignore`             | What never enters the build context, `.git` included (the in-container `complete` gate mounts it read-only instead)                                                                                    | [Docker & Podman](../build/docker-and-podman.md)                                              |

## Images

| Folder                  | What lives here                                                                                                                                                                                                                                            | Read next                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `docker/` (Dockerfiles) | `Dockerfile` holds the development image (`dev`), the production image (`runtime`, no toolchain) and the docs image (`docs`, VitePress served by nginx) as stages; `Dockerfile.backup` is the backup image (restic and the Mongo tools, pinned by SHA-256) | [Docker & Podman](../build/docker-and-podman.md) · [Backups](../operate/backups.md) |

## The observability stack

One config per service in the chain. Each is mounted into its container by the compose file.

| Service in the chain    | Its config under `docker/observability/`                                                                     | Read next                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| OpenTelemetry collector | Receivers, processors and exporters for traces                                                               | [OpenTelemetry](../operate/opentelemetry.md)    |
| Tempo                   | Storage and retention for traces                                                                             | [Tempo](../operate/tempo.md)                    |
| Prometheus              | The scrape configuration (dev and production), the alert rules, and the rules about the alerting path itself | [Prometheus](../operate/prometheus.md)          |
| Alertmanager            | Where a firing alert goes: the config template and its render and route-test scripts                         | [Alerting](../operate/prometheus.md)            |
| Loki and Alloy          | Loki's storage and schema; Alloy's browser-facing intake and container-log pipeline                          | [Loki](../operate/loki.md)                      |
| Grafana                 | Provisioned data sources, the dashboard providers and the dashboards themselves                              | [Grafana](../operate/grafana.md)                |
| Gatus                   | The development status page's checks                                                                         | [Gatus](../operate/gatus.md)                    |
| Umami                   | The analytics database initialisation                                                                        | [Product Analytics](../understand/analytics.md) |

`ls docker/observability` is the file list; the compose file mounts each into its container.

## Scheduled jobs

The `cron` service in both compose files — [supercronic](https://github.com/aptible/supercronic) reading `docker/crontab` — is an
external scheduler: the schedule is deployment configuration instead of code, and the shape
survives a move off compose unchanged (a `CronJob` on Kubernetes, a systemd timer on a VM). It runs
the jobs the modules declare — one runner, `scripts/ops/run-job.ts`, via `scripts/run-script.ts`.

**A job is declared once**, as a `JobDeclaration` on the manifest of the module that owns the work
(`AppModule.jobs`), or in `src/app/jobs.ts` when it belongs to none: its name, schedule, one-line
summary, the function that does the work, and an optional lease. Every job boots like the app
(event subscriptions, translations, mail templates, the admin's copy overlay) and settles the
outbox nudges it caused before it returns, inside its lease; only a `connectFirst: false` job
(a filesystem reaper with no Mongo, so no mail) skips the boot. The name, schedule, summary and `staleAfter` are data, in the owner's `module.yaml`
`jobs:` block (`shared/rules/jobs.yaml` for the kernel's), generated into `jobs.generated.ts`
beside `jobs.ts`, which adds the rest. `npm run regenerate` writes the two things derived from it —
`docker/crontab`, its copy `k8s/base/crontab` (the Kubernetes `cron` Deployment's ConfigMap) and the table below — and `npm run check:contracts` fails `complete` when either has
drifted. `npm run job <name>` runs one by hand (inside a running container: `cd /app && node --import tsx scripts/ops/run-job.ts <name>`); with no name it lists them. Deleting a module deletes its jobs on the next regeneration.

The backup schedule is **not** in `docker/crontab`: the `backup` service (the `backup` compose profile)
builds its own crontab at start from `BACKUP_SCHEDULE` and `BACKUP_CHECK_SCHEDULE`, and runs it with
its own supercronic, so the backup secrets stay out of the `cron` container. See [Backups](../operate/backups.md).

<!-- jobs:start -->

| Job                                    | Schedule (UTC) | Leased | What it does                                                                                                                                                                                |
| -------------------------------------- | -------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run job reap:quarantine`          | 02:00 nightly  | No     | Deletes quarantined upload files past their retention window.                                                                                                                               |
| `npm run job reap:orphaned-images`     | 02:03 nightly  | No     | Deletes a stored image or thumbnail no document names, once it is over an hour old.                                                                                                         |
| `npm run job sweep:outbox`             | every minute   | No     | Publishes every due outbox event — the backstop for the writer's own after-commit nudge.                                                                                                    |
| `npm run job reap:inactive-accounts`   | 02:05 nightly  | Yes    | Minimises an account inactive past NODE_INACTIVE_MINIMISE_DAYS; with deletion turned on, warns, then soft-, then hard-deletes one inactive past NODE_INACTIVE_ACCOUNT_DAYS.                 |
| `npm run job reap:previous-emails`     | 02:07 nightly  | Yes    | Forgets the previous email and undo dates of an account whose undo window ended, and a change still waiting then (sessions and one-time tokens delete themselves at their own expiry date). |
| `npm run job reap:account-exports`     | 02:09 nightly  | No     | Deletes built data exports (file and row) past NODE_ACCOUNT_EXPORT_TTL_DAYS; the account can ask again.                                                                                     |
| `npm run job reap:scheduled-deletions` | `13 * * * *`   | Yes    | Erases, cascade included, every account whose owner asked to delete it and whose grace (NODE_ACCOUNT_DELETION_GRACE_DAYS) has run out, then mails the goodbye.                              |
| `npm run job reap:unverified-accounts` | `17 * * * *`   | Yes    | Reminds, then locks, then erases an account whose address nobody confirmed, on the days of NODE_UNVERIFIED_REMINDER_DAYS, NODE_UNVERIFIED_DELETE_DAYS and NODE_UNVERIFIED_ERASE_DAYS.       |
| `npm run job sweep:webhook-retries`    | every minute   | No     | Re-enqueues a webhook delivery whose `nextAttemptAt` has come — the delayed-retry story's other half.                                                                                       |

<!-- jobs:end -->

The nightly jobs are staggered a few minutes apart so they do not all land on the connection pool at
once. `sweep:webhook-retries` and `sweep:outbox`
run on a different schedule entirely, every minute, because the
sweep interval IS the retry granularity for what each covers — see
[webhooks](../modules/webhooks.md#the-delivery-path).
`tests/cross-cutting/scheduled-jobs.test.ts` holds the declarations to their rules (a unique name, a
five-field schedule, a `reap:`/`sweep:` prefix) and `npm run check:contracts` holds the generated files
to the declarations, so a job that exists in one place and not the other cannot reach `main`.

**Mutual exclusion.** `deploy: replicas: 1` on the `cron` service is what actually stops two passes
racing over the same collection — nothing here is meant to scale. `withLease`
(`src/infrastructure/persistence/lease.ts`) is the backstop if it ever is: an atomic Mongo upsert
that only one caller can hold at a time, TTL-bounded so a crashed holder's lease still expires.
The `leases` row itself never expires: **retire a job by deleting its `leases` row** (by hand, once the job is
out of `docker/crontab`).
`reap:inactive-accounts` wraps its work in it, as the reference implementation — it hard-deletes
accounts, so it is where "exactly one runner" earns its keep. Every other job is correct today
under `replicas: 1` alone and is not wrapped — the frequent sweeps included, each with its
own independent reason a concurrent pass costs nothing (`webhookDeliveryRepository.claimPending`'s
atomic claim). Any future scheduled job that would NOT be safe to run twice concurrently should wrap its
work in `withLease` too.

**Observability.** `scripts/run-script.ts` records every crontab job's outcome — `lastSuccessAt` on
success, `lastError` on a throw (a database error as its name, code and our own line, any other message with its
addresses masked as in the log) — onto the same `leases` document `withLease` itself writes when a
job also takes one; `GET /observability/health`'s `jobs` array reports the whole set, so any
crontab job silently failing or silently not running at all is visible on the probe an operator
already looks at. `job_last_success_timestamp_seconds{task="…"}` (`infrastructure/observability/metrics-registry.ts`)
exposes the same value to Prometheus, next to `job_last_run_timestamp_seconds{task="…"}` (when the row was last touched,
success or not).

**How long a job may go without a success** is its own `staleAfter`, in seconds, declared with its
schedule. Every process exports it as `job_stale_after_seconds{task="…"}`, and, on a tier that has the `observability` module, two alerts compare each
job's last success to it (`docker/observability/prometheus.alert-rules.root.yaml`): `ScheduledJobStale`
for a job that may go a day or more, `FrequentSweepStale` for one that may not. Neither names a job.

- **Not declared:** two days, 172800 (`DEFAULT_STALE_AFTER_SECONDS`). A nightly job declares nothing.
- **A job that does not run daily declares one**, and `tests/cross-cutting/scheduled-jobs.test.ts` refuses one that does not. Set it above the job's lease plus two of its intervals, so one killed pass never pages. No test checks the sum: it would need a cron parser.
- **`staleAfter: none`** opts a job out of both alerts; it is exported as `+Inf`. `sweep:webhook-retries` does, because `WebhookRetriesStalled` (15 min) watches it more closely.
- **A job removed from the code** has no series any more, so the alerts fall back to two days and keep firing until its `leases` row is deleted.
- **A rolling update** where Prometheus loads the new rules before the new apps run has no series yet, so the 30-minute alerts wait two days until the apps are up.

`ScheduledJobNeverSucceeded` covers every job that
has a run series but no success series: one that has only ever failed. No Pushgateway needed: the value
lives in Mongo, and the long-running app exports it at scrape time.
See `docs/understand/observability-layer.md`.

## Data retention

Several collections delete their own rows on a timer, via a Mongo TTL index rather than a scheduled
job — that is cleanup with no scheduler involved at all, the cheapest form there is, and it stays
right for state with no retry story (an audit entry or a delivery row never needs a second attempt at expiring). The jobs above are the other half: retention and
periodic work that DOES need to run as a step, with a real success/failure outcome — see Scheduled
jobs above.

Every TTL index, reaper and cap, with its variable, default and lawful basis, is in the single
[retention table](../understand/data-protection.md#processing-register-art-30). It is not repeated here.

Every TTL index shares one caveat, worth stating once: **Mongo will not modify an
existing TTL index's `expireAfterSeconds` in place.** In development and test, where `autoIndex` is
on, raising or lowering any of these variables and RESTARTING fails the boot outright — Mongo
refuses the conflicting options. `npm run db:sync` is what applies it: it replaces the index (drops it and
rebuilds it), which is why `db:bootstrap` syncs before the server starts there. Production runs with
`autoIndex` off for exactly this reason — a restart never asks Mongo to rebuild anything — and
`compose.production.yaml`'s one-shot `setup` service is what runs `db:sync` on deploy instead,
see [Data — TTL windows](./data.md#ttl-windows). `leases` has no TTL on purpose: a job that stopped running entirely must
keep alerting (`ScheduledJobStale`), and an expired row would make that alert resolve on its own. Pushgateway
and Healthchecks.io behave the same way: a silent job stays down until someone deletes it.

Past the TTL indexes, retention is a job, not a timer on a row: the reapers and sweeps are in the
table above, and each script's header says what it matches and why it is safe to repeat. What each
one removes or unsets, and why (the inactive-account step and its two dials), is
[Data Retention](../understand/data-retention.md). The sweeps that heal other state belong to their
module: the webhook retries in [webhooks](../modules/webhooks.md#the-delivery-path).

Log lines are Loki's retention, not Mongo's: `docker/observability/loki.config.yaml` keeps every line
7 days (`retention_period: 168h`) and the audit lines 180 (`retention_stream`), in the development and
the production stack alike. This repo does not read these windows from `.env`: edit the file to change
them.

The lawful basis behind each of these windows, and the subject-request and breach runbooks that
sit on top of them, are in [Data Protection](../understand/data-protection.md).

## CI

| Folder / file        | What lives here                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Read next                                                                                           |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `.github/workflows/` | One workflow per concern: the gate on every push (`ci`), the PR-title lint, the mutation sweep and its diff job, the scheduled fuzz run, the image scan, CodeQL, the merge of small Dependabot updates (`dependabot-automerge`), the weekly `npm audit`, the `licences` and `dependency-review` jobs of `ci` (the licence report; the check on what a pull request adds), and the schedule watchdog (Sunday: red when GitHub switched a scheduled workflow of the account off, or a weekly one has not run in 8 days) | [Testing and docs](../build/testing-and-docs.md) · [Mutation testing](../build/mutation-testing.md) |
| `.github/actions/`   | The composite actions the workflows share: `setup`, `mutation-runner`, `notify-failure` ([the red-run alarm](#the-red-run-alarm))                                                                                                                                                                                                                                                                                                                                                                                     | —                                                                                                   |
| `.github/`           | `dependabot.yml` (update schedule), `CODEOWNERS` (who reviews) and `copilot-instructions.md` (a pointer to `CLAUDE.md`)                                                                                                                                                                                                                                                                                                                                                                                               | —                                                                                                   |

### The red-run alarm

Every scheduled workflow, the `ci` push gate and CodeQL end in a notify job that calls the
`notify-failure` action with the results of the jobs it judges. One streak of red is one issue:

| The run is                                    | The action                                                                                                     |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| red (a job `failure`, `cancelled`, timed out) | comments on the open issue; else reopens one closed under 7 days ago; else opens `<workflow> red since <date>` |
| green (no job red, at least one `success`)    | closes every open issue of the streak, with a comment                                                          |
| cancelled by a person, or all skipped         | nothing (the notify job runs on `!cancelled()`)                                                                |

The issue is found by its label, `ci-red:<workflow file>:<branch>` (for example `ci-red:fuzz:main`), never by its title, so a streak per
workflow and per branch. The body lists the failed jobs, which is how a matrix names its cell.
A manual run of a workflow that tests nothing the schedule tests (the `check-only` mutation run)
stays out of the notify job, so its green cannot close a sweep that never ran.

## Rendered templates

| Pattern                          | What it is                                                                                                                                                                                                                      | Read next                                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `src/modules/*/templates/*.ejs`  | One template per email a module sends, or the PDF a module renders (today, `invoicing`'s), named for the module and the event that sends it — collected via `AppModule.templates`, so deleting the module deletes them with it. | [Email & PDF Rendering](../understand/email-and-rendering.md) · [Modules](./src-modules.md) |
| `shared/templates/layouts/*.ejs` | The shared wrappers those templates include: the email head and the common footer — owned by no module, the same reasoning `shared/contracts` is. Styling lives here so a template holds only its own content.                  | [Email & PDF Rendering](../understand/email-and-rendering.md)                               |

## Served assets

`public/` is served by the static handler, which is also why `.gitignore` excludes uploads from it
— anything a user uploads lands in a tracked directory.

| Pattern            | What it is                                                                                       | Read next |
| ------------------ | ------------------------------------------------------------------------------------------------ | --------- |
| `public/favicon/*` | The favicon set and its manifests — every size and format a browser or mobile launcher asks for. | —         |

## The docs site itself

The site you are reading. Its pages are not listed here one by one — the sidebar already is that
list, and a row per page would be a second copy of it to keep in sync.

| Folder             | What lives here                                                                                                                                             | Read next                                             |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `docs/`            | The home page (`index.md`) and one folder per section: `understand`, `build`, `modules`, `operate` and this `reference`                                     | [Writing these docs](../build/documentation-style.md) |
| `docs/.vitepress/` | The site's configuration and theme: the config holds the nav and every sidebar group (the `/modules/` sidebar is generated), the theme holds the custom CSS | [Writing these docs](../build/documentation-style.md) |
