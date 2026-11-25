---
type: task
audience: [developer]
---

# Testing — Quick Start

Everything you can run, what each answers, and what it costs. Start here; the pages linked from
each row go deeper.

## Before you start

- `npm install` has run.
- No database to start: the suites bring their own in-memory Mongo.

## Steps {#the-30-second-version}

```bash
npx jest --runInBand -- src/modules/products   # one module, every layer it owns, seconds
npm run test:unit                             # every unit test
npm run test:report                           # WHERE the time and the failures are, per module
npm run complete                              # the whole gate, exactly as CI runs it (about 10 minutes)
```

If you change one module, the first line is the loop you want. If a build went red and you want to
know _which domain_, the third line is the one.

## Every command, and when to reach for it

| Command                            | Answers                                                                                               | Time      | Gate?                |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- | --------- | -------------------- |
| `npx jest --runInBand <path>`      | Did I break the module I'm editing?                                                                   | seconds   | —                    |
| `test:unit`                        | Did I break a unit anywhere?                                                                          | ~15s      | ✅                   |
| `test:cross-cutting`               | Do the architectural rules still hold?                                                                | ~4s       | ✅                   |
| `test:integration`                 | Does it work against a real (in-memory) Mongo?                                                        | ~14s      | ✅                   |
| `test:contract`                    | Does the API match `openapi.yaml`, including what it must reject?                                     | ~50s      | ✅                   |
| `test:contract:cookie`             | The same suite with `NODE_SESSION_MODE=cookie` (CI runs both)                                         | ~50s      | ✅                   |
| `test:journeys:cookie`             | The journeys under `tests/integration/journeys/` in cookie mode (jwt mode runs in `test:integration`) | ~10s      | ✅                   |
| `test:fuzz`                        | Do the rules hold for inputs nobody thought of?                                                       | ~32s      | ✅                   |
| `test:unit:report` + `test:report` | Which module owns the failure, and where did the time go?                                             | +1s       | ✅ (prints in CI)    |
| `test:prism`                       | Does the spec's own example server answer?                                                            | ~5s       | ❌ `complete:manual` |
| `mutation`                         | Do the tests **notice** when the source is wrong?                                                     | minutes   | ❌ every PR (diff)   |
| `bench hit [path]`                 | How fast is one endpoint?                                                                             | 30s each  | ❌ by hand           |
| `bench browse\|checkout`           | Does it hold up under ramping load, with a verdict?                                                   | ~70s each | ❌ by hand           |
| `complete`                         | All of the gate, in CI's order                                                                        | ~10 min   | —                    |

## Running one thing

**One module, every layer it owns** — the path is the filter, and `--runInBand` is why this is a
script rather than something you type: the contract and integration suites share a database and
must not run concurrently.

```bash
npx jest --runInBand -- src/modules/products      # every suite the module owns (31 test files)
npx jest --runInBand -- src/modules/orders/tests/unit
```

**Watch mode** — jest's own flag, no script needed:

```bash
npx jest --watch src/modules/products
```

**Only what your diff touched** — works, with one caveat worth knowing:

```bash
npx jest --onlyChanged --runInBand
```

Keep `--runInBand`. Without it, `--onlyChanged` will happily pull integration and contract suites
into a parallel run, which every script here deliberately avoids — and the failures that produces
look like real bugs.

## Reading a failure

`npm run test:report` reads the JSON a run wrote and answers the two questions a raw log cannot:

```
[test-report] 1754 tests in 124 suites — 1754 passed, 0 failed (100.1s of suite time)

  module           suites  tests  failed     time
  account              13    147       0    20.9s
  orders               12    121       0    18.3s
  products              7     72       0     2.7s
  (cross-cutting)      20    177       0     4.1s

  slowest suites
     10.4s  src/modules/cart/tests/unit/service.test.ts

  failures
  ✖ [orders] orderService.cancel releases the hold
      src/modules/orders/tests/unit/service-crud.test.ts
      Error: expected 2 to be 3
```

It needs a JSON report to read, which `test:unit:report` produces.

The same script exists in the paired frontend, sharing this machinery because Vitest's `json`
reporter emits the shape Jest's `--json` does — though the two copies have since picked up their
own repo-specific differences, and nothing but `diff`, by hand, keeps them in step.

### Why the report reads JSON, and why per module {#why-the-report-reads-json}

`scripts/testing/report-results.ts` is shared with the paired frontend: Vitest's `json` reporter
emits the same shape Jest's `--json` does, a `testResults[]` of files each with
`assertionResults[]`, so one reader serves both. It is not in `SHARED_FILES`, so nothing enforces
that the two copies match; `diff` is the tool, by hand, when you change one.

**JSON, not JUnit.** JUnit is what CI dashboards read, and it would need `jest-junit` on the
backend (Jest has no built-in emitter). JSON needs nothing on either side and carries more:
per-assertion durations, ancestor titles, full failure messages. If PR-line annotations are ever
wanted, ADD a JUnit reporter beside this one rather than replacing it.

**Per module.** Every other instrument is layer-shaped (`test:unit`, `test:contract`, the CI jobs,
the mutation baseline's file list), which suits running things and not reading them. A module is
deletable, yet nothing could say what a module's tests cost or which module owned a red build.
Bucketing by path is the cheapest fix and changes nothing about how tests run.

## The five test layers

Each answers something the others structurally cannot:

| Layer             | Data source                                               | Catches                                                        |
| ----------------- | --------------------------------------------------------- | -------------------------------------------------------------- |
| **unit**          | `factories.ts`, mocked repositories                       | logic errors in one function                                   |
| **cross-cutting** | the module registry itself                                | a module breaking an architectural rule                        |
| **integration**   | real in-memory Mongo via `tests/support/setup-test-db.ts` | anything the ORM or an index does differently than you assumed |
| **contract**      | a Zod-walked request fuzzer + orval's strict response Zod | the API drifting from `openapi.yaml`, in either direction      |
| **fuzz**          | fast-check                                                | a rule that holds for your examples and not in general         |

## Pointing the suite at a real Mongo, Redis or RabbitMQ

Three variables, all optional, all honoured the same way — an external address wins when set,
otherwise the suite starts its own:

| Variable                 | Unset (default)                                           | Set                                                                                   |
| ------------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `NODE_TEST_MONGO_URI`    | an in-process `mongod` per run (`mongodb-memory-server`)  | that Mongo (an external one; no CI job or compose file sets it)                       |
| `NODE_TEST_REDIS_URL`    | `test:replicas` starts and stops its own Redis container  | that Redis                                                                            |
| `NODE_TEST_RABBITMQ_URL` | `test:broker` starts and stops its own RabbitMQ container | that broker (needs the management plugin) — see [Broker Testing](./broker-testing.md) |

See `scenarios/support/ephemeral-mongo.ts` and `tests/replicas/support/redis.ts` for the
resolvers — Mongo's fallback shape differs from Redis's because it has an in-process option
(`mongodb-memory-server`) and Redis does not. The external-URI path
(`NODE_TEST_MONGO_URI`) is no longer run end to end: CI never sets it. See
[Docker & Podman](./docker-and-podman.md#running-the-gate-in-a-container) for the hermetic gate.

## Performance

Two tools, deliberately:

```bash
npm run bench            # k6: one endpoint, flat load, reports numbers
npm run bench browse     # k6: ramping load, several endpoints, PASSES OR FAILS
npm run bench checkout   # the write path — login, cart, checkout under contention
```

`bench` (the `hit` script) tells you how fast something is. `bench browse` tells you whether it is fast **enough**,
because it carries thresholds. Neither is in the gate: load results depend on the machine, and a
noisy gate is a disabled gate.

**The thresholds in `tests/load/*.js` are placeholders.** Seed real ones by measuring first — start the
app, run `npm run bench`, read the p95, and set the threshold to roughly 1.4× it. The job of a
threshold is to catch a regression, not to express an ambition; leave headroom or it fires on an
unlucky afternoon and everyone learns to ignore it.

`bench checkout` **writes** — it creates orders and moves stock. Point it at a throwaway
database and `npm run scenario:apply:reset` afterwards.

## Read next

- [Testing & Docs](./testing-and-docs.md) — the layers and the data behind them
- [Package Scripts](../reference/package-scripts.md) — every script, annotated
- [Mutation Testing](./mutation-testing.md)
- [MongoDB & Mongoose](../understand/mongodb-mongoose.md) — where the demo data comes from
- [Docker & Podman](./docker-and-podman.md#running-the-gate-in-a-container) — running this whole gate inside the image
