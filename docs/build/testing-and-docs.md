---
type: concept
audience: [developer]
---

# Testing & Docs

The map of every test layer: what each one answers and where its page is.

This page is the map. Each layer has its own detail page — code, tools, patterns, file map and a diagram — linked from the table below and from "Read next" at the bottom of every one of them, so you can start anywhere and always find your way back here.

## The layers, end to end

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 50, 'rankSpacing': 60}}}%%
flowchart TB
    Unit["Unit\nJest, no database\ndomain rules · presenters · middlewares"]
    Property["Property\nfast-check\nfor EVERY input, not one"]
    Integration["Integration\nsupertest(app)\nrouting · middleware wiring"]
    Concurrency["Concurrency\nN requests at once\nraces the serial suite cannot see"]
    ContractResponse["Contract — Response Shape\norval Zod schemas\nvs openapi.yaml"]
    ContractRequest["Contract — Request Data\nzod-derived generation\nvs openapi.yaml"]
    Fuzz["Fuzzing\nspec walk + fast-check\nendpoints nobody tested"]
    Mutation["Mutation\nStryker\nchecks the checkers"]
    LiveFE["Frontend's Live E2E\n(paired repo)"]

    Unit --> Integration
    Property -.same layer as.-> Unit
    Integration --> Concurrency
    Integration --> ContractResponse
    Integration --> ContractRequest
    ContractResponse --> Fuzz
    Mutation -.mutates.-> Unit
    ContractResponse -.target of.-> LiveFE

    classDef fast fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef http fill:#ddd6fe,stroke:#7c3aed,color:#111827;
    classDef meta fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef ext fill:#fef3c7,stroke:#d97706,color:#111827;
    class Unit,Property fast;
    class Integration,Concurrency,ContractResponse,ContractRequest,Fuzz http;
    class Mutation meta;
    class LiveFE ext;
```

| Layer                     | Question it answers                                                                                 | Tool(s)                                  | Command                                      | Detail page                                                  | When                                                                     |
| ------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------- | -------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Unit                      | Is this unit's logic right?                                                                         | Jest, no database                        | `npm run test:unit`                          | [Unit Testing](./unit-testing.md)                            | Every push and PR (`ci.yml`)                                             |
| Integration               | Are the units actually wired together?                                                              | Jest + supertest                         | `npm run test:integration`                   | [Integration Testing](./integration-testing.md)              | Every push and PR                                                        |
| Contract — Response Shape | Does the wire response match `openapi.yaml`, exactly?                                               | orval strict Zod schemas                 | `npm run test:contract`                      | [Contract Testing](./contract-testing.md)                    | Every push and PR                                                        |
| Contract — Request Data   | Does the API accept every payload the contract declares legal, and reject what it declares illegal? | A zod-v4 AST walker + seeded PRNG        | `npm run test:contract` (same suite)         | [Contract-Derived Request Data](./contract-request-data.md)  | Every push and PR                                                        |
| Property                  | Does the rule hold for _every_ input, not just the ones someone thought of?                         | fast-check                               | `npm run test:unit` (same suite)             | [Property Testing](./property-testing.md)                    | Every push and PR (with unit)                                            |
| Concurrency               | Does it still hold when N requests arrive at once?                                                  | supertest + `Promise.allSettled`         | `npm run test:integration` (same)            | [Concurrency Testing](./concurrency-testing.md)              | Every push and PR (with integration)                                     |
| Fuzzing                   | Does any spec-valid request produce a 5xx or an undocumented response — on ANY endpoint?            | spec walk + fast-check                   | `npm run test:fuzz`                          | [Spec-Driven Fuzzing](./fuzz-testing.md)                     | Every push and PR; `fuzz.yml` Tue + Fri, [CI calendar](./ci-calendar.md) |
| Mutation                  | Do the tests notice when the source is wrong?                                                       | Stryker + jest-runner                    | `npm run mutation`                           | [Mutation Testing](./mutation-testing.md)                    | PR diff; monthly sweep, [CI calendar](./ci-calendar.md)                  |
| Audit                     | Does the code do what the **docs** promise, and do the tests check the spec or just the code?       | prompts in `scripts/audit/` + an LLM     | by hand, never in CI                         | [AI Auditing](./ai-auditing.md)                              | Never in CI                                                              |
| Cross-cutting             | Does a rule hold for every module at once?                                                          | Jest                                     | `npm run test:cross-cutting`                 | [Cross-cutting tests](./cross-cutting-testing.md)            | Every push and PR                                                        |
| Storage                   | Does the S3 image store behave on a real server?                                                    | Jest + Garage                            | `npm run test:storage`                       | [Storage testing](./storage-testing.md)                      | Every push and PR (`storage` job)                                        |
| Broker                    | Does the queue adapter behave on a real RabbitMQ?                                                   | Jest + RabbitMQ                          | `npm run test:broker`                        | [Broker testing](./broker-testing.md)                        | Every push and PR (`broker` job)                                         |
| Replicas                  | Does it hold with several copies behind a proxy?                                                    | Jest + Redis                             | `npm run test:replicas`                      | [Replicas testing](./replicas-testing.md)                    | Every push and PR (`replicas` job)                                       |
| Kubernetes                | Does a rolling update lose requests on a real cluster?                                              | kind + kubectl                           | `npm run k8s:rig -- up \| drill \| down`     | [Kubernetes testing](./kubernetes-testing.md)                | `k8s-rig.yml` Tue, [CI calendar](./ci-calendar.md)                       |
| Load                      | How fast is the read path, and does it stay under its thresholds?                                   | k6                                       | `npm run bench`, k6 scripts                  | [Load testing](./load-testing.md)                            | By hand                                                                  |
| Random order              | Does a test depend on another's leftovers?                                                          | Jest `--randomize`, seeded by the commit | `npm run test:integration -- --seed=<n>`     | [Order-dependence](../reference/tests.md#order-dependence)   | Every run of the suites that shuffle                                     |
| Image scan                | What does each shipped image carry?                                                                 | Syft + Grype                             | `image-scan.yml`                             | [Image scan](./image-scan.md)                                | Friday, [CI calendar](./ci-calendar.md)                                  |
| CodeQL                    | Is there a vulnerability pattern in our code or workflows?                                          | CodeQL                                   | `codeql.yml`                                 | [CodeQL](./codeql.md)                                        | Push, PR, Friday, [CI calendar](./ci-calendar.md)                        |
| Dependency audit          | Does a production dependency have a known advisory?                                                 | npm audit                                | `npm audit --omit=dev`                       | [Dependency audit](./dependency-audit.md)                    | Push, PR, Friday, [CI calendar](./ci-calendar.md)                        |
| Dependency review         | Does this pull request add a package with a known high advisory?                                    | dependency-review-action                 | —                                            | [Dependency review](./dependency-audit.md#dependency-review) | PR                                                                       |
| Licence report            | Which packages have a licence a person must look at?                                                | `scripts/ci/licence-check.ts`            | `npx tsx scripts/ci/licence-check.ts`        | [Licence report](./dependency-audit.md#licence-report)       | Push, PR (report only)                                                   |
| Outside scan              | What does a stranger see of a deployed host?                                                        | ZAP, nmap, testssl                       | `outside-scan.yml`                           | [Outside scan](./outside-scan.md)                            | By hand, after a deploy                                                  |
| Image gates               | Does the container lane still work at all?                                                          | Docker                                   | `container-gate`, `boot`, `scaffold-measure` | [Image gates](./image-gates.md)                              | Every push and PR                                                        |
| Static gates              | Do lint, formatting and the contracts and configs hold?                                             | ESLint, Prettier, Spectral, promtool     | `npm run verify:consistency`                 | [Static gates](./static-gates.md)                            | Every push and PR                                                        |

Each layer answers a question no other layer answers — a layer that duplicates another's question is cost without coverage:

- **Unit** is fast, isolated, and never opens a database or crosses HTTP — a plain function's own logic, in and out. A repository or service test that needs a real Mongoose model to prove something honestly is [Integration](./integration-testing.md)'s job, not this layer's; Stryker reruns Unit once per mutant, and a database connection paid there is paid thousands of times over.
- **Integration** covers two different needs under one budget: a module's own repository/service tests that need a real (in-memory) Mongo, and driving the real `src/app.ts` over real HTTP to check that the right thing ran (status codes, auth gates) — not that the response body matches what's promised.
- **Contract — Response Shape** is the only layer that sees over-serialization: `openapi.yaml` declares `additionalProperties: false` on every object schema, so a field appearing on a response without being declared fails _here_, specifically — the class of bug that leaks `password`/`tokens`, exposes `_id`/`__v`, or lets a populated `product` object ride along on a cart line. The generated Zod schemas don't cover this; they validate request bodies, never responses.
- **Contract — Request Data** is the mirror gap: does the validator actually enforce what the spec promises, and does it accept everything the spec allows? Different mechanism (generation from the schema, not comparison against it), different bug class (validator drift, not over-serialization).
- **Mutation** doesn't test the app at all — it tests the _tests_: the unit, cross-cutting and integration suites ([one ruler](./mutation-testing-ruler.md#one-ruler)).

## Reading a run

The five layers answer "did it break". None answers **which module owns the break**, or **where the ninety seconds went** — the suites are organised by layer and the codebase by module, and a raw log cannot bridge the two.

`npm run test:report` does, reading the JSON `npm run test:unit:report` writes:

```
[test-report] 1754 tests in 124 suites — 1754 passed, 0 failed (100.1s of suite time)

  module           suites  tests  failed     time
  notes                13    147       0    20.9s
  (cross-cutting)      20    177       0     4.1s
```

Plus slowest suites, slowest tests, and every failure named by the module that owns it.

`scripts/testing/report-results.ts` is **kept identical in the paired frontend** — Vitest's `json` reporter emits the shape Jest's `--json` does, so one reader genuinely serves both. By convention, not by gate: the shared-file list holds only what this repo produces and the frontend consumes.

## Where test data comes from

Several things can hand you an entity, and it is reasonable to wonder whether that is too many. It is not: each answers a question the others cannot. The demo data itself has ONE home — this repo's module seeds — and the paired frontend consumes it by running this very backend (the [demo profile](./demo-profile.md)), so there is no second copy left to drift.

| Source                            | Repo | What it is for                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scenarios/<name>.ts`             | BE   | **The records themselves** — the demo records, the named accounts and whatever else a module seeds. One per module, outside `src/` entirely; tabled by `scenarios/module-fixtures.ts`'s `moduleFixtures` and walked by `scenario:apply`                                                                                                                             |
| `src/modules/<name>/factories.ts` | BE   | **Arbitrary throwaway entities** — "give me _a_ note, I do not care which, and let me override one field". The opposite need to a fixed demo dataset. `make*` builds a payload; `src/modules/<name>/tests/factories.ts` beside it adds `create*`, which persists so the model's hooks run. The same builder the demo records use, which is why the two cannot drift |
| `tests/support/contract-data.ts`  | BE   | **Payloads derived from the zod schemas**, valid and — uniquely — invalid, each violating exactly one declared constraint. The only source that can produce something the API is supposed to _reject_, which is what makes it a contract test rather than a factory                                                                                                 |

Reading it as a shape: the demo records, seeded against a real database by
`tests/integration/scenarios/furnished.test.ts` rather than published as a file — and the two
generators that exist because "some data" and "deliberately illegal data" are different questions
from "the demo data".

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 45, 'rankSpacing': 55}}}%%
flowchart TB
    subgraph one["The demo records, checked not published"]
        direction TB
        Seed["scenarios/*.ts<br/>the records, per module"]
        Seed --> Furnished["furnished.test.ts<br/>real seeders, real database"]
    end

    subgraph two["Two generators, two questions"]
        direction TB
        Factories["src/modules/*/factories.ts<br/><i>give me A note</i>"]
        ContractData["tests/support/contract-data.ts<br/><i>give me an ILLEGAL one</i>"]
    end

    classDef source fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef mapper fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef gen fill:#dcfce7,stroke:#16a34a,color:#111827;
    class Seed source;
    class Furnished mapper;
    class Factories,ContractData gen;
```

### The three questions, and why none absorbs another

- **"Give me _the_ demo data."** → `scenarios/<name>.ts`, seeded by `scenario:apply` and by `furnished.test.ts`. Not in `SHARED_FILES`, so the paired frontend keeps no copy and reads this repo's API instead. Fixed, and the one a human sees on screen. Where a module signs callers in, the frontend's login helper types that module's seeded credentials into a real form served by this repo's demo profile, so they cannot be randomised or generated.
- **"Give me _a_ note, I do not care which."** → the module's `factories.ts`. The opposite need: fresh, isolated, overridable per test, and never the demo data — 25 test files would interfere with each other if they shared rows. It is the same builder the demo records go through, so "a note" and "the demo note" cannot disagree about what a note is.
- **"Give me one the API must _reject_."** → `contract-data.ts`. Derived from the zod schemas so each payload violates exactly one declared constraint. Nothing else here can produce something deliberately illegal, which is the difference between a contract test and a factory.
  Merging any two would mean one of those questions stops being asked. The one merge worth doing — the demo dataset, once written out by hand on both sides — is the one already done: it has a single home here.

## What each layer can and cannot catch

| Failure                                                               | Caught by                                                   |
| --------------------------------------------------------------------- | ----------------------------------------------------------- |
| Business-logic error in a service/repository/model                    | [Unit Testing](./unit-testing.md)                           |
| Wrong middleware mounted, or a route unreachable                      | [Integration Testing](./integration-testing.md)             |
| A response leaks an undeclared field, or omits a declared one         | [Contract Testing](./contract-testing.md)                   |
| A validator rejects a payload its own contract declares legal         | [Contract-Derived Request Data](./contract-request-data.md) |
| A validator accepts a payload its own contract declares illegal       | [Contract-Derived Request Data](./contract-request-data.md) |
| A rule that holds for the tested inputs but not for all of them       | [Property Testing](./property-testing.md)                   |
| A race: two requests interleaving into a state neither would produce  | [Concurrency Testing](./concurrency-testing.md)             |
| A 5xx or undocumented response on an endpoint nobody wrote a test for | [Spec-Driven Fuzzing](./fuzz-testing.md)                    |
| A test that asserts nothing                                           | [Mutation Testing](./mutation-testing.md)                   |
| A test that asserts what the code does, not what the spec says        | [AI Auditing](./ai-auditing.md)                             |
| A documented rule with no test at all                                 | [AI Auditing](./ai-auditing.md)                             |
| A change here that breaks the real frontend                           | the frontend's e2e suites — see below                       |

## Being the target of the frontend's e2e suites

The paired `boilerplate-vue-frontend` repo carries no mock of this API. Its Cypress suite runs against this backend in two profiles, and every change here answers to both:

- **The demo profile — every frontend e2e run.** The frontend's shard runner boots this repo's `npm run demo` once per shard (see [Demo profile](./demo-profile.md)); in CI the `frontend-e2e` job runs it (where a tier carries more specs it is split into slices, one per runner, each told its slice by `E2E_SLICE`): the real routes, validators and serializers against an in-memory database seeded from `scenarios/<name>.ts`, reset between specs through `POST /__test/restore`. Response validation on the frontend side parses every answer through the OpenAPI-derived schemas, so a contract violation here is a hard failure there.
- **The live profile — the frontend's PR gate and nightly.** `npm run test:e2e:live` runs the same specs against the fully-composed stack (`compose:restart`, then `host -- e2e:live`, which builds the demo at boot), with `POST /__test/restore` on `npm run e2e:live` between specs. This is the one that also exercises what the demo profile deliberately disables: the real cache, the real broker, and, where a module signs callers in with a cookie, that cookie over a real network. The frontend's CI requires it on every PR, and its nightly answers whether `main` here still agrees with `main` there.

The practical implication for changes in this repo: an edit to a module's `scenarios/<name>.ts`, a controller or `openapi.yaml` is exercised by the frontend's suites on their very next run — there is no mock in between to keep an old answer alive. Boot sequences and rationale live in the frontend repo: `boilerplate-vue-frontend/docs/build/demo-profile.md` (demo) and `boilerplate-vue-frontend/docs/build/live-e2e.md` (live).

## The suites

Suite and test counts and wall-clock times are not recorded here: they go stale with every change,
and a number that is wrong is worse than none. Run the command to see them; the paired frontend's
Cypress runs are an order of magnitude slower than these, because they drive a real browser.

A `setupTestDb()`-calling spec lives in that module's own `tests/integration/`, never its
`tests/unit/` — the placement rule every module follows.

The commands, what each answers and whether it gates are one table, in [Testing quickstart](./testing-quickstart.md#every-command-and-when-to-reach-for-it). `npm test` runs `test:unit`, `test:cross-cutting`, `test:integration`, `test:contract` and `test:fuzz`, in that order; `npm run mutation:full` is the whole scope, sharded and monthly in CI, see [Mutation Testing](./mutation-testing.md).

The mutation run's swc transform skips type-checking, which `npm run ts-check` does once for the
whole project anyway, so the same tests run markedly faster there. See `jest.config.mutation.js`.

**`--runInBand` on some of these suites is worth re-examining.** It serialises test FILES, and the
justification recorded in [Concurrency Testing](./concurrency-testing.md) — that parallel workers
would share one in-memory Mongo — no longer describes the setup: `tests/support/global-setup.ts`
starts one server and `database.ts` gives each file its own DATABASE on it, so files are already
isolated from one another. Worth measuring before changing, not assuming.

## When each gate runs

- The pre-commit hook: lint-staged fixes eslint and prettier on the staged files and stages the fixes
  into the same commit, then `complete:light:gates`, then `test:staged`.
- The pre-merge-commit hook: the same script, run on a conflict-free merge, which git does not send
  through `pre-commit`. It costs what a commit costs, and on a merge `test:staged` runs every
  integration, contract and fuzz file the merge brings in. Git builds the merge tree before the hook
  runs, so fixes the gate stages would miss the merge commit: the hook refuses when they appear, and
  `git commit --no-edit` (which runs `pre-commit`) concludes the merge with them. A merge that needed
  fixes pays the gate twice. A merge with conflicts ends in `git commit`, which runs `pre-commit`
  itself.
- A lane merges on `npm run complete:light:fix`: whole-tree fixers, the strict checks, then
  `complete:light:gates`. Commit whatever its fixers changed before merging.
- The full `npm run complete:fix` (no live e2e, no mutation) runs only on the user's yes, each time.
  CI on push is authoritative.

## Quality tools

| Tool                                                                                            | Why it is here                                                                                                                                           |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Jest](https://jestjs.io/) (+ [ts-jest](https://kulshekhar.github.io/ts-jest/))                 | Runner for unit, integration and both contract layers                                                                                                    |
| [mongodb-memory-server](https://nodkz.github.io/mongodb-memory-server/)                         | In-memory MongoDB — used by the integration layer and both contract layers via `setupTestDb()`; `tests/unit` never opens one                             |
| [supertest](https://github.com/ladjs/supertest)                                                 | Drives `src/app.ts` over real HTTP without binding a port                                                                                                |
| [orval](https://orval.dev/)                                                                     | Generates the strict, per-status Zod schemas real responses are validated against — see [Contract Testing](./contract-testing.md)                        |
| A hand-rolled zod-v4 AST walker (`tests/support/contract-data.ts`)                              | Generates request payloads _from_ `openapi.yaml`-derived schemas — see [Contract-Derived Request Data](./contract-request-data.md) for why not a library |
| [Stryker](https://stryker-mutator.io/)                                                          | Mutation testing — checks the tests work                                                                                                                 |
| [ESLint](https://eslint.org/)                                                                   | Code consistency and correctness checks                                                                                                                  |
| [Prettier](https://prettier.io/)                                                                | Predictable formatting                                                                                                                                   |
| [VitePress](https://vitepress.dev/)                                                             | Documentation site + offline local search                                                                                                                |
| [Mermaid](https://mermaid.js.org/), drawn by our own `docs/.vitepress/theme/MermaidDiagram.vue` | ADHD-friendly visual diagrams                                                                                                                            |

Why our own component: `vitepress-plugin-mermaid` has been unmaintained since 2024-09 and patches VitePress internals; the one maintained alternative has a single maintainer, licence churn and a second zoom toolbar.

## Maintenance flow

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 45, 'rankSpacing': 60}}}%%
flowchart LR
    Change[Code or docs change] --> Build[npm run ts-check + lint]
    Build --> Test[npm run test]
    Test --> Docs[npm run docs:build]
    Docs --> Review[Review + keep docs linked]

    classDef work fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef checks fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef finish fill:#ede9fe,stroke:#7c3aed,color:#111827;
    class Change work;
    class Build,Test,Docs checks;
    class Review finish;
```

`npm run test` runs `test:unit`, `test:cross-cutting`, `test:integration`, `test:contract` and `test:fuzz` (a small pass; the deep one runs on Tuesday and Friday). Mutation testing runs separately — diff-scoped on every PR, whole-repo monthly; see its own page for why.

## Documentation rule of thumb

The house style is [Documentation style](documentation-style.md).

## External references

- [Jest matchers](https://jestjs.io/docs/expect) — assertion reference for writing new tests
- [Mermaid diagram syntax](https://mermaid.js.org/intro/syntax-reference.html) — needed when adding new diagrams to these docs

## Where the rest went

The long sections moved to sub-pages; each heading below keeps its old link target.

## Read next

- [Testing: gate or hunter, and what is deliberately not done](./testing-and-docs-not-done.md)

- [Unit Testing](./unit-testing.md)
- [Integration Testing](./integration-testing.md)
- [Contract Testing](./contract-testing.md)
- [Contract-Derived Request Data](./contract-request-data.md)
- [Property Testing](./property-testing.md) — generation over enumeration, for pure functions
- [Concurrency Testing](./concurrency-testing.md) — the four races and the patterns behind them
- [Spec-Driven Fuzzing](./fuzz-testing.md) — the endpoints nobody wrote a test for
- [Mutation Testing](./mutation-testing.md)
- [AI Auditing](./ai-auditing.md) — the prose↔code gap no deterministic tool can reach
- [Theory](../understand/start.md)
- [API](api-contracts.md)
- Root file `AI_README.md` for agent-focused repo context <!-- doc-paths:ignore -->
