---
type: concept
audience: [developer]
---

# audit-logs

Owns the audit trail; the read endpoint is its own, the platform operator's view lives in observability.

An auditable action writes one JSON line on `auditLogger` and, for most, a row in Mongo; the line goes to stdout and on to [Loki](../operate/loki.md) like every other log.

::: tip At a glance
**Owns** — the queryable audit trail, kept for `NODE_AUDIT_RETENTION_DAYS` (180 by default), which its TTL index enforces.
**Depends on** — `account`, for the `read:Account` rule its `/account/consultations` route asks. Nothing imports this module for the write side, it installs a sink instead, and its read side keys on a marker on the row (`metadata.tenantRule`), not on anything `access` exports.
**Breaks if you change** — the retention window (`NODE_AUDIT_RETENTION_DAYS`) on the `timestamp` index. It is the only thing deleting old entries.
:::

The sink is allowed to fail, so a Mongo hiccup cannot turn a rejected login into a 500. What the swallow cannot say on its own is counted: `audit_sink_failures_total`, because `GET /observability/audit` answering `{ items: [] }` otherwise looks exactly like "nothing happened". The collection carries a TTL index (`NODE_AUDIT_RETENTION_DAYS`, default 180 days), and the module registers the implementation of the audit port at boot. See [Events and logging](../understand/events-and-logging.md#audit-is-the-one-with-two-destinations).

## Its neighbourhood

<!-- module-graph:audit-logs:start -->

_Solid arrows are imports. Dotted arrows are domain events — the return path an import
graph cannot see._

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 60}}}%%
flowchart LR
    audit_logs["audit-logs<br/><i>this module</i>"]
    observability["observability"]

    observability --> audit_logs

    classDef core fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef supporting fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef generic fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef centre fill:#ede9fe,stroke:#7c3aed,stroke-width:2px,color:#111827;
    class observability generic;
    class audit_logs centre;
```

<!-- module-graph:audit-logs:end -->

Audit rows that name an erased person (`actorUserId`, or `subjectId` on a staff read) are not
erased with the account: `audit-logs` has no erase hook, and they expire with the log window
(`NODE_AUDIT_RETENTION_DAYS`). That is the accountability ground (Art. 5(2), 17(3)(e)): the operator
must be able to show who accessed personal data, also after the person is gone.

The legal points on this page are [engineering notes](../understand/data-protection.md#what-this-page-is-not): a legal expert must
confirm them.

## Who can do what

Every rule this module declares and who holds it, role by role. The rule is what a route guard asks for; the set is what a role lists.

<!-- permissions:start -->

| Rule            | Set            | `guest` | `unverified` | `customer` | `manager` | `support` | `editor` | `moderator` | `admin` | `operator` | Credential | What it lets them do                                                      |
| --------------- | -------------- | ------- | ------------ | ---------- | --------- | --------- | -------- | ----------- | ------- | ---------- | ---------- | ------------------------------------------------------------------------- |
| `read:AuditLog` | `AuditDisplay` | —       | —            | —          | —         | —         | —        | —           | ✅      | —          | ✅         | Read the audit trail. There is no write key — nothing edits an audit row. |

✅ held · `own` only the caller’s own rows · ⚡c / ⚡s needs a freshly proved session (critical / sensitive) ·
Credential: ✅ when an API key or a personal token can hold the rule, ✅ not `kind` when that kind cannot, — when none can (a tier without a credential module makes none). Generated from the rules and sets in
`src/modules/*/authorization.yaml` and the roles in `shared/rules/authorization-roles.generated.yaml`, asked of the
evaluator — [Authorization](../understand/authorization.md) explains the model.

<!-- permissions:end -->

## The story

**One collection, three readers, and none is this module's own write path.** The write side is headless — see the tip below. The read side has three doors: the operator's, the tenant's staff, and the person's own (`GET /account/consultations`, below).
[`observability`](./observability.md)'s `GET /observability/audit` is gated on
`read:ObservabilitySnapshot` — a key only the platform operator holds, and therefore useless to a
tenant's own staff.

This module owns the tenant-facing door onto the same collection: `GET /audit`, gated on
`read:AuditLog` — held by `admin` only in `shared/rules/authorization-roles.generated.yaml`.
Same rows, same shape, different audience: `observability`'s route answers "what happened across
every tenant", this module's own route answers "what happened in mine". Enabling this module without
`observability` gives a working `GET /audit` and no platform-wide view — a legitimate build, just a
narrower one.

::: tip How every call site reaches a module nothing imports, for the WRITE
They do not, even though the module has a router. Every
`recordAudit` / `emitAuditEvent` call in the app talks to `@infrastructure/observability/audit`, which knows only
that a sink _may_ exist. **This module installs that sink itself, from its own `onRegistered`
hook** — run once every enabled module is known, not merely on import, the same way it hands
`mounts` to the app tier for the read side.

Registering a function is not a database call: `record` is fire-and-forget and only touches Mongo
when an entry actually fires, which cannot happen before the app serves a request. Doing it here
rather than in `app.ts` is what keeps the assembly file from naming a domain, and doing it from
`onRegistered` rather than at import time means importing this file for a type or a test does not
install the sink. With this module deleted, the audit trail stops being stored and everything
else still builds.
:::

Retention is a database fact, not a cron job: `expireAfterSeconds` on `timestamp` is
`NODE_AUDIT_RETENTION_DAYS` days (180 by default), enforced by Mongo. Mongo will not change an
existing TTL index's window in place: a new value fails the boot until `npm run db:sync` rebuilds
the index. The compound indexes are the questions anyone asks of a trail — everything one actor
did, everyone who did one thing, what happened to one row, whose data a row was about, and what one
API key did. The key's index also carries `_id`, the tiebreak of the search's sort, so a busy key's
page is read in index order; the other four do not and sort what they match.

Field names are `camelCase` in the event, in Mongo and in the API, like every other collection. The
log line is the one place they change: the Winston formatter renames them to OpenTelemetry
semantic-convention names (`actorUserId` becomes `user.id`) on the way out. See
[Winston](../operate/winston.md#field-names-in-the-log-line).

One row shape, `AuditEntryItem`, answers every read: `GET /audit`, `GET /observability/audit` and the
account export. `actorCredentialId` names the API key or personal token when a credential did the action, or, on a refusal, the credential
that was presented (only when its secret was right: a revoked or suspended one, never a forged
one); it is absent when a person did. `subjectId` names the person whose data the row is about, when that is not the
actor: a staff read of someone's record sets it, and `GET /audit?subject=<id>` is the staff-side
answer to "who looked at this person's data". `GET /audit?credential=sk_a1b2c3d4` is the answer to
"what did this key do": the key's public name, matched verbatim, old rows included. It is how
something a key made that outlives it, such as a webhook, is traced after the key is revoked. Only
what is recorded is there: entries are kept for the retention period and ordinary reads are not
recorded, so an empty answer does not prove a key was harmless.

`since` and `until` bound a read to the window `(since, until]`: `since` is exclusive, `until`
inclusive, both date-time. The two tile: `until=T`, then `since=T`, reads every row once and none
twice, so a poller that pages by "the newest I have" and a report that cuts the log into days
agree on the row at the bound. An `until` before the `since` is an empty page, as `createdFrom`
after `createdTo` is.

## The person can see who looked {#the-person-can-see-who-looked}

A staff member opening someone else's record writes `admin.<resource>.viewed` with the person's id
as `subjectId` (`src/kernel/staff-read.ts`). The person's own data export then carries a
`consultations` section: when, which kind of record, and why. The same list is a screen on the person's
own profile, `GET /account/consultations`: paged, newest first, same fields, same window, and the id
comes from the caller's own context: a session, or a personal token holding `read:Account` (an API key gets 401). Never the staff member: the EU court
(C-579/21, Art. 15) gives a person the dates and purposes of each consultation, not the employee's name.

```mermaid
flowchart LR
    S["staff opens a record"] --> W["recordStaffRead<br/><i>subjectId = whose it is</i>"]
    W --> A[("auditlogs")]
    A -->|"subjectId + a staff-read action,<br/>inside the window"| C["consultations section<br/><i>date, record kind, purpose</i>"]
    C --> E["the person's data export"]
    A -->|"same filter, paged"| P["GET /account/consultations<br/><i>the person's profile</i>"]
```

- **Purpose** comes from the modules: each one declares `staffReadPurposes` on its manifest
  (`admin.note.viewed` would be "handling your note", declared by `notes`), and `audit-logs` merges
  them at boot. It is also the list of actions that count as a consultation: a module that records
  a new `admin.<resource>.viewed` declares its purpose, or it never reaches the export.
- **Window** is `NODE_AUDIT_RETENTION_DAYS`, and the section says so (`windowDays`). Retention is not
  extended to answer the request: the ruling covers the logs that are held, not how long they are kept.
- **Limits, stated rather than hidden:** a record with no person to name has no
  `subjectId`.
- **Erasure:** no erase hook. Rows that name an erased person expire with the log window. The
  trail is kept for accountability, so the tenant can show who accessed data (GDPR Art. 17(3)(e), and
  Art. 5(2)).

## Offline writes

`bufferCommands: false` on this schema fails a write immediately when Mongo is unreachable,
instead of queueing it.

Mongoose's default is to BUFFER any operation issued while disconnected and hold it for
`bufferTimeoutMS` — ten seconds — before rejecting. For every other collection here that is the
right behaviour: it rides out a reconnect and the request waiting on the answer gets one.

This collection is the exception, because nothing waits on it. `auditLogService.record` is
fire-and-forget by contract and the audit LOG LINE is the compliance record — the stored copy is
the queryable convenience on top of it. Buffering cannot save an entry that matters; it only
converts "not persisted, logged, moved on" into a pending timer per audited request, held for ten
seconds each, for as long as Mongo is away.

A suite that runs with no database, such as `tests/integration/locale.test.ts`, shows the cost:
each rejected signup emits `auth.signup.failed`, and a buffered insert would leave a 10s timer
holding the worker's event loop open.

## The pipeline

The gap in the middle is the design on the write side. No call site imports this module; it
installs a sink and the infrastructure finds it. The read side is unremarkable by comparison — three
ordinary routes over one collection.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 55}}}%%
flowchart LR
    C["every call site<br/><i>recordAudit</i>"] --> P["@infrastructure/observability/audit<br/><i>knows only that a sink may exist</i>"]
    P -.->|"the sink, installed by onRegistered"| R["record<br/><i>fire-and-forget</i>"]
    R --> M[("auditlogs")]
    M -->|"TTL · NODE_AUDIT_RETENTION_DAYS"| X(("gone after<br/>retention"))
    O["observability<br/><i>GET /observability/audit</i><br/>read:ObservabilitySnapshot"] --> M
    S["this module's own route<br/><i>GET /audit</i><br/>read:AuditLog"] --> M

    classDef caller fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef seam fill:#f1f5f9,stroke:#94a3b8,color:#111827,stroke-dasharray:4 3;
    classDef own fill:#ede9fe,stroke:#7c3aed,color:#111827;
    class C,O,S caller;
    class P seam;
    class R,M,X own;
```

**The operator's read is an incident feed, not the trail.** `GET /observability/audit` goes through
`searchIncidents`, which ANDs the operator's own filters with an allow-list (`INCIDENT_SCOPE` in
`service.ts`): the `security.*` actions, a refused sign-in, a failed second-factor
challenge or provider sign-in, a reused refresh token and an auto-disabled webhook. The one
`security.forbidden` it drops is the tenant's own refusal of a staff account (the row carries
`metadata.tenantRule: true`, which the refusing module writes): staff refused an account that holds a role is the tenant's business and names an
account. Notes and successful sign-ins stay on the tenant's own `GET /audit`, and every address
is returned as a keyed digest (`hmac:…`): the operator can correlate "this address, three
incidents" and never read the address. An operator watching an installation needs the incidents,
and holding no tenant key was never meant to include reading a tenant's customers.

The feed shows no 401s either: a request with no credential, or a stale one, is logged as
`security.unauthorized` and never stored ([Audit events](#a-line-with-or-without-a-row)).

The stored row's `metadata` is credential-scrubbed before it is written (a `password` or `token` key becomes `[REDACTED]`, and an API key's, a personal token's or a session id's shape loses its secret part, as in a `route` that names one), exactly as the log line's is; `ip` stays raw in the row on purpose.

## What an update records

Every `*.updated` audit row says what the edit moved, through one pure helper,
`auditChanges(before, data, { valued, named })` in `infrastructure/observability/audit-changes.ts`.
The trail is append-only and never scrubbed on erasure, so the rule is an allowlist, not a diff of
everything:

| Form           | Where in `metadata` | For which fields                                               |
| -------------- | ------------------- | -------------------------------------------------------------- |
| `{ from, to }` | `changes.<field>`   | non-personal fields: prices, flags, preferences, display names |
| the name only  | `changedFields[]`   | free text, personal data, bearer secrets                       |
| nothing        |                     | every field on neither list                                    |

The caller snapshots "before" ahead of any in-place assignment. Where the write is atomic and
returns no previous value, it reads first.

Which fields of which action go in which column is the `valued` / `named` argument at each call site; the list of audited actions is generated in [Every action](../understand/events-and-logging.md#every-action). The policy is the table above: a non-personal field by value, free text, personal data and bearer secrets by name, everything else not at all.

`admin.translation.updated` already lists the locales it upserted and deleted; the text itself is
free text and stays out.

`actor`, `target` and `subject` take an id in either case.

`GET /audit` also filters on `flag` (`?flag=<name>` keeps the entries whose `metadata.<name>` is `true`).
The names are `AuditFlag` in the contract, and this module defines none: a module that writes a
flag adds it with an `openapi.<owner>.yaml` fragment, `<owner>` being `audit-logs` (`x-extends: { AuditFlag: [...] }`). With
no such module the `flag` parameter is not in the contract at all (the bundler drops it with the
empty enum). See [extending another module's contract](../build/contract-fragmentation-other-bundles.md#extending-another-modules-contract).

## Audit events

`emitAuditEvent` and `recordAuditLine` (both in `src/infrastructure/observability/audit.ts`) are the only entry points for auditable actions: the first writes the line and stores a row, the second writes the line alone (see [A line, with or without a row](#a-line-with-or-without-a-row)). Each event has a stable `action` (`auth.login`, `admin.user.erased`, …), an `outcome` (`success` / `failure`), and a `level` derived from the outcome.

```json
{
    "level": "info",
    "log_type": "audit",
    "event.name": "auth.login",
    "user.id": "user-123",
    "user.roles": ["user"],
    "app.actor.scope": "tenant",
    "app.audit.outcome": "success",
    "client.address": "hmac:3f9a1c0b7d2e",
    "app.request.id": "…",
    "trace_id": "…"
}
```

### A line, with or without a row

`emitAuditEvent` writes the log line and then hands the entry to the persistence sink, which stores
a row. `recordAuditLine` writes the **line only**. A refusal goes one way or the other by who can
cause it and how often:

| Refusal                                                                                                                         | Line | Row              | Counter                        |
| ------------------------------------------------------------------------------------------------------------------------------- | ---- | ---------------- | ------------------------------ |
| A forged or malformed token, a revoked `sk_` key (an attack)                                                                    | yes  | yes              | `security_events_total`        |
| A stale credential: expired, revoked or idle session, an expired key, a banned owner's key, a revoked or expired personal token | yes  | no               | `auth_stale_credentials_total` |
| A request with no credential on a protected route                                                                               | yes  | no               | —                              |
| A session whose account may no longer act                                                                                       | yes  | no               | —                              |
| A permission refused, a step-up demanded (`security.forbidden`, …)                                                              | yes  | yes              | —                              |
| A key over its own limit (`security.rate_limit_hit`, budget `api-key`)                                                          | yes  | first per window | `rate_limit_refusals_total`    |

A key over its limit is refused on every request until its window ends, so only the first refusal
per key and window is stored (`audited: first`); the rest are lines, and all of them are counted.
The credential budgets (login, signup, reset, MFA) store every refusal. Under a Redis outage each
process counts alone, so a window can hold a row per process, or lines and no row if a reply is lost.

The line-only ones are `security.unauthorized`, with `metadata.reason` saying which: `not_authenticated`,
`nobody` (a session whose account may no longer act, no counter; a stream opened by cookie logs it as `not_authenticated`), or the resolver's own (`expired`, `revoked`, `idle`, `suspended`) beside `metadata.kind`
(`session`, `api_key` or `personal_token`). Each carries the route, the method and the address (as every audit line
carries it, under `NODE_LOG_PERSONAL_FIELDS`) and never the credential: `redactCredentials` scrubs the metadata (a key in the
route keeps its public name, `sk_a1b2c3d4_[REDACTED]`), and the token is not put in it to begin with. A row for each would be a write the caller chooses to make
at any rate, and a customer's expired tab sends one every few minutes. One request
logs one line: the 401 that follows a refused credential does not log it again.

The `action` vocabulary is a closed union, not free strings — an alert built on
`auth.login` cannot be defeated by a typo at a call site.

It is assembled rather than declared in one place. Each module owns its own actions in
`src/modules/<name>/audit.ts` as an `as const` object and augments core's `IAuditActionMap`, the
same way modules declare domain events; `infrastructure` keeps only the `security.*` actions the guards emit about requests that never
reached a domain. A module's own attack action (a forged webhook, a wrong scrape token) lives in
its `audit.ts` and registers its counter series with `registerSecurityEvents`. So the union narrows when
you delete a module, and `infrastructure` never names one. `tests/cross-cutting/audit-actions.test.ts` is
what keeps two modules from claiming the same string. ESLint (the `audit.ts` block of `eslint.config.ts`) refuses a name that breaks the
dotted convention log backends filter on.

Every action this build can emit, with its module and target type: [Every action](../understand/events-and-logging.md#every-action).

### Where an audit entry ends up

Two destinations, from the single `emitAuditEvent` call:

| Destination            | Role                                                                                            | Fails how                                                     |
| ---------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `auditLogger` → stdout | the compliance record — append-only, shipped to [Loki](../operate/loki.md)                      | a broken logger is a real problem                             |
| Mongo `auditlogs`      | the queryable copy behind `GET /observability/audit` and the `audit-logs` module's `GET /audit` | silently, into a warning — never fails the triggering request |

The Mongo write goes through an `AuditSink` port that the `audit-logs` module registers
(`registerAuditSink`) when it boots. `src/infrastructure/**` may not import `@modules/*`, so the dependency is inverted rather
than smuggled — and the call sites that reach `recordAudit` know about neither destination.

### Retention

| Env var                     | Effect                                                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `NODE_AUDIT_RETENTION_DAYS` | how long the Mongo copy survives before its TTL index removes it (def. 180, read by the `audit-logs` module) |

Only the queryable copy expires — log retention is [Loki](../operate/loki.md)'s business.

::: warning Changing the retention window
Mongo will not alter an existing TTL index's `expireAfterSeconds` in place. After changing
`NODE_AUDIT_RETENTION_DAYS`, a restart **fails the boot** — `autoIndex` asks for the new window and
Mongo refuses the conflicting options. `npm run db:sync` replaces the index (drops it and rebuilds it), which is
why `db:bootstrap` syncs before the server starts.
:::

## Alert rules {#alert-rules}

This module's own rules are in its `alerts.yaml`, with their `promtool` cases in `alerts.test.yaml`; `npm run regenerate` joins them into the app rules ([Prometheus](../operate/prometheus.md#alert-rules)). Every threshold is a starting point: tune it to your traffic before trusting it. <!-- doc-paths:ignore -->

| Alert              | What it means                          |
| ------------------ | -------------------------------------- |
| `AuditSinkFailing` | any audit entry not persisted in 5 min |

## Scoping an incident

**Scoping the incident** — the queries that establish who and what, all already indexed for
exactly this:

- `GET /audit?actor=<id>` — everything one account did or had done to it.
- `GET /audit?action=<action>` — every occurrence of one action across accounts, for
  the audit vocabulary each module owns (`account/audit.ts`, `users/audit.ts`, …). `auth.login`,
  `admin.user.erased` and `auth.data_export.downloaded` are usually the first three worth checking.
  `GET /observability/audit` is the incident feed only (security refusals, failed sign-ins), not
  this full ledger.
- `GET /audit?credential=sk_…` — everything one API key did, by its public name; the question for a
  leaked key, and the way to find what it left running.
- `since` and `until` on any of these bound the incident window: `(since, until]`, so two windows
  that meet at one instant share no row and miss none.
- The Winston log lines in Loki (the actor is `user.id`, the address `client.address`; see
  [Winston](../operate/winston.md#field-names-in-the-log-line)), same actor or time window, once the queryable collection's
  180-day window (`NODE_AUDIT_RETENTION_DAYS`) is not enough — the shipped Loki keeps the audit lines the
  same 180 days, so this helps where that window was raised or the audit lines are forwarded off the
  host, see [ops: Data retention](../reference/ops.md#data-retention).

## Read next

- [`observability`](./observability.md) — the module's OTHER reader, `GET /observability/audit`
- [Authorization](../understand/authorization.md) — `read:AuditLog`, and why a bare key can never answer a platform question
- [Winston & Audit Logs](../operate/winston.md) — the log line the audit event writes, and its redaction
- [Modules](../understand/modules.md#the-manifest) — the headless half of the manifest, for the write side
- [MongoDB & Mongoose](../understand/mongodb-mongoose.md) — TTL indexes
