---
type: concept
audience: [developer]
---

# The demo profile, with accounts

Owned by the `users` module's demo accounts: this page goes with them. The shared [demo profile](./demo-profile.md) says what the profile is and how a scenario is built; this page is the rest of what a build with accounts and a seeder does, under the heading each part has in that page.

## The demo profile

One process, no Docker by default: `scenarios/run-server.ts` resolves a Mongo through `startEphemeralMongo()` — the same resolver the test suites use — points `NODE_DB_URI` at the `demo` database on it, force-disables Redis and RabbitMQ — a supported deployment shape that `/observability/health` reports as `disabled` rather than as an error — raises the rate limits to the test allowance, and calls `createApp().start()` exactly as any other profile's `src/serve.ts` would. Unset `NODE_TEST_MONGO_URI`, kill the process, and nothing survives it; set it, and the demo data is still there on the next boot.

## Start the frontend

A demo on another port (`NODE_PORT=3101`) needs `VITE_API_URL` changed to match. The sign-in accounts are in [The named accounts](../modules/users.md#demo-accounts).

## Who it is for

**The paired frontend, mostly.** `boilerplate-vue-frontend`'s dev server and its default e2e suite run against this profile instead of a hand-written mock of this API — its shard runner boots one instance per shard (ports 3101+), so four Cypress processes each own a private universe. That is the deal the two repos struck when the frontend retired its MSW layer: one implementation of the behaviour, served by the code that owns it, with determinism coming from the seeds rather than from an imitation. See the frontend's `docs/build/demo-profile.md` for its half of the story, and [Testing & Docs](./testing-and-docs.md) for what the pairing catches.

## The control surface

`npm run demo` and `npm run e2e:live` hand `createApp` an `extension` (`scenarios/support/demo.ts`) in-process — the only two callers, so no environment variable can switch this on, and nothing under `src/` imports it. It additionally mounts seven routes of its own, before the 404 catch-all, and builds the first scenario before listening. The routes are tabled in [The control surface](./demo-profile.md#the-control-surface).

A value the paired e2e suite needs from the demo backend, set in `scenarios/run-server.ts` or by whoever boots it; the values are tabled in [The control surface](./demo-profile.md#the-control-surface).

Not mounted at all in an app built without the extension — every route 404s, same as a path
that does not exist.

Two things it needs from the SSRF guard and the mailer live next to it as [test doubles](./test-doubles.md): the `outbox` mail transport behind `GET /__test/emails`, and the webhook sink's exempt origin (`NODE_WEBHOOK_DEMO_SINK_URL`, port included).

## Bodies and status codes

A build failure mid-restore answers a `500` problem document with the real cause only in the
server log, never the response — the same reasoning as every other unhandled failure this API
answers. Every lever refuses in the API's own [problem details](../reference/errors.md#problem-details).

## The clock

`Date` alone is faked (`@sinonjs/fake-timers`, `toFake: ['Date']`, `shouldAdvanceTime`), installed by
`scenarios/run-server.ts` before the app loads. Timers, the Mongo driver's heartbeats and
`performance` stay real, so nothing freezes. The interface and the slot the routes read it from are in
`scenarios/support/demo-clock.ts`, with the fake; the package is a dev dependency and a production
image never loads it. Why not short env windows: they cannot reach the constants that are hard-coded, and they are
process-wide.

## How a scenario is built

A scenario is SEEDED: the access model, then every module's fixtures (`moduleFixtures`), the rows
the app starts with. Nothing drives the application over HTTP while it is built, so what using the
app produces is produced by using it.

Why once, and why a copy: a restore has to be cheap. Replaying rows skips the password hashing a
reseed pays for; a restore is around 10 ms.

The same `buildScenario` runs behind `npm run scenario:apply` against a real database, which boots
the application in-process for exactly this reason. It skips a database that already holds
data unless `--reset` is given: seeding on top of a database that already has a past would give it a
second one. A `running` note is the exception (it rebuilds), and `leases` rows and the note itself
do not count as data. A database holding only a `done` note is skipped, never seeded: the note says a seed ran. What it does with each starting state is in the table below, and the seed note's rules follow it.

The seeder keeps a note in its own collection, `seed_marker`: `running` before its first write,
`done` as its very last. That is how it tells its own crashed seed from a real database. Emptiness
ignores the note and cron's `leases` rows (cron writes one every minute and does not wait for the
app), so neither blocks the first seed.

`running` at boot means the last seed died: one seeder runs per database and the container restarts
seconds after a crash. The rebuild is the whole `--reset` branch, rate-limit counters included, and
it keeps the note, so a death mid-wipe is recognised next boot. A seed that always crashes ends the
container as `Exited (1)` after `on-failure:5`, with the error in its log. A skip exits 0 on
purpose: the compose `app` command runs the seed before the server. Your own data is never wiped
without the note proving the seeder started that database, or `--reset`. After pulling seed
changes, run `npm run scenario:apply:reset`.

`blank` is the second named scenario, beside `furnished` (see below) — harness
infrastructure only (the access model, the named accounts, the fallback locale), no demo rows and no
history to drive. It is for a behaviour e2e spec that CREATES what it then asserts on, rather than reading the furnished demo's own rows: `npm
run scenario:apply -- blank` seeds it against a real database exactly like `furnished` does, and
`{ "scenario": "blank" }` on `POST /__test/restore` selects it here.

## The scenario registries are generated

Nothing central lists the scenarios. Each file declares what it is, and `npm run regenerate`
(a step of `npm run regenerate`, held by `npm run check:contracts`) collects them; the table is in [The scenario registries are generated](./demo-profile.md#the-scenario-registries-are-generated).

So a removal only deletes. `DEFAULT_SCENARIO` is derived: `furnished` while it is
registered, then `blank`, because a default that names a scenario that no longer
exists would be a lie. `furnished` is the access model and every present module's fixtures, so the default always
seeds every present module's fixtures (the `notes` rows and the webhook subscription included).
It writes through the repositories and sends no request, and the registry knows nothing about any
module's rows.

## Row ids are not literals

Languages and accounts keep pinned ids — `scenarios/subjects.ts` holds the two core accounts,
and a module's own rows are pinned beside its fixtures. A scenario that mints rows of its own
names them as `subjects`, one row id per guarantee name, and `GET /__test/scenario` answers them;
`furnished` promises none, and `tests/integration/scenarios/furnished.test.ts` holds that.

## The live entry

It boots like `src/main.ts` and mounts the same control surface through the same extension as `npm run demo`
(`scenarios/support/demo.ts`). It differs in what it keeps and what it adds, tabled in [The live entry](./demo-profile.md#the-live-entry).

The antibot run keeps `scenario:apply:reset` as its reset: its backend boots with a login budget of 6,
which the build inside the process could not run under.

## The s3 rig

It starts Garage, carries the fixture images in (`db:sync-media`), puts `docker/proxy/edge.dev.Caddyfile` on
`127.0.0.1:3000` and the backend (`e2e:live`, `NODE_MEDIA_DRIVER=s3`, plus the two workers) on `3001`. The
frontend's reset goes through the edge too. Before the specs it checks that a seed image comes through the
edge byte for byte and from the bucket, and that the host's LAN address refuses the edge.

## What it deliberately is not

- **Not the full stack.** Cache and queue run `disabled`, so invalidation behaviour and the queue-backed email/PDF paths are not exercised. That is the live profile's job — the frontend's `test:e2e:live` against `compose:restart`, which its CI requires on every PR. [The live entry](#the-live-entry) is how it resets.
- **Not persistent, by default.** A fresh world per process is what makes the default shape a test fixture — the compose stack's database is the other half of that story, in [Which database am I looking at?](run-locally.md#which-database-am-i-looking-at). Pointing `NODE_TEST_MONGO_URI` at a compose Mongo trades that for demo data that survives a restart — the same trade `scenario:apply` against the compose stack makes — at the cost of every instance sharing one `demo` database rather than each owning its own; do not run several this way at once. A deployed backend never mounts `/__test/*`: only the `scenarios/` entries do (`npm run demo`, `npm run e2e:live`). `scenario:apply --describe-to=<file>` writes the same JSON `GET /__test/scenario` serves, for the runs that reset by command.
- **Not a mock.** Nothing here imitates anything: same routes, same validators, same serializers, same visibility rules as production. When a demo-profile answer surprises you, believe it — that is the API.

## Timestamps of a seeded row

- **What the spec itself creates, live, over the API** — ordinary wall-clock time, exactly as
  production behaves.
- **A SEEDED row** (a user, a locale entry — anything built through `identityOf`,
  `src/infrastructure/persistence/factories.ts`, with no explicit override) — `createdAt` is the
  row's own PINNED `_id`'s embedded timestamp (`objectId.getTimestamp()`), not the moment
  `scenario:apply` happened to run. `scenarios/accounts.ts`'s comment on `SEED_OWNER_ID` — "its
  leading bytes date it to February 2024" — is this, stated at the call site. A restore's
  `insertMany` writes the captured value back unchanged. The seeded notes are the explicit override:
  they all carry one fixed `createdAt`, so the list's order (newest first, then `_id`) is the same on
  every run.

## Which mail transport a seeded run uses

The demo profile forces the `outbox` transport. `GET /__test/emails` is its control surface: the paired e2e suite reads a password-reset token out of it, so a `.env` naming `smtp` must not quietly win. `scenarios/apply.ts` sets `log` instead, for the reason a staging box would: seeding places records, and every one that mails would email a recipient the seeder invented. See [Email and rendering](../understand/email-and-rendering.md#which-transport-and-who-decides).
