---
type: concept
audience: [developer]
---

# The demo profile

The real API, booted self-contained and disposable:

```sh
npm run demo               # :3000 — in-memory Mongo, seeded, cache/queue disabled
NODE_PORT=3101 npm run demo   # several run side by side; each owns its own database
NODE_TEST_MONGO_URI=mongodb://127.0.0.1:27017 npm run demo   # a compose Mongo instead; persists
```

One process, no Docker by default: `scenarios/run-server.ts` resolves a Mongo through `startEphemeralMongo()` — the same resolver the test suites use — points `NODE_DB_URI` at the `demo` database on it, force-disables Redis and RabbitMQ — a supported deployment shape that `/observability/health` reports as `disabled` rather than as an error — raises the rate limits to the test allowance, and calls `createApp().start()` exactly as any other profile's `src/serve.ts` would. Unset `NODE_TEST_MONGO_URI`, kill the process, and nothing survives it; set it, and the shop is still there on the next boot.

The shop it serves is not a set of rows somebody wrote. It is [built by using the application](#how-a-scenario-is-built) — the catalogue is seeded, and then the orders, payments, shipments, refunds and audit entries are produced by driving the real endpoints at boot.

## Start the frontend

With the demo running on `:3000`, start the screens from the frontend checkout:

```sh
cd ../boilerplate-vue-frontend
cp .env-example .env       # first time only: VITE_API_URL already points at http://localhost:3000
npm install                # first time only
npm run dev                # http://localhost:8080
```

A demo on another port (`NODE_PORT=3101`) needs `VITE_API_URL` changed to match. The sign-in accounts are in [The named accounts](#the-named-accounts).

## Who it is for

**The paired frontend, mostly.** `boilerplate-vue-frontend`'s dev server and its default e2e suite run against this profile instead of a hand-written mock of this API — its shard runner boots one instance per shard (ports 3101+), so four Cypress processes each own a private universe. That is the deal the two repos struck when the frontend retired its MSW layer: one implementation of the behaviour, served by the code that owns it, with determinism coming from the seeds rather than from an imitation. See the frontend's `docs/build/demo-profile.md` for its half of the story, and [Testing & Docs](./testing-and-docs.md) for what the pairing catches.

It is also the lightest way for a human to get a working API for anything — a quick curl, a schema check, a demo on a machine with nothing but Node.

## The control surface

`npm run demo` and `npm run e2e:live` hand `createApp` an `extension` (`scenarios/support/demo.ts`) in-process — the only two callers, so no environment variable can switch this on, and nothing under `src/` imports it. It additionally mounts seven routes of its own, plus each shop module's levers (the two payments ones below), before the 404 catch-all, and builds the first scenario before listening:

| Route                                  | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /__test/restore`                 | Empty every collection and put a named scenario back — `{ "scenario": "shop" }` (the default, the furnished shop; `furnished` where the tree has no shop) or `{ "scenario": "blank" }` (roles, the named accounts and locales only) — then clear the outbox, empty the rate-limit counters (in memory, and in Redis when the deployment configured it), refresh the locale overlay and flush the cache. A REPLAY of the copy this process built at boot, not a rebuild: roughly 10 ms, fast enough to run once per e2e spec                                          |
| `GET /__test/scenario`                 | What is currently restored: the name, every seed account's login, and `subjects` — one row id per guarantee name (`order.paid`, `product.outOfStock`, …). The only way to address a specific order, since order ids are minted at boot rather than pinned                                                                                                                                                                                                                                                                                                            |
| `GET /__test/clock`                    | The demo clock: `{ now, offsetMs }` — what `Date.now()` answers, and how far it is ahead of real time                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `POST /__test/clock`                   | Move the clock FORWARD: `{ "advanceMs": 3600000 }`. Never back (a negative or non-numeric value is a 400). Moves nothing else: a job that should react is triggered through its own door — the reservation sweep is `POST /inventory/reservations/sweep`. A restore puts it back to real time. Jumps beyond the refresh-token lifetime end the session, so log in again                                                                                                                                                                                              |
| `GET /__test/jobs`                     | The lever name of every job the enabled modules declare: `{ jobs: ['reap-orders', …] }`. A spec that names a job nobody carries can say what it does carry                                                                                                                                                                                                                                                                                                                                                                                                           |
| `POST /__test/jobs/:name`              | Run one declared background job now (`reap:orders` is `reap-orders`: the colon becomes a dash), through the same function the cron runner calls. `reap-orders` scrubs the PII of orders past their retention window and answers `{ job, result }` (how many it scrubbed; the account jobs answer their own counts: `reap-inactive-accounts` `{ minimised, warned, softDeleted, hardDeleted }`, `reap-previous-emails` `{ cleared }`, `reap-account-exports` `{ rows, files }`); any name no enabled module declares is a 404. Move the clock first, then run the job |
| `POST /__test/payments/refund-failure` | Make the fake provider refuse every refund on an order's payment: `{ "orderId": "…", "reason": "provider_unavailable" }`; `"reason": null` lifts it. 404 when the order has no payment, 400 for an unknown reason. The refund then lands as failed and the retry job picks it up                                                                                                                                                                                                                                                                                     |
| `POST /__test/payments/dispute`        | The buyer's bank disputes an order's card payment, through the fake provider: `{ "orderId": "…" }` opens a chargeback for the whole payment with 14 days to answer. Optional `disputeId` (default `dp_demo`; send it again with a new `status` to move the same dispute along), `kind` (`inquiry`, `chargeback`), `status` (`needs_response`, `under_review`, `won`, `lost`, `accepted`, `closed`), `reason`, `amount`, `evidenceInDays`. 404 when the order has no payment, 400 for a bad field                                                                     |
| `GET /__test/emails`                   | Not mounted unless the mail transport is `outbox`. The emails the app "sent" since the last restore. In demo mode the mailer (`src/infrastructure/adapters/mailer.ts`) sends through the `outbox` transport (`scenarios/support/doubles/mail-outbox.ts`, a [test double](./test-doubles.md)), which records to memory instead of talking to SMTP, with the reset/verify token lifted out of the link and the mail's `locale` read from its data — a password-reset spec is the token in the email, or it is nothing                                                  |

The routes are unauthenticated on purpose. `npm run demo` binds loopback beside an in-memory database it created seconds earlier. [`npm run e2e:live`](#the-live-entry) has real services behind it, so it refuses to start unless `NODE_ENV` is `development` or `test`, `NODE_E2E_RUN` is set and `NODE_HOST` is a loopback address. No deployment mounts them: the code is outside `src/`, and `scenarios/run-server.ts` and `scenarios/run-live.ts` are the only callers that pass it.

Two values the paired e2e suite needs from the demo backend, both set in `scenarios/run-server.ts` or by whoever boots it:

| Variable                      | Demo value                                        | Why                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_PAYMENT_WEBHOOK_SECRET` | `demo-payment-webhook-secret` (filled when blank) | Known, so a spec can sign a payment-provider delivery for `POST /payments/webhook/fake`                                                                                                                                                                                                                                               |
| `NODE_WEBHOOK_DEMO_SINK_URL`  | unset; the frontend's runner sets it              | Seeds the demo subscription at that `https://` URL (`scenarios/webhooks.ts`), and exempts its origin from the SSRF address check in a process that loads the development doubles. The suite hosts the receiver itself over TLS, so a replay has somewhere to land; the development doubles trust its certificate whenever this is set |

Not mounted at all in an app built without the extension — every route 404s, same as a path
that does not exist.

Two things it needs from the SSRF guard and the mailer live next to it as [test doubles](./test-doubles.md): the `outbox` mail transport behind `GET /__test/emails`, and the webhook sink's exempt origin (`NODE_WEBHOOK_DEMO_SINK_URL`, port included).

### Bodies and status codes

`POST /__test/restore`:

```
→ { "scenario": "shop" }        // or omit the body entirely for the same default
← 204, no body

→ { "scenario": "not-a-real-name" }
← 400 problem+json, errors[0].message: unknown scenario: "not-a-real-name"

→ { "scenario": 42 }            // not even a string
← 400 problem+json, errors[0].message: unknown scenario: 42
```

A build failure mid-restore answers a `500` problem document with the real cause only in the
server log, never the response — the same reasoning as every other unhandled failure this API
answers. Every lever refuses in the API's own [problem details](../reference/errors.md#problem-details).

`GET /__test/scenario`:

```
← 200
{
  "scenario": "shop",
  "accounts": {
    "admin": {
      "email": "root@root.it",
      "password": "Demo-Admin1!",
      "totpSecret": "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"
    },
    "user": { "email": "customer@example.com", "password": "Demo-User1!" },
    "editor": { "...": "..." },
    "moderator": { "...": "..." }
  },
  "subjects": { "order.paid": "<minted id>", "product.outOfStock": "<minted id>", "...": "..." }
}
```

`GET /__test/emails`:

```
← 200 { "emails": [] }                          // nothing sent since the last restore
← 200 { "emails": [{ "to": "...", "subject": "...", "...": "..." }] }
```

### The clock

`Date` alone is faked (`@sinonjs/fake-timers`, `toFake: ['Date']`, `shouldAdvanceTime`), installed by
`scenarios/run-server.ts` before the app loads. Timers, the Mongo driver's heartbeats and
`performance` stay real, so nothing freezes. The interface and the slot the routes read it from are in
`scenarios/support/demo-clock.ts`, with the fake; the package is a dev dependency and a production
image never loads it. Why not short env windows: they cannot reach the 21-day withdrawal minimum or the
constants that are hard-coded, and they are process-wide.

```mermaid
flowchart LR
    Spec["spec: cy.travel(ms)"] -->|"POST /__test/clock"| Clock["demo clock: Date + ms"]
    Spec -->|"then trigger the job"| Job["e.g. POST /inventory/reservations/sweep"]
    Clock -. "every new Date() reads it" .-> Job
    Restore["POST /__test/restore"] -->|"reset"| Clock
```

## The named accounts

Who they are, what they hold and the state they start in is `shared/scenarios/personas.yaml`, merged
by `npm run regenerate` from `shared/scenarios/personas.root.yaml` and each module's `personas.yaml`; their
ids live in `scenarios/accounts.ts` — outside `src/` entirely, like every other scenario file, even
though `users` owns the record. Four of them are the owner and the ordinary customer, plus one per
tenant role worth trying on its own.

Their logins, roles and starting state (`admin`, `user`, `editor`, `moderator`) are entries of
`accounts` in `shared/scenarios/personas.yaml`.

Several scenario files need a piece of them: `users` seeds the accounts, `account` seeds the address
book an order ships to, `wishlist` seeds a row belonging to a person, and `flows/shop-history.ts`
signs each of them in. Reaching into `@modules/users` for that would buy a `src/`-crossing import
for what is otherwise pure data. Repeating the ids in each of those files is worse in the other
direction: a drift is a dangling reference nothing catches until a demo renders an empty page.

Note what is deliberately **not** shared: the account records. A sibling gets the handle it needs to
name a person without taking on the shape of a user.

::: warning Two things not to change
**The credentials must stay fixed.** A human reads them off a page and types them into a login form,
and the paired frontend's e2e reads them from the scenario description. Everything else about the
dataset can move; these are the part a person types. Each password is overridable —
`NODE_SEED_ADMIN_PASSWORD` for the owner, `NODE_SEED_USER_PASSWORD`, `NODE_SEED_EDITOR_PASSWORD`,
`NODE_SEED_MODERATOR_PASSWORD`, and one per persona and staff account (below).

Every staff login also carries an authenticator app (a staff role grants nothing without one), all
armed with the same `NODE_SEED_STAFF_TOTP_SECRET`. The login asks a code on top of the password; the
scenario description publishes the secret beside each staff login as `totpSecret`, so a journey
computes the code instead of keeping a copy.

**The password is stored plaintext on purpose.** `userSchema`'s pre-save hook hashes it on the way
in, so a hash written there would drift from that hook and lose its plaintext. It never reaches a
response — `password` is `select: false` and the user transform omits it — which is why
`scenarios/subjects.ts` and `@scenarios/accounts` state these credentials as literals rather than
reading them back off a serialized user.
:::

## The persona accounts

Five more customers, each in one state a journey starts from. They are written straight to the
collection (`scenarios/users.ts`), because reaching the state through the API needs a mail or a
code the seeder never reads. Each password is `NODE_SEED_<NAME>_PASSWORD`.

Their logins, roles and starting state (`unverified`, `twoFactor`, `pendingEmail`, `banned`,
`secondUser`) are entries of `accounts` in `shared/scenarios/personas.yaml`.

The banned persona is separate from `marcus`, whom the shop flow bans through the API so the audit
trail records it. The persona exists so `blank` carries one too.

## The staff accounts

Four more logins, each holding exactly one role. Three are tenant roles (the warehouse is the
shop module's own account, in `src/modules/shop/personas.yaml`, with its id in `scenarios/shop.ts`); the operator holds a
platform role only, with no tenant membership, so it holds none of a tenant's keys. Each password is
`NODE_SEED_<NAME>_PASSWORD`.

Their logins, roles and starting state (`manager`, `warehouse`, `support`, `operator`) are entries of
`accounts` in `shared/scenarios/personas.yaml`.

None of them keeps an address book of its own seeding: staff and administrators do not shop, so
no persona above needs a billing address to check out. The second customer a two-customer journey
needs is `secondUser`, whose book holds one default entry. The orders in the dataset all belong to the
customer base; the operator, the staff and the owner own none.

## How a scenario is built

A scenario has two halves. The rows a shop starts with are SEEDED — the catalogue, the languages,
the accounts, the address book. Everything a shop ACCUMULATES is produced by using it: the flow
runner signs each account in and drives the real endpoints, so every order carries the payment,
stock movements, reservation, shipment and audit entries the application itself wrote.

```mermaid
flowchart LR
    Boot["demo boot"] --> Seed["seed the catalogue<br/>onHand: 0"]
    Seed --> Flows["drive the flows over HTTP<br/>receipts, checkouts, payments,<br/>shipping, refunds, admin edits"]
    Flows --> Backdate["backdate each order<br/>and its whole trail"]
    Backdate --> Copy["copy every collection<br/>into memory"]
    Copy --> Listen["listen on NODE_PORT"]
    Restore["POST /__test/restore"] --> Empty["empty every collection"]
    Empty --> Insert["insertMany the copy"]
    Copy -. "the same copy" .-> Insert
```

Why once, and why a copy:

- **A flow is not idempotent.** Checking out twice makes two orders. Running the flows per restore
  would grow the shop every time a spec started.
- **A restore has to be cheap.** Replaying rows skips the password hashing a reseed
  pays for and the three hundred requests the flows make. A `shop` restore is around 10 ms.
- **The copy holds no spent code.** The owner's boot sign-in spends an authenticator step; the flow
  gives it back before the copy, or the first admin login in that half-minute would be a replay.
- **The flows need a listening app.** They get a throwaway loopback listener of their own
  (`scenarios/flows/loopback.ts`), opened before `NODE_PORT` is bound and closed after — so the
  readiness probe never sees a shop halfway through its own history.
- **The flows solve no challenge.** A script cannot, so the human-challenge provider is switched to
  `none` while they run (`scenarios/support/no-human-challenge.ts`) and restored after. A backend
  booted with `NODE_ANTIBOT_PROVIDER=altcha` (the frontend's antibot run) still serves the provider:
  the build is over before it listens.

The same `buildScenario` runs behind `npm run scenario:apply` against a real database, which boots
the application in-process for exactly this reason. It skips a database that already holds
data unless `--reset` is given: seeding on top of a shop that already has a past would give it a
second one. A `running` note is the exception (it rebuilds), and `leases` rows and the note itself
do not count as data. A database holding only a `done` note is skipped, never seeded: the note says a seed ran. What it does with each starting state is in the table below, and the seed note's rules follow it.

| The database holds                            | `scenario:apply`     | `scenario:apply:reset`  |
| --------------------------------------------- | -------------------- | ----------------------- |
| nothing                                       | seeds the scenario   | seeds the scenario      |
| rows from a finished seed (note `done`)       | skips, logs, exits 0 | empties it, seeds again |
| a seed that died (note `running`)             | empties it, seeds    | empties it, seeds again |
| other rows, even one stray document           | skips, logs, exits 0 | empties it, seeds again |
| `NODE_ENV` other than `development` or `test` | refuses, exits 1     | refuses, exits 1        |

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

`blank` is the third named scenario, beside `shop` and `furnished` (see below) — harness
infrastructure only (the access model, the named accounts, the fallback locale), no catalogue and no
history to drive. It is for a behaviour e2e spec that CREATES what it then asserts on, rather than reading a furnished shop's own rows: `npm
run scenario:apply -- blank` seeds it against a real database exactly like `shop` does, and
`{ "scenario": "blank" }` on `POST /__test/restore` selects it here.

### The scenario registries are generated

Nothing central lists the shop. Each file declares what it is, and `npm run regenerate`
(a step of `npm run regenerate`, held by `npm run check`) collects them:

| File                                             | Export             | Collected into                                         |
| ------------------------------------------------ | ------------------ | ------------------------------------------------------ |
| `scenarios/<module>.ts`                          | `moduleFixture`    | `moduleFixtureTable` in `module-fixtures.generated.ts` |
| `scenarios/<name>.scenario.ts`                   | `scenario`         | `scenarioFixtures` in `scenarios.generated.ts`         |
| `scenarios/support/doubles/<module>/register.ts` | `registerDouble`   | `registerModuleDoubles` in `modules.generated.ts`      |
| `scenarios/support/doubles/<module>/levers.ts`   | `installLever`     | `installModuleLevers` in `levers.generated.ts`         |
| `scenarios/values/<module>.ts`                   | `collectionValues` | scanned by the client-collections bundler              |

```mermaid
flowchart LR
    Strip["deleting a module<br/>deletes files only"] --> Gone["scenarios/shop.scenario.ts<br/>scenarios/products.ts<br/>scenarios/values/products.ts ..."]
    Gone --> Gen["npm run regenerate"]
    Gen --> Reg["module-fixtures.generated.ts<br/>scenarios.generated.ts<br/>modules.generated.ts<br/>levers.generated.ts"]
    Reg --> Index["scenarios/index.ts<br/>SCENARIOS = shop? + furnished + blank"]
    Index --> Default["DEFAULT_SCENARIO<br/>shop, else furnished, else blank"]
```

So a removal only deletes. `DEFAULT_SCENARIO` is derived: `shop` while a `shop` scenario is
registered, then `furnished`, then `blank`, because a default that names a scenario that no longer
exists would be a lie. `furnished` is `shop`'s seed without its history: the access model and every
present module's fixtures, so the fallback default always seeds every present module's fixtures
(the `notes` rows and the webhook subscription included). `shop` seeds through it and then drives
its own history. A scenario that backdates what it wrote does so inside its own `drive`, so the
registry knows nothing about orders.

### Row ids are not literals

Products, languages and accounts keep pinned ids — `scenarios/subjects.ts` holds the two
core accounts, and a module's own rows are pinned beside its fixtures
(`scenarios/product-ids.ts`). Orders, payments and shipments do not: they are minted when the flows run. Ask
`GET /__test/scenario` for them by guarantee name, or chain a list request. Each module declares
the names it promises in its own `module.ts` (`AppModule.scenario`), and
`tests/integration/scenarios/shop.test.ts` builds the whole scenario for real and holds the two
lists equal in both directions.

## The live entry

`npm run e2e:live` (`scenarios/run-live.ts`) is the demo's reset on top of the real stack: real Mongo,
Redis and RabbitMQ, the mail going out by SMTP, a worker (`e2e:worker`) beside it. It exists so the
frontend's live run resets with one request instead of a process that boots the app and drives the
shop's history again for every spec.

It boots like `src/main.ts` and mounts the same control surface through the same extension as `npm run demo`
(`scenarios/support/demo.ts`). It differs in what it keeps and what it adds:

| Thing                | In the live entry                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Guards               | Refuses to start unless `NODE_ENV` is `development` or `test`, `NODE_E2E_RUN` is set and `NODE_HOST` is a loopback address: the routes have no login (`scenarios/support/live-guards.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| The build            | Once, before it listens. Waits until every work and retry queue is empty, no job is held by a worker and no outbox row is pending (held jobs are counted through the RabbitMQ management API, `E2E_RABBITMQ_MANAGEMENT_URL`, twice and 20 s apart because its counts lag, most on the quorum work queues), so the snapshot holds nothing a worker will still rewrite. With no worker beside it the boot fails after two minutes; with the API unreachable or unset it refuses to boot                                                                                                                                         |
| A restore            | Empties every work, retry and dead-letter queue, waits until no worker holds a job, writes the rows back, then clears the limiter counters in Redis (and in memory), the cache and the locale overlay. About 0.1 s on a laptop. An unreachable management API answers 503, never a guess. **Known window (~10 s):** the API's counts lag by its statistics interval (5 s by default; a delivery shows within two ticks), so a job a worker took less than ~10 s before a restore reads as not held, and its mail or row can appear after the restore. Accepted: closing it needs the worker to report its own in-flight count |
| `GET /__test/emails` | Not mounted: the mail goes to SMTP and a spec reads Mailpit. `/__test/clock` answers 501: there is no movable clock                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Rate limits          | Raised for the build, except the budgets a live spec reads for real (`LIVE_SPEC_BUDGETS` in `scenarios/rate-limits.ts`, with the specs that need each)                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

```mermaid
flowchart LR
    Boot["boot"] --> Build["build the shop<br/>(HTTP flows)"] --> Quiet["wait: queues + outbox empty"] --> Snap["snapshot"] --> Listen["listen"]
    Restore["POST /__test/restore"] --> Purge["purge every queue"] --> Write["write the snapshot back"] --> Clear["clear Redis counters, cache"]
```

The antibot run keeps `scenario:apply:reset` as its reset: its backend boots with a login budget of 6,
which the build inside the process could not run under.

### The s3 rig

The live run keeps images on the local driver: the backend runs on the host, with no bucket and no edge. The
compose stack's image path (Garage, then the edge on the API's port) has its own proof, and
`docker/e2e-media-rig.sh` runs the frontend's image specs against that same path:

```sh
bash docker/e2e-media-rig.sh     # the five image specs; E2E_SPEC=<glob> picks others
```

It starts Garage, carries the fixture images in (`db:sync-media`), puts `docker/proxy/edge.dev.Caddyfile` on
`127.0.0.1:3000` and the backend (`e2e:live`, `NODE_MEDIA_DRIVER=s3`, plus the two workers) on `3001`. The
frontend's reset goes through the edge too. Before the specs it checks that a seed image comes through the
edge byte for byte and from the bucket, and that the host's LAN address refuses the edge.

Use it when a change touches the image store, the edge, the bucket or an image URL. It takes the live
stack's ports, so run it alone. Its containers are `boilerplate-e2e-*`, labelled `crew=boilerplate`, and
removed on exit.

## What it deliberately is not

- **Not the full stack.** Cache and queue run `disabled`, so invalidation behaviour and the queue-backed email/PDF paths are not exercised. That is the live profile's job — the frontend's `test:e2e:live` against `compose:restart`, which its CI requires on every PR. [The live entry](#the-live-entry) is how it resets.
- **Not persistent, by default.** A fresh world per process is what makes the default shape a test fixture — the compose stack's database is the other half of that story, in [Which database am I looking at?](run-locally.md#which-database-am-i-looking-at). Pointing `NODE_TEST_MONGO_URI` at a compose Mongo trades that for a shop that survives a restart — the same trade `scenario:apply` against the compose stack makes — at the cost of every instance sharing one `demo` database rather than each owning its own; do not run several this way at once. A deployed backend never mounts `/__test/*`: only the `scenarios/` entries do (`npm run demo`, `npm run e2e:live`). `scenario:apply --describe-to=<file>` writes the same JSON `GET /__test/scenario` serves, for the runs that reset by command.
- **Not a mock.** Nothing here imitates anything: same routes, same validators, same serializers, same visibility rules as production. When a demo-profile answer surprises you, believe it — that is the API.

## Read next

- [Getting Started](./run-locally.md#which-database-am-i-looking-at)
- [Test doubles](./test-doubles.md)
- [Flow runner](./flow-runner.md)
