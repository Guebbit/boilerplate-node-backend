---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scenarios/
files: 36
updated: 2026-12-19T06:41:53.062586+00:00
---

# scenarios/

## Purpose

`scenarios/` holds everything that exists only to seed, demo and e2e-test the backend: named whole-database states ("scenarios"), the seed accounts and their credentials, the entry points that boot the app against those states, and the test doubles that stand in for real providers. It sits outside `src/` on purpose, so a production image can omit the whole folder without anything under `src/` noticing.

## Key parts

- **Scenario registry and definitions**
  - `index.ts` collects every named scenario: `blank` plus each `*.scenario.ts` file, found through a generated module.
  - `blank.ts` is harness infrastructure only: the access model, the named accounts, and the baseline fixtures.
  - `furnished.scenario.ts` is the default scenario. It adds every `moduleFixtures` fixture on top.
  - `module-fixtures.ts` is the per-module fixture table. `waves.ts` orders its async steps by dependency, for example `products` after `locales`.
- **Seed data**
  - `seed.ts` is the domain-agnostic primitive that inserts a fixture with a pinned `_id` only if it is missing.
  - Per-module slices are `users.ts`, `notes.ts`, `locales.ts` and `webhooks.ts`. The webhooks slice is inert unless `NODE_WEBHOOK_DEMO_SINK_URL` is set.
  - `collection-values.ts` defines the `CollectionValues` shape that modules use to contribute example request values to the generated API client collections. The values themselves live in `scenarios/values/<module>.ts`.
- **Accounts and access**
  - `accounts.ts` holds the fixed ids and logins. Logins, states and roles come from `shared/scenarios/personas.generated.yaml`, read only through `personas-schema.ts`.
  - `subjects.ts` exposes the admin and user ids and credentials to consumers that cannot import module code, mainly the generated client collections.
  - `access-model.ts` drives the `access` module to create a site with its presets and place the seed accounts in it.
- **Config and environment**
  - `config.ts` defines the `NODE_SEED_*` password and TOTP-secret variables, each with a public fallback, plus the demo webhook sink address.
  - `rate-limits.ts` holds the rate-limit overrides for scripted drivers. It is never meant for a deployment.
  - `support/scripted-environment.ts` applies environment overrides as an import side effect, so they take effect before other modules load.
- **Entry points**
  - `apply.ts` backs `npm run scenario:apply` and `scenario:apply:reset`. It seeds a database and can run before the server it seeds.
  - `run-server.ts` backs `npm run demo`. It runs the real API on an in-memory Mongo, seeded from the default scenario.
  - `run-live.ts` backs `npm run e2e:live`. It runs the real app against real Mongo, Redis and RabbitMQ.
  - `support/live-guards.ts` refuses to start the live entry unless it is local and was started on purpose.
- **Demo control surface (`support/`)**
  - `demo.ts` defines the `/__test/*` routes used by the paired frontend's e2e suite.
  - `database-snapshot.ts` empties the database, snapshots it in memory and restores it. `live-broker.ts` waits for RabbitMQ to go quiet before a snapshot and purges it before a restore.
  - `demo-clock.ts` is a `Date`-only fake clock for time journeys.
  - `ephemeral-mongo.ts` picks an external Mongo (`NODE_TEST_MONGO_URI`) or starts an in-process one through `ephemeral-mongod.ts`.
- **Test doubles (`support/development-doubles.ts`, `support/doubles/`)**
  - `development-doubles.ts` is the entry that a dev process loads. It loads `.env` and registers the doubles through `doubles/register.ts`.
  - The doubles are a fake OAuth provider (`account/`), the `log` and `outbox` mail transports, and a webhook-sink SSRF exemption with its test CA.
- **`tools/generate-webhook-sink-tls.ts`** regenerates the committed TLS fixtures for the webhook sink using `openssl`. It is an authoring-time script.

## How it connects

- **Modules under `src/modules/`** (`access`, `account`, `locales`, `notes`, `users`, `webhooks`): scenario files import each module's repository, model and factories directly. The dependency is one-way, because `src/` never imports `scenarios/`. `access-model.ts` calls into `access`. The `account` double registers into its OAuth registry. Deleting a module means deleting its scenario slice, for example `notes.ts`.
- **`src/infrastructure/` and its `adapters/` and `http/`**: the entry points boot the app through `createApp`, passing `installDemo` and `restoreScenario`. The doubles register into registries that infrastructure resolves from. `personas-schema.ts` lives here rather than in infrastructure because infrastructure must not import `scenarios/`.
- **`shared/scenarios/personas.generated.yaml`** is the source of the account logins.
- **`scripts/` and `scripts/contracts/`**: `npm run regenerate` discovers `*.scenario.ts` files and produces the generated scenario module and the client collections. The collections read `subjects.ts`, and `.dependency-cruiser.bootstrap.cjs` keeps it from importing anything under `api.generated/`.
- **Repository root**: the npm scripts (`demo`, `e2e:live`, `scenario:apply`) and the `.env` file that `development-doubles.ts` loads.

## Where to start

- `index.ts`, then `module-fixtures.ts`: they show how scenarios are named and how the per-module fixtures are put together.
- `run-server.ts` together with `support/demo.ts`: they show how a scenario is booted and then reset through `/__test/*`.

## Connected modules
```mermaid
flowchart LR
    m_scenarios["scenarios/"]
    m_scripts["scripts/<br/>93 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_access["src/modules/access/<br/>21 files"]
    m_src_modules_account["src/modules/account/<br/>182 files"]
    m_src_modules_locales["src/modules/locales/<br/>55 files"]
    m_src_modules_notes["src/modules/notes/<br/>53 files"]
    m_src_modules_users["src/modules/users/<br/>72 files"]
    m_src_modules_webhooks["src/modules/webhooks/<br/>72 files"]
    m_scenarios --- m_scripts
    m_scenarios --- m_scripts_contracts
    m_scenarios --- m_src
    m_scenarios --- m_src_infrastructure
    m_scenarios --- m_src_infrastructure_adapters
    m_scenarios --- m_src_infrastructure_http
    m_scenarios --- m_src_modules_access
    m_scenarios --- m_src_modules_account
    m_scenarios --- m_src_modules_locales
    m_scenarios --- m_src_modules_notes
    m_scenarios --- m_src_modules_users
    m_scenarios --- m_src_modules_webhooks
    style m_scenarios stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_modules_access|src/modules/access/]] · [[target-repo_src_modules_account|src/modules/account/]] · [[target-repo_src_modules_locales|src/modules/locales/]] · [[target-repo_src_modules_notes|src/modules/notes/]] · [[target-repo_src_modules_users|src/modules/users/]] · [[target-repo_src_modules_webhooks|src/modules/webhooks/]]

## Files
- `scenarios/access-model.ts` — Seeds the access model for the demo scenarios: it bootstraps a site (tenant) with its presets and places the seed accounts from `scenarios/accounts.ts` into it as memberships. It is kept apart from `accounts.ts` because this half drives the `access` module, while `accounts.ts` holds only ids and logins, which builds with no module (such as the generated client collections) still read.
- `scenarios/accounts.ts` — Defines who the seed (demo/e2e) accounts are: their fixed ids, their login credentials, and the data published to the paired frontend. Logins, states and roles come from `shared/scenarios/personas.generated.yaml` (via `personas-schema`); the ids live here because other scenario files seed rows owned by these people and import the id from this file. Passwords stay plaintext because the user schema's pre-save hook hashes them.
- `scenarios/apply.ts` — The runner behind `npm run scenario:apply` (and `scenario:apply:reset`). It seeds a database with a named scenario's data (`db:sync` owns the schema). The file itself only does the gating, boots the app in-process, makes the connection, and makes one call into `buildScenario`. It is designed to run before the server it seeds, for example in a container boot.
- `scenarios/blank.ts` — Defines the `blank` scenario: harness infrastructure only, meaning the access model, the named user accounts, and the `moduleFixtures` entries marked `baseline`. Behaviour e2e specs that create everything they assert restore into this scenario instead of `furnished`.
- `scenarios/collection-values.ts` — Defines the `CollectionValues` interface: the shape of one module's contribution of example request values to the generated API client collections. Each module keeps its values beside its other fixtures in `scenarios/values/<module>.ts`, so they travel with the module and no central file has to name them.
- `scenarios/config.ts` — Defines the config slices for the seeder and the demo: the `NODE_SEED_*` password and TOTP-secret variables, each with a committed, public fallback, plus the address of the demo webhook sink. These are not part of the app's boot gate (the seeder is a script and production has none of these variables), but they are read through the same config layer, so a blank value means "unset" here too.
- `scenarios/furnished.scenario.ts` — Defines the `furnished` scenario: the access model plus every `moduleFixtures` fixture the tree still has, seeded as starting rows only. It is the default scenario (`scenarios/index.ts`), so the repo opens with every present module's fixtures loaded. It is discovered by `npm run regenerate`.
- `scenarios/index.ts` — The scenario registry: every named, whole-database state this repo can seed. That is `blank` plus each `scenarios/<name>.scenario.ts` file, collected through a generated module. Scenario files import their module's repository, model and factories directly, never the reverse. A production image can therefore omit the whole folder without anything under `src/` noticing.
- `scenarios/locales.ts` — Defines the dynamic locale tier's slice of the demo dataset: five languages and seven translated entries, each chosen to exercise a distinct state a language or its entries can be in. It also provides the seed function that inserts them. `revision` is set explicitly on the fixtures because these rows bypass the repository call that normally bumps it.
- `scenarios/module-fixtures.ts` — Holds the per-module fixture table: the rows that exist before anyone uses the app. It is separate from `scenarios/index.ts` so that `blank.ts` can read it without the two files importing each other. `index.ts` builds both `blank` and `furnished` from these entries.
- `scenarios/notes.ts` — Provides the `notes` module's slice of the demo dataset: a handful of notes in each status so the module's screens open with data. It is self-contained, so deleting the module means deleting this file too.
- `scenarios/personas-schema.ts` — Defines the Zod schema for `shared/scenarios/personas.generated.yaml` (the demo login accounts, keyed by the persona names the paired frontend's journeys use) and is the single place that reads that file. It lives under `scenarios/` rather than `src/infrastructure/` because infrastructure must not import `scenarios/`.
- `scenarios/rate-limits.ts` — Defines the rate-limit environment overrides a scripted driver (the e2e server runner, the live runner) needs, as opposed to a person browsing. A script hits the API from a single address within seconds, which every rung of the anti-automation ladder refuses. A refusal lands on an arbitrary request and looks like "login is broken". This file raises every budget, not just the global one. It is never meant for a deployment.
- `scenarios/run-live.ts` — The live e2e entry point (`npm run e2e:live`). It boots the real application against real Mongo, Redis and RabbitMQ and adds the demo's reset surface. A reset is a single request that replays rows from memory. It does not need a process that boots the app and seeds the scenario again.
- `scenarios/run-server.ts` — Entry point for the demo profile (`npm run demo`). It boots the real API against an in-memory MongoDB, seeds it from the default scenario, and serves on `NODE_PORT`, with no Docker, Redis or broker. The paired frontend's dev server and e2e suite run against it in place of a hand-written mock. Several instances can run side by side, each with its own in-memory Mongo. Nothing under `src/` knows about this profile.
- `scenarios/seed.ts` — The domain-agnostic seeding primitive that every scenario module writes fixtures through. It defines a minimal repository shape and a single helper that inserts a fixture with a pinned `_id` only if it is not already present. It has no knowledge of any specific domain.
- `scenarios/subjects.ts` — Exposes the ids and login credentials of Core's two seeded accounts (admin and ordinary user) for consumers that cannot import module code but still need to target a specific seeded row. The main consumer is a generated API client collection. The file deliberately imports only `@scenarios/accounts` and nothing generated. The collections that read it are loaded on demand, and the bundler must never reach `api.generated/` (guarded by `.dependency-cruiser.bootstrap.cjs`).
- `scenarios/support/database-snapshot.ts` — The demo profile's restore machinery: empty the database, read it whole into memory, and write a copy back. It was split out of `src/infrastructure/runtime/database.ts` because connection lifecycle is a different concern from taking and replaying a snapshot, and only `./demo` and `scenarios/apply.ts` need this half. It also holds the helpers for the seeder's "seed marker" note.
- `scenarios/support/demo-clock.ts` — Provides the demo profile's clock: a `Date`-only fake, built on `@sinonjs/fake-timers`, that "time journeys" can move forward. Only `Date` is faked because the Mongo driver and Node keep their own timers (heartbeats, socket timeouts), and faking those would freeze round trips. It mirrors the choice made by `tests/support/clock.ts` for jest.
- `scenarios/support/demo.ts` — Defines the `/__test/*` control surface used by the paired frontend's e2e suite. It serves two `scenarios/` entries: `run-server.ts` (`npm run demo`, in-memory) and `run-live.ts` (`npm run e2e:live`, real Mongo, Redis and RabbitMQ). Both pass `installDemo` and `restoreScenario` to `createApp`. Nothing under `src/` knows about it, so a deployed backend has no such routes. There is no auth, because both entries bind loopback only and refuse a deployment.
- `scenarios/support/development-doubles.ts` — The entry point a development process loads to get test doubles (fake payment provider, mail log, OAuth stand-in) that don't exist in production code or the image. On import it loads `.env`, applies developer-machine defaults for two environment variables, and registers the doubles in the registries the application resolves from.
- `scenarios/support/doubles/account/development.ts` — The `account` module's development double: it makes the fake OAuth provider available under the name `fake`. It lives in its own folder, alongside `./oauth-fake`, so the module owns its stand-in.
- `scenarios/support/doubles/account/oauth-fake.ts` — A test double for an OAuth identity provider: no network call and no consent screen. It lets Cypress specs, tests, and the development profile run a full social-login flow inside the app. It is never shipped and is registered into the OAuth registry only by the development doubles and by tests that need it.
- `scenarios/support/doubles/mail-log.ts` — Defines the `log` mail transport, a test double that is never shipped. It renders the message, so a broken template still fails where it is sent, but opens no socket. nodemailer's `jsonTransport` returns the message as JSON instead of delivering it.
- `scenarios/support/doubles/mail-outbox.ts` — A test double for the mail transport, never shipped. Instead of sending email, the `outbox` transport keeps every message in an in-process array so the demo's `GET /__test/emails` endpoint and tests can read it back (for example, to extract a password-reset token). It stores the template name and data, not rendered HTML.
- `scenarios/support/doubles/register.ts` — Registers the test doubles into the registries the application resolves from, giving one list of what a dev, demo or test process fakes. It lives outside `src/`, so production never imports it.
- `scenarios/support/doubles/webhook-sink.ts` — A test double (never shipped) that makes the demo webhook sink reachable and trusted by a process running the development doubles. The sink sits on loopback or a private compose address, which the SSRF guard normally refuses. This file registers the sink's origin as an SSRF exemption and adds the sink's test CA to the process's trusted TLS roots. Production code therefore carries no exemption of its own.
- `scenarios/support/ephemeral-mongo.ts` — Decides where a test suite or the demo profile gets its Mongo from. It only does the branching: use an external database if `NODE_TEST_MONGO_URI` is set, otherwise start an in-process `mongod` through a caller-supplied starter. It mirrors `startRedis()` in `tests/replicas/support/redis.ts` (env var first, local fallback second).
- `scenarios/support/ephemeral-mongod.ts` — Actually starts an in-process `mongod` for `startEphemeralMongo` (`scenarios/support/ephemeral-mongo.ts`). It lives outside `src/` because `mongodb-memory-server` is a devDependency and the `not-to-dev-dep` rule bars `src/` from importing one. One copy serves `run-server.ts`, `tests/support/global-setup.ts` and `tests/replicas/support/copies.ts`.
- `scenarios/support/live-broker.ts` — Gives the live E2E entry a view of RabbitMQ: it can wait until nothing is queued or in flight, and it can empty every queue. The demo is built once at boot and replayed by every `POST /__test/restore`. Without this gate, a snapshot could capture rows a worker later rewrites, and a restore could leave earlier jobs to run against the restored demo. So the build waits for the broker to go quiet before the snapshot, and a restore purges the broker before it writes rows back.
- `scenarios/support/live-guards.ts` — Startup guard for the "live entry" (`scenarios/run-live.ts`), which mounts the unauthenticated `/__test/*` control surface over a real Mongo, Redis and RabbitMQ. The file refuses to let that entry start unless three conditions hold together. Together they mean "a CI runner or a laptop, started on purpose, reachable by this host only".
- `scenarios/support/scripted-environment.ts` — Sets up the environment a seed script runs under, as a side effect of being imported. It is a separate module because ES imports are hoisted: statements placed in `apply.ts` would run after every static import had already loaded. Settings that are read at load time (mail and broker) must see the overrides first. So this module is imported right after dotenv and before anything else.
- `scenarios/tools/generate-webhook-sink-tls.ts` — An authoring-time script (run via `npm run tool -- scenario:tls`) that regenerates the TLS fixtures for the demo webhook sink. It builds a throwaway test CA and a leaf certificate with the `openssl` CLI and writes the three public PEM files into `scenarios/support/tls/`. The output is committed, so normal runs never need `openssl`.
- `scenarios/users.ts` — Seeds the `users` collection of the demo dataset. It builds the named persona accounts (every entry in `personas.generated.yaml`: root, customer, the newer tenant roles, staff) plus ten filler customers so lists have more than one row. Ids and credentials for the named accounts come from `@scenarios/accounts`. The filler customers have no login promise and use `makeUser`'s default password.
- `scenarios/waves.ts` — Generic dependency-wave ordering for a named set of async steps. It lets `scenarios/module-fixtures.ts` seed one module's data after another (e.g. `products` after `locales`) without a hand-written special case. A dependency on a name that isn't a key of the set is ignored, so a dependency survives its target being deleted.
- `scenarios/webhooks.ts` — Provides the webhooks module's slice of the demo dataset. It seeds a single demo webhook subscription that points at a local sink (`webhook-tester`, behind TLS, or the frontend's Cypress listener). It is inert by default: it seeds nothing unless `NODE_WEBHOOK_DEMO_SINK_URL` is set, so developers who never enable the `integrations` profile don't get a dead subscription.

---
[[target-repo_INDEX|← target-repo index]]
