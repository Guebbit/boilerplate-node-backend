---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scenarios/
files: 29
updated: 2026-12-14T09:37:13.582836+00:00
---

# scenarios/

## Purpose

`scenarios/` holds everything that puts the API into a known, named state for demos, e2e runs and API-client collections. It defines the seed data (named whole-database scenarios built from per-module fixtures), the runners and entry points that seed or serve the app (`apply`, `run-server`, `run-live`), and the test-only support code (control routes, clock, mail and payment doubles, ephemeral Mongo). Nothing under `src/` imports it, so a production image can omit the whole folder.

## Key parts

- **Scenario registry and data**
  - `index.ts` is the registry of named scenarios: `blank` plus each `<name>.scenario.ts` file, reached through `./scenarios.generated`.
  - `module-fixtures.ts` is the per-module fixture table, and `blank.ts` and `furnished.scenario.ts` are both built from it.
  - `blank.ts` seeds only `baseline` fixtures.
  - `furnished.scenario.ts` seeds every fixture and is the default.
  - `notes.ts` is the `notes` module's slice of the data.
  - `seed.ts` is the insert-by-fixed-`_id`-if-absent primitive.
  - `waves.ts` orders async seed steps by dependency and ignores dependencies on deleted modules.
- **Accounts and personas**
  - `personas-schema.ts` is the only reader of `shared/scenarios/personas.generated.yaml` and validates it with Zod.
  - `accounts.ts` defines the admin and ordinary user seed accounts and builds the scenario-description JSON body.
  - `subjects.ts` exposes the seeded ids and credentials to consumers that can't import module code.
  - `config.ts` reads the seed passwords through the shared config layer, with demo fallbacks.
  - `collection-values.ts` defines how each module contributes example values to the generated API client collections.
- **Runners and entry points**
  - `apply.ts` runs `npm run scenario:apply` and `scenario:apply:reset`. It boots the app in-process, enforces safety gates, runs `buildScenario`, then clears caches.
  - `run-server.ts` runs `npm run demo` against an in-memory Mongo, with no Docker, Redis or broker.
  - `run-live.ts` runs `npm run e2e:live` against real Mongo, Redis and RabbitMQ, builds the default scenario before listening and adds the reset routes.
  - `rate-limits.ts` raises the rate-limit budgets for scripted drivers.
- **`support/`: test-only machinery**
  - `demo.ts` mounts the `/__test/*` control routes (restore, seeded data, mail, clock, jobs).
  - `database-snapshot.ts` and `demo-clock.ts` back restore and time travel.
  - `live-broker.ts` and `live-guards.ts` handle the live entry. The broker file waits for the queues to go quiet and drains them. The guards refuse to start the unauthenticated control surface unless started on purpose on loopback.
  - `scripted-environment.ts` applies environment overrides as an import side effect.
  - `ephemeral-mongo.ts` and `ephemeral-mongod.ts` pick or start the Mongo, shared with the test suites.
  - `development-doubles.ts` and `doubles/` (`mail-log`, `mail-outbox`, `register`) register the fake mail transports and other doubles.
- **`tools/generate-webhook-sink-tls.ts`** regenerates the committed TLS fixtures for the demo webhook sink (`npm run tool -- scenario:tls`).

## How it connects

- **`src/app`**: the entries call `createApp` with the `support/demo` extension, so the control routes are added without `src/` knowing about them. `run-live.ts` mirrors the boot order of `src/main.ts`.
- **`src/infrastructure/*`** (config, adapters, http, runtime): config values go through the shared config layer, the doubles register into the adapter registries the app resolves from, and `database-snapshot.ts` was split out of `runtime/database.ts`. The dependency only runs one way, which is why `personas-schema.ts` lives here rather than in infrastructure.
- **`src/modules/notes`**: `notes.ts` imports the module's repository, model and factories directly. Scenario files depend on modules, never the reverse.
- **`scripts/` (including `contracts/` and `docs/`) and the repository root**: the `npm run` scripts and `regenerate` discover scenarios and generate API client collections that consume `subjects.ts`, `accounts.ts` and `collection-values.ts`. They also read `shared/scenarios/personas.generated.yaml`.

## Where to start

- `index.ts`: the registry shows which scenarios exist and how they are assembled.
- `support/demo.ts`: it shows what the paired frontend's e2e suite can drive through `/__test/*`. Read `run-server.ts` next for how an entry boots.

## Connected modules
```mermaid
flowchart LR
    m_scenarios["scenarios/"]
    m_scripts["scripts/<br/>35 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>52 files"]
    m_scenarios --- m_scripts
    m_scenarios --- m_scripts_contracts
    m_scenarios --- m_scripts_docs
    m_scenarios --- m_src
    m_scenarios --- m_src_app
    m_scenarios --- m_src_infrastructure
    m_scenarios --- m_src_infrastructure_adapters
    m_scenarios --- m_src_infrastructure_config
    m_scenarios --- m_src_infrastructure_http
    m_scenarios --- m_src_infrastructure_runtime
    m_scenarios --- m_src_kernel
    m_scenarios --- m_src_modules_notes
    style m_scenarios stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_scripts_docs|scripts/docs/]] · [[target-repo_src|src/]] · [[target-repo_src_app|src/app/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_config|src/infrastructure/config/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[target-repo_src_kernel|src/kernel/]] · [[target-repo_src_modules_notes|src/modules/notes/]]

## Files
- `scenarios/accounts.ts` — Defines the two seed accounts (admin and ordinary user) that a generated API client collection signs in with: their fixed ids and their logins. It also builds the JSON body that describes the current scenario to the paired frontend and harness. Login names and states come from `shared/scenarios/personas.generated.yaml`. Passwords are deliberately plain text, because the collection must send them.
- `scenarios/apply.ts` — The runner behind `npm run scenario:apply` (and `scenario:apply:reset`). It seeds a database with a named scenario's data (`db:sync` owns the schema). It boots the app in-process, enforces safety gates, calls `buildScenario`, then clears caches and records completion. It is the runner only. The scenario contents live in the `scenarios/index.ts` registry.
- `scenarios/blank.ts` — Defines the `blank` scenario. It seeds harness infrastructure only: the `moduleFixtures` entries marked `baseline`, and nothing else. Behaviour e2e specs that create what they assert restore into `blank` instead of `furnished`.
- `scenarios/collection-values.ts` — Defines the `CollectionValues` interface: the shape of one module's contribution to the example values used in the generated API client collections. Each module can supply request values that only it knows, and those values live beside the module's other fixtures instead of in a central list.
- `scenarios/config.ts` — Defines the config slice for the seed accounts' passwords: `NODE_SEED_ADMIN_PASSWORD` and `NODE_SEED_USER_PASSWORD`. Each has a committed, public demo fallback taken from the generated personas data. It is not part of the app's boot gate. Only a script reads these values (the API client collection). They still go through the shared config layer, so a blank value counts as "unset".
- `scenarios/furnished.scenario.ts` — Defines the `furnished` scenario: it seeds every fixture in `moduleFixtures` as starting rows only. It is the default scenario registered by `scenarios/index.ts`, so the repo opens with fixtures for every module still present in the tree. It is discovered by `npm run regenerate`.
- `scenarios/index.ts` — The scenario registry. It defines every named, whole-database state the repo can seed: `blank`, plus each `scenarios/<name>.scenario.ts` file, which reaches this module through `./scenarios.generated`. Scenario files import their module's repository, model and factories directly, never the reverse, so a production image can omit the whole folder without `src/` noticing.
- `scenarios/module-fixtures.ts` — Holds the per-module fixture table: the rows that exist before anybody uses the app. It is kept separate from `scenarios/index.ts` so that `blank.ts` can read it too without the two files importing each other. `index.ts` builds both `blank` and `furnished` from these entries.
- `scenarios/notes.ts` — Supplies the `notes` module's slice of the demo dataset: a handful of notes in each status (published, draft, archived) so the module's screens open on content. The file is self-contained to the module, so deleting the module deletes this file and its seed entry with it.
- `scenarios/personas-schema.ts` — Defines the Zod schema for `shared/scenarios/personas.generated.yaml` (the demo login accounts, keyed by the names the paired frontend's journeys use) and is the single place that reads that file. It lives under `scenarios/` rather than `src/infrastructure/` because infrastructure must not import `scenarios/`.
- `scenarios/rate-limits.ts` — Defines the rate-limit environment overrides that scripted drivers of this API need, as opposed to human browsing. `scenarios/run-server.ts` serves the paired e2e suite from one address within seconds, which every rung of the anti-automation ladder would refuse. A refusal lands on whatever request comes next, so it looks like "login is broken". The file raises every budget, not just the global one, because any budget left at its human default throttles a script. It is never meant for a deployment.
- `scenarios/run-live.ts` — The entry point for the live e2e run (`npm run e2e:live`). It boots the real application against real Mongo, Redis and RabbitMQ, and adds the demo's reset control surface. It mirrors the boot order of `src/main.ts`, but builds the default scenario (`furnished`, else `blank`) before listening and mounts `POST /__test/restore` and the other control routes. A reset is then one request that replays rows from memory, not a process restart.
- `scenarios/run-server.ts` — Entry point for the demo profile (`npm run demo`): boots the real API against an in-memory MongoDB, seeds it from the default scenario, and serves on `NODE_PORT`. It needs no Docker, Redis, or broker (cache and queue run `disabled`). It is what the paired frontend's dev server and e2e suite run against instead of a hand-written mock. It passes `createApp` an extension (`./support/demo`) that mounts the control surface and builds the first scenario before listening, so nothing under `src/` knows about it.
- `scenarios/seed.ts` — The domain-agnostic seeding primitive that scenario modules use to write fixtures. It defines a minimal repository shape and a single helper that inserts a fixture by its fixed `_id` only if that row is not already present.
- `scenarios/subjects.ts` — Exposes the seeded ids and login credentials of Core's two accounts (admin and ordinary user) for consumers that can't import module code but still need to target a specific seeded row. The main consumers are generated API client collections. It is deliberately free of any import from generated code.
- `scenarios/support/database-snapshot.ts` — Restore machinery for the demo profile: empty the database, read it whole into memory, and write a copy back. It was split out of `src/infrastructure/runtime/database.ts` because connection lifecycle is a separate concern from taking and replaying a snapshot. Only `./demo` and `scenarios/apply.ts` use it.
- `scenarios/support/demo-clock.ts` — Provides the demo profile's clock: a `Date`-only fake, built on `@sinonjs/fake-timers`, that time journeys can move forward. Only `Date` is faked because the Mongo driver and Node keep their own timers (heartbeats, socket timeouts), and faking those would freeze round trips. Every rule a journey needs to age reads `Date.now()` or `new Date()`, so moving `Date` is enough.
- `scenarios/support/demo.ts` — The control surface for the two `scenarios/` entries that serve the paired frontend's e2e suite: `run-server.ts` (`npm run demo`, in-memory) and `run-live.ts` (`npm run e2e:live`, real Mongo, Redis and RabbitMQ). It mounts test-only `/__test/*` routes that restore named scenarios, expose seeded data, inspect mail, move a demo clock, and trigger jobs. Nothing under `src/` knows about it, so a deployed backend has no such routes. There is no auth, because both entries bind loopback only and refuse a deployment.
- `scenarios/support/development-doubles.ts` — The entry point that gives a development process its test doubles (fake payment provider, mail log, OAuth stand-in) before it serves. Production does not contain these doubles, so a process that wants them loads this file for its side effects. It loads `.env`, applies defaults for two variables, and registers the doubles.
- `scenarios/support/doubles/mail-log.ts` — Defines the `log` mail transport, a test double that is never shipped. It renders the message, so a broken template still fails where it is sent, but opens no socket. nodemailer's `jsonTransport` returns the message as JSON instead of delivering it.
- `scenarios/support/doubles/mail-outbox.ts` — An in-memory `outbox` mail transport used as a test double (never shipped). Instead of sending email, it records each send so the demo's `GET /__test/emails` endpoint and tests can read it back, for example to extract a password-reset token. It renders no HTML: the suite asserts on the template name and the data. It reports that it `delivers`, so flows that depend on a mailed second factor count as available.
- `scenarios/support/doubles/register.ts` — Puts the test doubles into the registries the application resolves from, giving one list of what a dev, demo or test process fakes. It lives outside `src/`, so production never imports it. It is kept light, loading only the registries, because its callers run before the application is built, before a test's `jest.mock` is hoisted and before any request.
- `scenarios/support/ephemeral-mongo.ts` — Decides where a test suite or the demo profile gets its MongoDB: an externally provided server if one is configured, otherwise an in-process `mongod`. It contains only the branching logic. Actually starting a `mongod` is left to the caller, who supplies the starter function. It mirrors `startRedis()` in `tests/replicas/support/redis.ts` (env var first, local fallback second).
- `scenarios/support/ephemeral-mongod.ts` — Actually starts an in-process `mongod` for `startEphemeralMongo` (`./ephemeral-mongo.ts`). It lives outside `src/` because `mongodb-memory-server` is a devDependency and the `not-to-dev-dep` rule bars `src/` from importing one. One copy serves `scenarios/run-server.ts`, `tests/support/global-setup.ts` and `tests/replicas/support/copies.ts`.
- `scenarios/support/live-broker.ts` — Gives the live (e2e demo) entry a view of RabbitMQ. It can wait until no jobs are queued, retrying, held by a worker, or pending in the outbox. It can also empty every queue. The demo is built once at boot and replayed by every `POST /__test/restore`. The broker must be quiet before the snapshot is taken, and it must be emptied before a restore writes rows back. Otherwise a worker could rewrite snapshotted rows, or leftover jobs from a previous spec could run against the restored demo.
- `scenarios/support/live-guards.ts` — Startup guard for the "live entry" (`scenarios/run-live.ts`), which mounts the unauthenticated `/__test/*` control surface over a real Mongo, Redis and RabbitMQ. The file refuses to let that entry start unless three conditions all hold, so it can only run on a CI runner or a laptop, started on purpose and reachable from that host only.
- `scenarios/support/scripted-environment.ts` — Sets up the environment a seed script runs under. It does this as an import side effect, so it must be imported right after dotenv and before anything else. ES imports are hoisted, so statements placed in `apply.ts` would run after every static import had already loaded. Anything that reads the environment at load time (the mail and broker settings) would then miss the overrides.
- `scenarios/tools/generate-webhook-sink-tls.ts` — An authoring-time script (`npm run tool -- scenario:tls`) that regenerates the TLS fixtures for the demo webhook sink. It builds a throwaway test CA and a leaf certificate signed by it, then writes the three public PEM files into `scenarios/support/tls/`. The output is committed, so normal runs never need `openssl`.
- `scenarios/waves.ts` — Generic dependency-wave ordering for a named set of async steps. It lets `scenarios/module-fixtures.ts` seed, for example, `products` after `locales` without a hand-written special case. A dependency name that isn't a key of the set is ignored, so a dependency survives its target being deleted: removing `locales` needs no edit to `products`' entry.

---
[[target-repo_INDEX|← target-repo index]]
