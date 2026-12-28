---
type: concept
audience: [developer]
---

# The demo profile

The real API, booted self-contained and disposable:

```sh
npm run demo                  # :3000 — in-memory Mongo, seeded, cache/queue disabled
NODE_PORT=3101 npm run demo   # several run side by side; each owns its own database
NODE_TEST_MONGO_URI=mongodb://127.0.0.1:27017 npm run demo   # a compose Mongo instead; persists
```

One process, no Docker by default: `scenarios/run-server.ts` resolves a Mongo through `startEphemeralMongo()` — the same resolver the test suites use — points `NODE_DB_URI` at the `demo` database on it, force-disables Redis and RabbitMQ (a supported deployment shape that `/observability/health` reports as `disabled` rather than as an error), raises the rate limits to the test allowance, and calls `createApp().start()` exactly as any other profile's `src/serve.ts` would. Unset `NODE_TEST_MONGO_URI`, kill the process, and nothing survives it; set it, and the demo data is still there on the next boot.

What it serves is not a hand-written dataset: each module's fixtures are seeded at boot ([How a scenario is built](#how-a-scenario-is-built)).

## Start the frontend

With the demo running on `:3000`, start the screens from the frontend checkout:

```sh
cd ../boilerplate-vue-frontend
cp .env-example .env       # first time only: VITE_API_URL already points at http://localhost:3000
npm install                # first time only
npm run dev                # http://localhost:8080
```

A demo on another port (`NODE_PORT=3101`) needs `VITE_API_URL` changed to match. The sign-ins the demo offers are listed in [Signing in to the demo](#signing-in-to-the-demo).

## Who it is for

**The paired frontend, mostly.** `boilerplate-vue-frontend`'s dev server and its default e2e suite run against this profile instead of a hand-written mock of this API — its shard runner boots one instance per shard (ports 3101+), so each Cypress process owns a private universe. One implementation of the behaviour, served by the code that owns it, with determinism coming from the seeds rather than from an imitation. See the frontend's `docs/build/demo-profile.md` for its half, and [Testing & Docs](./testing-and-docs.md) for what the pairing catches.

It is also the lightest way for a human to get a working API for anything — a quick curl, a schema check, a demo on a machine with nothing but Node.

## The control surface

`npm run demo` and `npm run e2e:live` hand `createApp` an `extension` (`scenarios/support/demo.ts`) in-process — the only two callers, so no environment variable can switch this on, and nothing under `src/` imports it. It additionally mounts six routes of its own, before the 404 catch-all, and builds the first scenario before listening:

| Route                     | What it does                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /__test/restore`    | Empty every collection and put a named scenario back — `{ "scenario": "furnished" }` (the default: every present module's fixtures) or `{ "scenario": "blank" }` (the baseline fixtures only) — then clear the outbox, empty the rate-limit counters (in memory, and in Redis when the deployment configured it) and flush the cache. A REPLAY of the copy this process built at boot, not a rebuild |
| `GET /__test/scenario`    | What is currently restored: the name, the sign-in credentials, and `subjects` — one row id per guarantee name, for a scenario that mints rows of its own (`furnished` promises none)                                                                                                                                                                                                                 |
| `GET /__test/clock`       | The demo clock: `{ now, offsetMs }` — what `Date.now()` answers, and how far it is ahead of real time                                                                                                                                                                                                                                                                                                |
| `POST /__test/clock`      | Move the clock FORWARD: `{ "advanceMs": 3600000 }`. Never back (a negative or non-numeric value is a 400). Moves nothing else: a job that should react is run through `POST /__test/jobs/:name`. A restore puts it back to real time                                                                                                                                                                 |
| `GET /__test/jobs`        | The lever name of every job the enabled modules declare. A spec that names a job nobody carries can say what it does carry                                                                                                                                                                                                                                                                           |
| `POST /__test/jobs/:name` | Run one declared background job now (`sweep:outbox` is `sweep-outbox`: the colon becomes a dash), through the same function the cron runner calls. It answers `{ job, result }`; any name no enabled module declares is a 404. Move the clock first, then run the job                                                                                                                                |
| `GET /__test/emails`      | Not mounted unless the mail transport is `outbox`. The emails the app "sent" since the last restore, recorded to memory by the `outbox` transport (`scenarios/support/doubles/mail-outbox.ts`, a [test double](./test-doubles.md)) instead of talking to SMTP                                                                                                                                        |

The routes are unauthenticated on purpose. `npm run demo` binds loopback beside an in-memory database it created seconds earlier. [`npm run e2e:live`](#the-live-entry) has real services behind it, so it refuses to start unless `NODE_ENV` is `development` or `test`, `NODE_E2E_RUN` is set and `NODE_HOST` is a loopback address. No deployment mounts them: the code is outside `src/`, and `scenarios/run-server.ts` and `scenarios/run-live.ts` are the only callers that pass it. In an app built without the extension every route 404s, same as a path that does not exist.

### Bodies and status codes

`POST /__test/restore`:

```
→ { "scenario": "furnished" }   // or omit the body entirely for the same default
← 204, no body

→ { "scenario": "not-a-real-name" }
← 400 problem+json, errors[0].message: unknown scenario: "not-a-real-name"

→ { "scenario": 42 }            // not even a string
← 400 problem+json, errors[0].message: unknown scenario: 42
```

A build failure mid-restore answers a `500` problem document with the real cause only in the server log, never the response. Every lever refuses in the API's own [problem details](../reference/errors.md#problem-details).

`GET /__test/scenario`:

```
← 200
{
  "scenario": "furnished",
  "accounts": {},
  "subjects": {}
}
```

### The clock

`Date` alone is faked (`@sinonjs/fake-timers`, `toFake: ['Date']`, `shouldAdvanceTime`), installed by `scenarios/run-server.ts` before the app loads. Timers, the Mongo driver's heartbeats and `performance` stay real, so nothing freezes. The interface and the slot the routes read it from are in `scenarios/support/demo-clock.ts`, with the fake; the package is a dev dependency and a production image never loads it. One trap: a model compiled after the fake has no date caster for a bare `[Date]`, so a list of dates is declared `[Schema.Types.Date]`.

```mermaid
flowchart LR
    Spec["spec: cy.travel(ms)"] -->|"POST /__test/clock"| Clock["demo clock: Date + ms"]
    Spec -->|"then trigger the job"| Job["POST /__test/jobs/:name"]
    Clock -. "every new Date() reads it" .-> Job
    Restore["POST /__test/restore"] -->|"reset"| Clock
```

## Signing in to the demo

A tier with sign-in modules seeds the identities each of them needs, and its module pages name them. The `admin-key` module, where present, adds the shared admin key (`NODE_ADMIN_KEY`), sent as the bearer. `scenarios/run-server.ts` takes it from the shell, else from `.env`, else makes a random one on every start and prints it; `GET /__test/scenario` publishes the effective one, so the paired frontend's Cypress suite keeps no copy. The seeded notes are owned by the identity the key stands for.

On a tier that has the `account` module the token signing secrets are made the same way and never printed, so a restart ends every demo session. Keys that encrypt stored rows stay fixed: a demo database kept across restarts must still decrypt. A placeholder left in `.env` is a value too: boot refuses it, as for `npm run dev`.

`scenarios/accounts.ts` also holds the two logins the generated API client collection signs in with (`NODE_SEED_ADMIN_PASSWORD`, `NODE_SEED_USER_PASSWORD`); nothing seeds them.

## How a scenario is built

A scenario is SEEDED: every module's fixtures (`moduleFixtures`), the rows the app starts with. Nothing drives the application over HTTP while it is built, so what using the app produces is produced by using it.

```mermaid
flowchart LR
    Boot["demo boot"] --> Seed["seed every module's fixtures"]
    Seed --> Copy["copy every collection<br/>into memory"]
    Copy --> Listen["listen on NODE_PORT"]
    Restore["POST /__test/restore"] --> Empty["empty every collection"]
    Empty --> Insert["insertMany the copy"]
    Copy -. "the same copy" .-> Insert
```

Why once, and why a copy: a restore has to be cheap. Replaying rows skips the work a reseed pays for; a restore is around 10 ms.

The same `buildScenario` runs behind `npm run scenario:apply` against a real database, which boots the application in-process for exactly this reason. It skips a database that already holds data unless `--reset` is given: seeding on top of a database that already has a past would give it a second one. A `running` note is the exception (it rebuilds), and `leases` rows and the note itself do not count as data. A database holding only a `done` note is skipped, never seeded: the note says a seed ran.

| The database holds                            | `scenario:apply`     | `scenario:apply:reset`  |
| --------------------------------------------- | -------------------- | ----------------------- |
| nothing                                       | seeds the scenario   | seeds the scenario      |
| rows from a finished seed (note `done`)       | skips, logs, exits 0 | empties it, seeds again |
| a seed that died (note `running`)             | empties it, seeds    | empties it, seeds again |
| other rows, even one stray document           | skips, logs, exits 0 | empties it, seeds again |
| `NODE_ENV` other than `development` or `test` | refuses, exits 1     | refuses, exits 1        |

The seeder keeps a note in its own collection, `seed_marker`: `running` before its first write, `done` as its very last. That is how it tells its own crashed seed from a real database. `running` at boot means the last seed died, and the rebuild is the whole `--reset` branch, rate-limit counters included. A skip exits 0 on purpose: a compose `app` command that runs the seed before the server must still start. Your own data is never wiped without the note proving the seeder started that database, or `--reset`.

`blank` is the second named scenario, beside `furnished`: the baseline fixtures only (none where a tier has no baseline fixtures). It is for a behaviour e2e spec that CREATES what it then asserts on, rather than reading the furnished demo's own rows: `npm run scenario:apply -- blank` seeds it against a real database exactly like `furnished` does, and `{ "scenario": "blank" }` on `POST /__test/restore` selects it here.

### The scenario registries are generated

Nothing central lists the scenarios. Each file declares what it is, and `npm run regenerate` collects them:

| File                                             | Export             | Collected into                                         |
| ------------------------------------------------ | ------------------ | ------------------------------------------------------ |
| `scenarios/<module>.ts`                          | `moduleFixture`    | `moduleFixtureTable` in `module-fixtures.generated.ts` |
| `scenarios/<module>.ts`                          | `personaIds`       | `modulePersonaIds` in `persona-ids.generated.ts`       |
| `scenarios/<name>.scenario.ts`                   | `scenario`         | `scenarioFixtures` in `scenarios.generated.ts`         |
| `scenarios/support/doubles/<module>/register.ts` | `registerDouble`   | `registerModuleDoubles` in `modules.generated.ts`      |
| `scenarios/support/doubles/<module>/levers.ts`   | `installLever`     | `installModuleLevers` in `levers.generated.ts`         |
| `scenarios/values/<module>.ts`                   | `collectionValues` | scanned by the client-collections bundler              |

So a removal only deletes. `DEFAULT_SCENARIO` is derived: `furnished` while it is registered, then `blank`, because a default that names a scenario that no longer exists would be a lie.

### Row ids are not literals

A module's own rows are pinned beside its fixtures (`scenarios/notes.ts`). A scenario that mints rows of its own names them as `subjects`, one row id per guarantee name, and `GET /__test/scenario` answers them; `furnished` promises none, and `tests/integration/scenarios/furnished.test.ts` holds that.

## The live entry

`npm run e2e:live` (`scenarios/run-live.ts`) is the demo's reset on top of the real stack: real Mongo, Redis and RabbitMQ, the mail going out by SMTP, a worker (`e2e:worker`) beside it. It exists so the frontend's live run resets with one request instead of a process that boots the app and seeds the scenario again for every spec.

It boots like `src/main.ts` and mounts the same control surface through the same extension as `npm run demo`. It differs in what it keeps and what it adds:

| Thing                | In the live entry                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Guards               | Refuses to start unless `NODE_ENV` is `development` or `test`, `NODE_E2E_RUN` is set and `NODE_HOST` is a loopback address: the routes have no login (`scenarios/support/live-guards.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| The build            | Once, before it listens. Waits until every work and retry queue is empty, no job is held by a worker and no outbox row is pending (held jobs are counted through the RabbitMQ management API, `E2E_RABBITMQ_MANAGEMENT_URL`, twice and 20 s apart because its counts lag, most on the quorum work queues), so the snapshot holds nothing a worker will still rewrite. With no worker beside it the boot fails after two minutes; with the API unreachable or unset it refuses to boot                                                                                                                                         |
| A restore            | Empties every work, retry and dead-letter queue, waits until no worker holds a job, writes the rows back, then clears the limiter counters in Redis (and in memory), the cache and the locale overlay. About 0.1 s on a laptop. An unreachable management API answers 503, never a guess. **Known window (~10 s):** the API's counts lag by its statistics interval (5 s by default; a delivery shows within two ticks), so a job a worker took less than ~10 s before a restore reads as not held, and its mail or row can appear after the restore. Accepted: closing it needs the worker to report its own in-flight count |
| `GET /__test/emails` | Not mounted: the mail goes to SMTP and a spec reads Mailpit. `/__test/clock` answers 501: there is no movable clock                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Rate limits          | Raised for the build, except the budgets a live spec reads for real (`LIVE_SPEC_BUDGETS` in `scenarios/rate-limits.ts`, with the specs that need each)                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

```mermaid
flowchart LR
    Boot["boot"] --> Build["build the scenario<br/>(repositories)"] --> Quiet["wait: queues + outbox empty"] --> Snap["snapshot"] --> Listen["listen"]
    Restore["POST /__test/restore"] --> Purge["purge every queue"] --> Write["write the snapshot back"] --> Clear["clear Redis counters, cache"]
```

### The s3 rig

The live run keeps images on the local driver: the backend runs on the host, with no bucket and no edge. The compose stack's image path (Garage, then the edge on the API's port) has its own proof, and `docker/e2e-media-rig.sh` runs the frontend's image specs against that same path:

```sh
bash docker/e2e-media-rig.sh     # the image specs; E2E_SPEC=<glob> picks others
```

It starts Garage, carries the fixture images in (`db:sync-media`), puts `docker/proxy/edge.dev.Caddyfile` on `127.0.0.1:3000` and the backend (`e2e:live`, `NODE_MEDIA_DRIVER=s3`, plus the two workers) on `3001`. Use it when a change touches the image store, the edge, the bucket or an image URL. It takes the live stack's ports, so run it alone. Its containers are `boilerplate-e2e-*`, labelled `crew=boilerplate`, and removed on exit.

## What it deliberately is not

- **Not the full stack.** Cache and queue run `disabled`, so invalidation behaviour and the queue-backed paths are not exercised. That is the live profile's job — the frontend's `test:e2e:live` against `compose:restart`. [The live entry](#the-live-entry) is how it resets.
- **Not persistent, by default.** A fresh world per process is what makes the default shape a test fixture. Pointing `NODE_TEST_MONGO_URI` at a compose Mongo trades that for demo data that survives a restart, at the cost of every instance sharing one `demo` database rather than each owning its own; do not run several this way at once. A deployed backend never mounts `/__test/*`.
- **Not a mock.** Nothing here imitates anything: same routes, same validators, same serializers, same visibility rules as production. When a demo-profile answer surprises you, believe it — that is the API.

## Timestamps of a seeded row

A spec reading a row's dates gets one of two answers, depending on what wrote the row:

- **What the spec itself creates, live, over the API** — ordinary wall-clock time, exactly as production behaves.
- **A SEEDED row** (built through `identityOf`, `src/infrastructure/persistence/factories.ts`, with no explicit override) — `createdAt` is the row's own PINNED `_id`'s embedded timestamp (`objectId.getTimestamp()`), not the moment `scenario:apply` happened to run. A restore's `insertMany` writes the captured value back unchanged. The seeded notes are the explicit override: they all carry one fixed `createdAt`, so the list's order (newest first, then `_id`) is the same on every run.

## Read next

- [Getting Started](./run-locally.md#which-database-am-i-looking-at)
- [Test doubles](./test-doubles.md)
