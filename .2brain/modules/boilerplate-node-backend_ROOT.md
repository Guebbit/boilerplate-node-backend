---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: / (repository root)
files: 83
updated: 2026-12-29T05:36:46.180180+00:00
---

# / (repository root)

## Purpose

The repository root holds everything around the application code. That covers the project docs, the package manifest and its npm scripts, the Docker Compose stacks, and the lint, test, mutation and code-generation configs. It also holds the test support code under `tests/`. The project is an Express 5 + TypeScript + Mongoose REST API (`boilerplate-node-api-mongodb-mongoose`, AGPL-3.0-or-later). The code is contract-first, driven by `openapi.yaml`, and runs from `src/main.ts` through `tsx`.

## Key parts

- **Docs and house rules**
  - `README.md` is the overview.
  - `ARCHITECTURE.md` is a map for first-time readers.
  - `CLAUDE.md` holds the house rules (stage: pre-release).
  - `CONTRIBUTING.md` points to `CLAUDE.md` and `docs/`.
  - `INSTALL.md` lists what you need from outside the code: an account, a key, a domain.
  - `SECURITY.md` explains how to report vulnerabilities.
- **Build, scripts and codegen**
  - `package.json` declares the dependencies and a large set of npm scripts. They cover development, code generation, linting, contract validation, tests, database setup, Docker/Compose operations, docs and CI-style gates.
  - `orval.config.ts` generates typed models and Zod validators from `openapi.yaml`. No HTTP client is generated.
- **Docker Compose stacks**
  - `compose.yaml` is the shared base and is never run alone.
  - `compose.override.yaml` is the dev stack (`app`, `cron` and their stores, with hot reload).
  - `compose.production.yaml` is production. It runs the `runtime` image, includes a `setup` service for `deploy:setup`, and serves one client per `COMPOSE_PROJECT_NAME`.
  - `compose.backup-server.yaml` is a dormant stack that stores restic backups for all clients.
- **Quality tooling**
  - `eslint.config.ts` is the ESLint flat config.
  - `knip.config.ts` feeds the `code-shape` audit with unused-code candidates.
  - `stryker.json` configures mutation testing. Mutation score is the test-quality metric, and coverage is not measured.
- **Jest configs**
  - `jest.config.js` is the unit-test base.
  - The variants extend it for specific suites: `.broker` (RabbitMQ), `.replicas` (several real app copies), `.storage` (Garage/S3) and `.mutation` (swc, one worker, for Stryker).
- **`tests/` support code**
  - `tests/support/` holds shared helpers. These include:
    - `api.ts`, a supertest client for the app.
    - `body-of.ts`, which parses responses with the contract's per-status schemas.
    - `callers.ts`, role-based callers.
    - `cases.ts`, a YAML cases harness shared with a PHP twin backend.
    - `contract*.ts`, which check every response against `openapi.yaml` and generate payloads from the schemas.
    - `container-engine.ts` and `compose-image.ts`, which start throwaway containers using the image pinned in the compose files.
  - `tests/broker/support/` has the RabbitMQ and held-SMTP fakes.
  - `tests/replicas/support/` has the multi-copy harness, a round-robin proxy, a client and Redis.
  - `tests/storage/support/garage.ts` starts a throwaway Garage container.
  - `tests/load/` has k6 scripts: `hit.js` is a quick benchmark without thresholds, and `browse.js` enforces thresholds.

## How it connects

- The root configs reach into `src/`, which contains the app. The `src/` modules include `app`, `kernel`, `modules/notes`, `modules/admin-key` and `infrastructure/*` (config, http, persistence, observability, i18n, runtime, adapters). `package.json` runs `src/main.ts`, and `orval.config.ts` generates types and Zod schemas that the code and tests consume.
- Test support imports from `src/`. For example, `callers.ts` resolves roles through `@kernel/permissions`, and `cached-routes.ts` and `contract-routes.ts` read the real routers and enabled modules.
- The npm scripts and configs call into `scripts/` and its subfolders (`audit`, `docs`, `eslint`, `mutation`, `testing`). `knip.config.ts` is read by `scripts/audit/code-shape`.
- `shared/` and `src/types/` are also in the dependency graph. The evidence above does not describe those links in detail.
- The compose files build from `docker/Dockerfile` and use `docker/garage.toml`. The pinned image references in `compose.yaml` are re-read by the test suites, so a Dependabot bump also changes what the tests run against.

## Where to start

- `ARCHITECTURE.md`: the map of where things live.
- `CLAUDE.md`: the house rules, which `CONTRIBUTING.md` points to. Then skim the `scripts` section of `package.json` to see the available commands.

## Connected modules
```mermaid
flowchart LR
    m_root["/ (repository root)"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_audit["scripts/audit/<br/>27 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_scripts_eslint["scripts/eslint/<br/>7 files"]
    m_scripts_mutation["scripts/mutation/<br/>14 files"]
    m_scripts_testing["scripts/testing/<br/>10 files"]
    m_shared["shared/<br/>35 files"]
    m_src["src/<br/>10 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_i18n["src/infrastructure/i18n/<br/>8 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_root --- m_scripts
    m_root --- m_scripts_audit
    m_root --- m_scripts_docs
    m_root --- m_scripts_eslint
    m_root --- m_scripts_mutation
    m_root --- m_scripts_testing
    m_root --- m_shared
    m_root --- m_src
    m_root --- m_src_app
    m_root --- m_src_infrastructure_adapters
    m_root --- m_src_infrastructure_config
    m_root --- m_src_infrastructure_http
    m_root --- m_src_infrastructure_i18n
    m_root --- m_src_infrastructure_observability
    m_root --- m_src_infrastructure_persistence
    style m_root stroke-width:3px
```

[[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_audit|scripts/audit/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_scripts_eslint|scripts/eslint/]] · [[boilerplate-node-backend_scripts_mutation|scripts/mutation/]] · [[boilerplate-node-backend_scripts_testing|scripts/testing/]] · [[boilerplate-node-backend_shared|shared/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_i18n|src/infrastructure/i18n/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · … and 6 more

## Files
- `ARCHITECTURE.md` — A map of the repository for someone opening it for the first time. It names where things live and
- `CLAUDE.md` — Stage: pre-release
- `CONTRIBUTING.md` — The house rules are in [CLAUDE.md](CLAUDE.md); the docs are in [`docs/`](docs/index.md). This page is
- `INSTALL.md` — What this backend needs from outside the code before it is yours: an account, a key, a domain, a
- `README.md` — > Express 5 + TypeScript + Mongoose REST API. Contract-first, modular, observable.
- `SECURITY.md` — Please report security vulnerabilities through GitHub's private
- `compose.backup-server.yaml` — Compose stack for the second machine that stores every client's restic backups. It is the only place where backups are deleted. It is dormant until someone starts it (`docker compose -f compose.backup-server.yaml up -d`, from this directory, with its own `.env`). A client uses it only after setting `BACKUP_REPOSITORY=rest:https://<host>:8000/<client>/`.
- `compose.override.yaml` — Development-time Compose override layered on top of `compose.yaml`. It defines the local dev stack: the `app` API container, the `cron` scheduler container, and the infrastructure they depend on (reached via hostnames such as `database`, `media`, `cache`, `limits`, `queue`, `edge`, `umami`). It targets the `dev` Dockerfile stage with a bind-mounted repo for hot reload, and uses fixed throwaway credentials. Production settings live separately in `compose.production.yaml`.
- `compose.production.yaml` — This is the production Docker Compose file for the API. It is layered on top of `compose.yaml`, which holds what both stacks share. It runs the image from the `runtime` stage of `docker/Dockerfile` and mounts no source. It publishes no database port to the host. It starts only the app's services, plus their stores under the `bundled` profile. Its `setup` service runs `deploy:setup` (the indexes and the media bucket) and never the demo seeder. One stack serves one client, selected by `COMPOSE_PROJECT_NAME`.
- `compose.yaml` — The shared base of the Docker Compose stacks. It is never run alone. It holds only what is identical in development and production: the service names, how `app` is built, and the pinned images that both stacks share. Each environment layers an overlay on top of it.
- `eslint.config.ts` — The project's ESLint flat-config entry point. It builds the whole lint configuration with `defineConfig`: global ignores first, then the shared rule set, then scoped blocks that adjust it, and finally Prettier's off-switch. The file also defines shared `no-restricted-syntax` and `no-restricted-imports` fragments that the config blocks reuse.
- `jest.config.broker.js` — Jest configuration for the broker test suite, run with `npm run test:broker`. It derives from `jest.config.js` but overrides the settings that don't suit tests which need a real message broker (RabbitMQ) and a shared in-memory MongoDB. It follows the same approach as `jest.config.replicas.js`.
- `jest.config.js` — Jest configuration for the unit test run, and the base that the other Jest configs extend. It is a `.js` file rather than JSON so its settings can carry comments. Coverage is not measured. The mutation score is the test-quality metric.
- `jest.config.mutation.js` — A Jest config used only by Stryker mutation runs (`npm run mutation`, `npm run mutation:full`). It takes `jest.config.js` and swaps ts-jest for swc, and it limits Jest to one worker. ts-jest type-checks, and its LanguageService cache grows with every mutant until the worker is OOM-killed. swc only transpiles, so it retains nothing. Types are already checked once by `npm run ts-check`.
- `jest.config.replicas.js` — Jest configuration for the replicas test suite, run via `npm run test:replicas`. It is separate from `jest.config.js` because the base config's defaults (setup files, global setup, timeout) are wrong for tests that spawn several real copies of the app on real ports and measure behavior under load.
- `jest.config.storage.js` — Jest configuration for the storage test suite, run with `npm run test:storage`. It derives from `jest.config.js` but overrides setup, scope, and timeout. The base defaults don't suit tests that run against a Garage (S3-compatible) container, and the base config ignores `tests/storage` so `npm test` doesn't need a container.
- `knip.config.ts` — Configuration for [knip](https://knip.dev), the tool that finds unused files, exports and dependencies by walking imports from entry points. It is read by the `code-shape` audit (`scripts/audit/code-shape/SKILL.md`), not by a gate. It only declares what knip can't discover on its own, so its output is a list of candidates for the audit to judge, not a verdict.
- `orval.config.ts` — Orval configuration that generates typed models and Zod validators from `openapi.yaml`. The project only consumes generated TypeScript types and Zod schemas, with no in-repo HTTP client. Because of that, `zod` is the only client generated, and a single config block covers both models and validators.
- `package.json` — npm manifest for `boilerplate-node-api-mongodb-mongoose` (v2.0.0, AGPL-3.0-or-later). It declares the entry point (`src/main.ts`), the dependencies, and a large set of npm scripts that drive development, code generation, linting, contract validation, testing, database setup, Docker/Compose operations, docs and CI-style gates. The project runs TypeScript directly through `tsx`.
- `stryker.json` — Configuration for the Stryker mutation-testing tool. It runs Jest as the test runner against the project's source code and writes mutation reports under `tmp/`. It validates against the schema shipped in `@stryker-mutator/core`.
- `tests/broker/support/held-smtp.ts` — A fake SMTP server for tests that accepts a message body but withholds its final `250` reply until the test calls `release()`. This makes the worker's real email job (`worker.email.send`, nodemailer over `NODE_SMTP_HOST`) slow on purpose, without adding anything to `src/`. A test can send SIGTERM while nodemailer is waiting for that reply, then release it.
- `tests/broker/support/rabbitmq.ts` — Test support that gives the broker suite a real RabbitMQ to publish to, plus a management-API handle to inspect and disturb it. It either uses an already-listening broker (CI) or starts a throwaway container, and isolates each run in its own virtual host. The adapter's queue and exchange names are fixed (`worker.email.send`, `dead-letter`), so a shared broker that remembered an earlier run would answer `PRECONDITION_FAILED`.
- `tests/load/browse.js` — A k6 load-test script for the read path an anonymous visitor's browser hits on first load. Unlike `npm run bench`, which hammers one URL at flat concurrency and reports numbers, this script ramps load, walks several endpoints, and enforces `thresholds` so the result is a pass/fail verdict a shell can act on.
- `tests/load/hit.js` — A k6 script for a quick "how fast is this endpoint" check, run via `npm run bench`. It hits a single URL with a constant number of virtual users and lets k6 print its standard summary (throughput, latency percentiles, failed-request rate). It defines no thresholds, so it reports results without pass/fail judgement.
- `tests/replicas/support/client.ts` — A small JSON client for the multi-copy (replica) test suite. It wraps plain `fetch` against a base URL, which can be a single copy or the proxy in front of them. It also exports the admin key every copy is started with, which is the only way in on the empty tier.
- `tests/replicas/support/copies.ts` — Test-support harness that boots N independent single-process copies of the app (each its own `node --import tsx src/main.ts`, one port each) over one ephemeral Mongo, with a round-robin proxy in front. It models orchestrator replicas: nothing forks from a primary, and each copy is signalled individually by pid (one SIGTERM, like a kubelet).
- `tests/replicas/support/redis.ts` — Provides a Redis instance for the replicas test suite. It either uses an already-running Redis from an environment variable or starts a throwaway container using the container engine the repo already names, so no new dependency such as testcontainers is needed.
- `tests/replicas/support/round-robin.ts` — A small in-test load balancer that does per-request round robin over the copies whose `/readyz` answers 200, using pooled keep-alive sockets. It deliberately behaves like a real edge, so faults such as a stopping copy still receiving traffic or a reused socket hitting a closed one surface in the multi-copy suite as they would in front of Kubernetes.
- `tests/storage/support/garage.ts` — Starts a throwaway Garage (the S3-compatible server the image store uses in production) in a container, with one bucket and one key, for the `tests/storage` suite. It launches Garage the way the compose stacks' `media` service does. That means the image pinned in `compose.yaml`, the committed `docker/garage.toml`, and `--single-node --default-bucket`. The suite therefore tests the real recipe, and a Dependabot bump of the image pin also changes what the suite runs against.
- `tests/support/api.ts` — Provides test helpers that expose the Express app as a client sees it, via supertest, with no module-specific helpers attached. It is kept separate from `http.ts` so a test that only needs the app still works in a build that omits the modules `http.ts` imports.
- `tests/support/body-of.ts` — Provides `bodyOf(res, Schema)`, a test helper for journey steps. It asserts that a response has the status implied by a per-status response schema, parses the body with that schema, and returns it typed from the schema. A journey that reads a field the contract does not declare therefore fails to compile.
- `tests/support/cached-routes.ts` — Test helper that reads a module's real Express routers back and lists the GET routes that declare a cache policy through `privateNoCache`, `publicNoCache` or `setCache`, expressed as OpenAPI paths. It needs the app's modules loaded, so it is for tests only and must not be used by the contract bundler (which would have to boot the app before the files that app imports exist).
- `tests/support/callers.ts` — Test fixtures that build callers by **role** (manager, support, admin, customer, operator, etc.) rather than by flag. Role is what the authorization model decides from, so tests that name a role exercise the rule that actually separates actors. Roles are resolved through `@kernel/permissions` and the generated authorization-roles YAML, so a renamed preset fails here instead of in a distant integration test.
- `tests/support/cases.ts` — The "cases harness" for tests. It loads a YAML file of input → expected-output cases and registers one Jest/Vitest-style `it` per case. The cases files hold logic that must give the same answer in this backend and in its PHP twin. Both backends run the same file against their own implementation.
- `tests/support/clock.ts` — Test helper that gives jest tests a controlled wall clock when they also talk to a real Mongo. It moves only `Date`, leaving every timer primitive real, because the Mongo driver's own timers (heartbeats, socket timeouts, server selection) would freeze and hang the round trip if they were faked.
- `tests/support/compose-image.ts` — Reads the image reference a compose file pins for a given service, so the throwaway containers in the Redis and RabbitMQ test suites run the same image as dev and production. The image string is read from the compose file instead of being duplicated, so a Dependabot bump of that file also updates the suites.
- `tests/support/container-engine.ts` — Test helper that starts throwaway containers using the repo's own container engine (`CONTAINER_ENGINE`, defaulting to podman) instead of testcontainers, which would require a Docker socket (`DOCKER_HOST`) on a podman-first setup. It serves the suites that need a real service: `tests/replicas` (Redis) and `tests/broker` (RabbitMQ).
- `tests/support/contract-data.ts` — A Zod v4 schema-driven payload generator for request bodies. It lets `tests/contract/request-contract.test.ts` check that the API honours its own contract for *any* legal input. The hand-written module factories (a module's `tests/factories.ts`, e.g. `src/modules/notes/factories.ts`) answer a different question: whether one specific scenario behaves correctly. This file adds to those factories and doesn't replace them. Deterministic tests should keep using the factories.
- `tests/support/contract-routes.ts` — Provides a single flat list of every endpoint mounted by any enabled module, with absolute path and effective guard chain. It is the contract layer's view of `effectiveRouteTable`. It is separate from `@tests/routes` because importing `enabledModules` pulls in every module's event subscriptions and demo seeding. Per-module route unit tests shouldn't pay that cost.
- `tests/support/contract.ts` — Jest setup file that automatically checks every HTTP response a contract-suite test receives against `openapi.yaml`. It captures responses by patching supertest, then judges them in a shared `afterEach`. This means responses a test only used for setup (a login, a seed write) are checked too, with no per-call assertion needed.
- `tests/support/database.ts` — Jest test helper that connects each test file to a single shared in-memory MongoDB, using a per-file database name. It exists so suites don't each spawn and kill their own `mongod`. That cost is large per file, and under Stryker mutation testing it also strands tens of GB of `dbpath` directories when workers are killed.
- `tests/support/environment.ts` — Test helpers for changing configuration variables in a test. They write to the config store's override layer, not to `process.env`. The store reads the process environment only once, so only an override can change what the code under test sees. Overrides go through the real parser. A separate pair of helpers writes the real `process.env` for subjects that read it directly.
- `tests/support/etag-answers.ts` — Shared support for the "ETag on every answer" contract suite. It defines the shape of a write test case (a "door"), the edit body each resource accepts, a `post` helper, and a spec-driven census (`taggedWrites`) of which writes the OpenAPI contract expects to return an `ETag`.
- `tests/support/eventually.ts` — Test helpers for waiting on things that happen asynchronously and are not awaited by the code under test, such as a detached mail enqueue, a fire-and-forget notice, or a container or socket that is not up yet. Both helpers poll rather than sleep a fixed time. They return as soon as the condition holds, so fast machines pay nothing and slow ones get the whole window.
- `tests/support/expect-warning.ts` — Makes an unexpected warning fail the test case that caused it, unless the case declared it expects one. It watches `console.warn`, `console.error`, and `process` `'warning'` events (DeprecationWarning, MaxListenersExceededWarning, driver warnings), which a green run would otherwise hide. It replaces `jest-fail-on-console`, which has no must-fire check and can't see process warnings.
- `tests/support/express.ts` — Provides a chainable, jest-mocked Express `Response` stub for unit tests where the code under test *writes* a response (middlewares, error responders, controller rejection paths) and the assertion is on what reached `status()`/`json()`. It answers "what did this function try to send", not "what does the API return". Whole-endpoint tests belong in `tests/support/http.ts`, which drives the real app over supertest.
- `tests/support/file-sandbox.ts` — Gives each jest test file its own sandbox directory for every setting under which the application writes files (public, quarantine, upload staging, account export store). Without it, those settings default to real application directories and tests would write onto the developer's machine. The module also detects files that tests failed to clean up.
- `tests/support/fixture-mail.ts` — A test-only mail template and helpers, since this test tier ships no real templates. It lets the mailer's rules (named fields, transport choice, queue vs. inline, one language per mail) be exercised through a template the tests own. It also shows how a fork's first real template would be proven the same way.
- `tests/support/global-setup.ts` — Jest `globalSetup` for the test suite. It runs once per jest instance, before any worker starts. It starts the single in-memory Mongo server for the run and claims per-instance directories for Mongo data and the file sandbox. Each instance owns directories named for its pid, which avoids stranded ~200 MB `mongodb-memory-server` data directories in the system temp when workers are SIGKILLed (e.g. by Stryker).
- `tests/support/global-teardown.ts` — Jest `globalTeardown` that runs once per jest instance after the last worker exits. It stops the shared in-memory Mongo server started by `globalSetup`, deletes this instance's temp roots, and fails the run if any test file left files behind in its sandbox.
- `tests/support/http.ts` — HTTP-level test harness. It drives the fully mounted express app the way a client does (routing, middleware, auth, serialization, error handler), which is the only layer where a response can be compared to `openapi.yaml`. It supplies a supertest agent plus "sign-in" helpers for the admin-key deployment, where there are no accounts to create.
- `tests/support/ids.ts` — Shared test helper that exports a single constant: a syntactically valid but never-seeded ObjectId used for "not found" cases. It lets tests exercise missing-document lookups without asserting on the absence of a real document, which a nearby test creating one could accidentally collide with.
- `tests/support/images.ts` — Image fixtures for test suites that upload through the real pipeline. It supplies a valid PNG buffer and the path of the directory the app serves files from, so tests can upload and inspect files without hand-rolling either.
- `tests/support/knobs.ts` — Central place for the "depth knobs" of the generative test suites (property and fuzz tests): how many cases a property explores and how many requests the fuzzer fires. Values come from environment variables, so a weak machine can trade rigour for time and memory, or a developer can turn them up to hunt for something specific. Nothing under `src/` reads these, so a knob changes what a suite asks, never what the code answers.
- `tests/support/mailer-templates.ts` — Test support helper that splits the collected mail template names into those owned by the `core` and those owned by the `shop` tier. It lets the mailer-templates test enforce the "every template has a fixture" census for core templates only, without needing any other module's builders.
- `tests/support/paths.ts` — Shared path helpers for tests that walk the repository tree by hand (for example, reading every module's contract fragment or checking that a generated file is current). Paths are built from `__dirname`, not `process.cwd()`, so they are correct wherever jest is launched from.
- `tests/support/pattern-samples.ts` — Holds a single table of known-good strings for `pattern` regexes that the OpenAPI contract declares but that a generator cannot build a value for on its own. Every generator that walks the contract shares the table, so a tricky pattern is registered once. A generator that finds no entry fails loudly instead of emitting a value the contract forbids.
- `tests/support/ports.ts` — Test helpers for observing the observability ports (audit/analytics emitters) from Jest tests. `jest.spyOn` on a namespace import fails under swc and in Stryker's sandbox, because CommonJS namespace exports are non-configurable getters and throw `TypeError: Cannot redefine property`. So tests replace the whole module with a `jest.fn()`-based mock, and this file supplies the helpers that complete that pattern.
- `tests/support/problem.ts` — Test helper for comparing problem-details response bodies. Each problem-details body carries an `instance` of the form `urn:uuid:<request id>`, so two responses to two different requests never share one. This file provides a helper that strips that per-request member so tests can assert that two requests received the same answer (for example, an enumeration guard, or a malformed id compared with an unknown one).
- `tests/support/process-alive.ts` — Provides a single helper that reports whether a process with a given pid is still running. It is deliberately free of `@` path aliases because jest's `globalSetup` imports it, and that import chain cannot resolve aliases.
- `tests/support/rate-limit-harness.ts` — Test helpers for exercising a rate limiter in isolation over real HTTP. Neither the stub in `tests/support/express.ts` (no real middleware runs) nor the fully mounted app in `tests/support/http.ts` (brings routing, auth and serialization that are irrelevant here) fits. These helpers give a minimal Express app and a way to rebuild a limiter with a small budget.
- `tests/support/replay.ts` — Test helper that sends the same keyed (idempotency) request twice, simulating a client retrying after a lost response. The ledger marks an attempt done without being awaited, so a retry arriving in that gap can get a 409 while the first attempt is "still running". The helper keeps resending until that clears.
- `tests/support/response-contract.ts` — Judges one captured HTTP response (a supertest `Response`) against the schema `openapi.yaml` declares for its operation and status. It uses the per-status Zod schemas that orval generates (`Login200Response`, `Login422Response`, and so on), so success and error answers are each checked against their own documented shape. It also enforces several cross-cutting response rules: problem media type, no `null` values, header rules, and documented error codes.
- `tests/support/response.ts` — Test helpers that narrow a service result of type `ResponseSuccess<T> | ResponseReject` to one arm without an inline `as` cast at each call site. Each helper asserts the arm first, so a response that took the wrong branch fails with "expected success/reject" on its own line, rather than as an `undefined` property read later.
- `tests/support/routed-modules.ts` — Test-support helper that exposes every module that mounts an Express router, keyed by name. It derives the set from the module registry (`src/modules.ts`) instead of a hand-kept list, so a newly enabled module with `mounts` on its manifest is covered automatically. It lives in its own file, apart from `@tests/routes`, to avoid a circular-evaluation problem with that file's mock factories (see Notes).
- `tests/support/routes.ts` — Test support that reads a module's route table back out of its Express router so tests can state the *entire* mounted table (method, path, middleware chain). Route files fail silently toward more access (dropped `requirePermission`, `/:id` vs `/id`, wrong cache tag), and a contract suite can't prove "nothing else is mounted". This file supplies the jest mocks that make factory-built middleware identifiable in that table. It is imported as `@tests/routes`.
- `tests/support/schema.ts` — Test helpers that read a Mongoose schema's contract (required paths, indexes, defaults, enums, nested schemas, options) directly off the schema object, with no database. They let unit tests catch schema changes that integration tests miss. Examples are a dropped `required`, a lost `_id: false`, an altered index, or removed `timestamps`. All of these leave a valid document's shape unchanged.
- `tests/support/setup-environment-reset.ts` — A per-test-file Jest bootstrap that makes sure every test case starts with the environment overrides its file began with. An override left in place would leak into later cases, and the case that fails would not be the one that set it. Resetting automatically after each case means a test cannot forget to restore the environment.
- `tests/support/setup-environment.ts` — Jest `setupFiles` entry that sets the test worker's default environment variables. `setup.ts` imports it first. The config store reads `process.env` once, at its first read. The imports in `setup.ts` (i18n, validation messages) may read config as they load. These writes therefore have to come before any of them, or the config snapshot would never see them.
- `tests/support/setup-fail-on-warning.ts` — A Jest `setupFilesAfterEnv` bootstrap that makes any undeclared warning fail the test case that caused it. Covered sources are `console.warn`, `console.error`, and `process` `'warning'` events. The reasoning in the file is that deprecations, leaked listeners and driver warnings are findings, and a warning printed to a green run goes unread.
- `tests/support/setup-file-sandbox.ts` — Per-test-file Jest bootstrap that redirects the application's file writes into a sandbox specific to the test file being run. It is a `setupFilesAfterEnv` entry rather than part of `setup.ts` because only at that stage does Jest know which test file is about to run, and the sandbox is named after it.
- `tests/support/setup-test-db.ts` — Provides `setupTestDb`, a single call that wires the Mongo lifecycle into any test suite that touches the database. Each test file gets its own database on the run's shared in-memory mongod, and that database is empty at the start of every `it()`. Cases can therefore assert absolute counts.
- `tests/support/setup.ts` — Global Jest bootstrap, registered as `setupFiles`, so it runs once per worker before any test module is imported. It exists because several modules read their configuration at import time (rate limiters are built on first import, i18n resources must be loaded before Zod message thunks run, and mongoose's `strictQuery` is read at schema build). Setting these in a `beforeAll` would be too late. It deliberately starts no database. Mongo is set up per suite through `setupTestDb()`.
- `tests/support/sitemap-xmllint.stub.ts` — A Jest stub that replaces the `sitemap` package's xmllint module for the whole test suite via `moduleNameMapper`. `sitemap` 10 ships ES modules only, and its real xmllint module reads `import.meta.dirname` to find its bundled XSD. babel-jest compiles module syntax to CommonJS, where `import.meta` doesn't exist, so the package would fail to parse without this stub. In production, Node runs `sitemap` as an ES module and the real module loads normally.
- `tests/support/spawned-app.ts` — Shared helpers for test suites that boot the real app as a child process (used by `tests/replicas/` and `tests/broker/`). It provides a free port, a wait for the listener, an environment that boots like a fresh checkout, a marker counter over the child's output, and a single way to stop the child.
- `tests/support/spec-arbitraries.ts` — Converts a JSON Schema node from `openapi.yaml` into a `fast-check` arbitrary for the fuzz suites. Generated values are meant to be spec-valid but hostile. They are valid so that rejections by the Zod validator (422) do not mask real 5xx or undocumented responses. They are hostile because they are weighted towards the spec's edges: empty strings, values at `minimum`/`maximum`, emoji, RTL marks, long strings.
- `tests/support/spec-ids.ts` — Test-support helpers that locate every place `openapi.yaml` lets a request carry an id (path params, query params, JSON body fields). Ids are identified by matching the shared `Id` schema's pattern (`CONTRACT_ID_PATTERN`) rather than a hand-maintained list, so `malformed-ids.test.ts` can check the one-answer-per-position rule on every declared route, including routes added later.
- `tests/support/spec-walk.ts` — Enumerates every operation in `openapi.yaml` so spec-driven tests and fuzzers derive their endpoint list from the spec instead of a hand-written one. Add a route to the spec and the suites cover it on the next run. It is deliberately a small OpenAPI reader, not a general library: it resolves `$ref`, reads request bodies, path, query and header parameters, and reports whether an operation needs a token. `assertSpecVocabulary` is the tripwire that fails when the spec uses a keyword the walk silently ignores.
- `tests/support/spec-world.ts` — Gives spec-driven tests a "world" of real rows so that templated paths from `openapi.yaml` (e.g. `/orders/{id}`) resolve to something that exists, and handlers run past their 404. It is shared by the fuzz suite and the write-operation contract walk. It is module-agnostic: each module contributes its own seeder through `src/modules/<name>/tests/spec-world.ts`, discovered from disk. Removing a module therefore removes its seeder, and the sweeps keep running on the remaining modules.
- `tests/support/stub.ts` — Provides `asStub`, the single sanctioned cast for hand-built test stubs. Stubs of framework types such as `Request`, `Response`, or Mongoose's `CastError` can't structurally satisfy those types, so some cast is unavoidable. This file centralizes it behind a searchable name instead of letting `as unknown as T` spread through every suite.
- `tests/support/test-environment.ts` — The custom jest environment every suite runs in. It extends `jest-environment-node` and ensures a finished test file can be garbage-collected. Live callbacks (timers, performance observers) belong to the file's VM context and keep the whole context alive, which retains 35–80 MB per file. Jest workers hide this by recycling, but Stryker's in-band dry run grew until the heap limit killed it. The environment also forwards Node `'warning'` events into the file's `process`.
- `tsconfig.jest.json` — TypeScript config used when running tests under ts-jest. It extends the main `tsconfig.json` and overrides a few module-related options so that the app's source can be loaded and transpiled inside jest's CommonJS VM.
- `tsconfig.json` — TypeScript compiler configuration for the project. It sets language/module targets, strict type checking, and path aliases for the main source areas, and declares which files belong to the TypeScript program. Because `noEmit` is on, it is used for type checking and editor tooling only, not for producing build output.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
