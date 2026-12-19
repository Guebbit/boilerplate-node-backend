---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/
files: 64
updated: 2026-12-19T06:42:58.606645+00:00
---

# src/

## Purpose

`src/` is the application's server code. It holds the Express app, the web and worker process entry points, the kernel (authentication, authorization, events, outbox, module registry), shared domain primitives, and the domain modules under `src/modules/`. The app tier sees every module. Infrastructure and kernel code never import a module, so modules register callbacks and descriptors instead.

## Key parts

- **Entry points and assembly**
  - `main.ts` is the default process entry. It enforces the startup order so OpenTelemetry can patch express, http and the models before they load.
  - `app.ts` exports `createApp()`. It installs config, registers the enabled modules, mounts middleware and routes, and returns the app with its `boot`/`start`/`stop` lifecycle.
  - `modules.ts` is the registry of modules this build serves. The list comes from the generated `modules.generated`, so adding a module means adding a folder under `src/modules/` and running `npm run regenerate`.
- **App tier (`app/`)**: wiring that belongs to no single module.
  - Request pipeline: `request-context.ts`, `security.ts` (trust proxy, then rate limiter, then body parsers), `static-assets.ts`, `telemetry.ts`.
  - Routing: `routes.ts` mounts each module's `basePath` and router, then adds 405 handling and the 404 catch-all. `system-routes.ts` has the ping, liveness/readiness and `security.txt` routes. `config-routes.ts` serves the public `GET /config`. `security-txt.ts` builds the `security.txt` body.
  - Process lifecycle: `process-boot.ts` holds the startup and shutdown steps that the web and worker processes share. `worker-process.ts` and `workers.ts` define the queue-consuming worker. `jobs.ts` declares scheduled jobs that no module owns. `error-handling.ts` handles request-level and process-level failures. `boot-rendering.ts` boots translations, mail templates and copy overrides.
  - Config and dev: `config.ts` assembles every config slice that is validated at boot. `development-doubles.ts` is the only runtime path from `src/` into `scenarios/`.
- **Kernel (`kernel/`)**: cross-module infrastructure that knows no module.
  - Authorization: `permissions.ts` loads the YAML rules, sets and roles. `ability.ts` builds the per-request CASL `Ability`. `access/query.ts` compiles rules into MongoDB filters and fails closed. `access/tenant.ts` holds the single tenant id.
  - Authentication: `authentication.ts` defines the `AuthResolver`/`CredentialResolver` ports. `cookies.ts` handles the session cookie and the Bearer header. `middlewares/authorizations.ts` has the guards, which audit every rejection.
  - Events and messaging: `events.ts` is the in-process bus with no durability. `outbox.ts` is the transactional outbox for events that must not be lost.
  - Registry and config: `registry.ts` defines the module manifest types. `module-config.ts` is the boot-time config gate.
  - Other: `translation.ts` is the translation port. `middlewares/locale-preview.ts` lets staff preview draft languages. `staff-read.ts` audits staff reads of other people's records. `config.ts` holds the step-up and outbox retry settings.
- **`domain-primitives/`**: pure helpers that sit below every tier. These are `money.ts` (integer minor-unit `Money`), `time.ts` (the time constants and calendar helpers) and `lifecycle.ts` (event-table lifecycles).
- **`globals.d.ts`**: Express `Request` augmentation for the fields middleware attaches, such as the auth context, request id and locale.
- **`modules/`**: the domain modules. Each module exposes a public barrel `index.ts`, which is the only surface a sibling may import. For example, `antibot` publishes the service that `GET /config` composes.

## How it connects

- **`src/modules/*`** (access, account, api-keys, audit-logs, locales, notes, observability, users, webhooks, and others): these are the modules registered through `modules.ts`/`kernel/registry.ts`. `app/routes.ts`, `app/workers.ts` and `app/jobs.ts` iterate the enabled modules without naming any domain. Modules reach each other only through the kernel event bus, the kernel ports, or a barrel. Sign-in, credential and translation modules plug into `kernel/authentication.ts` and `kernel/translation.ts` at boot.
- **`src/infrastructure/` (adapters, http)**: infrastructure supplies the handlers and adapters (rate limiter, stores, queue, cookie reading). `app/security.ts` and `app/process-boot.ts` decide which ones are installed and in what order. Infrastructure and kernel code may not import modules.
- **`scenarios/`**: `app/development-doubles.ts` loads it with a runtime `import()` only when `NODE_ENV=development`. The production image has no such directory, and the `src-cannot-reach-scenarios` rule forbids static imports of it.
- **`shared/`**: `kernel/permissions.ts` and `kernel/ability.ts` read the generated authorization YAML in `shared/`. The PHP twin reads the same files.
- **`scripts/`** (including `scripts/contracts/`): scripts reuse the config slice list from `app/config.ts` and the shared boot steps, so a script validates the same environment as a web process.

## Where to start

- `src/app.ts` shows how a server is assembled, from modules and config to middleware and routes. `src/main.ts` shows the startup order.
- `src/kernel/registry.ts` explains the module manifest and the boundary rules that shape the rest of `src/`.

## Connected modules
```mermaid
flowchart LR
    m_src["src/"]
    m_scenarios["scenarios/<br/>36 files"]
    m_scripts["scripts/<br/>93 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_shared["shared/<br/>26 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_access["src/modules/access/<br/>21 files"]
    m_src_modules_account["src/modules/account/<br/>182 files"]
    m_src_modules_account_controllers["src/modules/account/controllers/<br/>44 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>36 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>34 files"]
    m_src_modules_audit_logs["src/modules/audit-logs/<br/>23 files"]
    m_src_modules_locales["src/modules/locales/<br/>55 files"]
    m_src_modules_notes["src/modules/notes/<br/>53 files"]
    m_src --- m_scenarios
    m_src --- m_scripts
    m_src --- m_scripts_contracts
    m_src --- m_shared
    m_src --- m_src_infrastructure
    m_src --- m_src_infrastructure_adapters
    m_src --- m_src_infrastructure_http
    m_src --- m_src_modules_access
    m_src --- m_src_modules_account
    m_src --- m_src_modules_account_controllers
    m_src --- m_src_modules_account_services
    m_src --- m_src_modules_api_keys
    m_src --- m_src_modules_audit_logs
    m_src --- m_src_modules_locales
    m_src --- m_src_modules_notes
    style m_src stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_shared|shared/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_modules_access|src/modules/access/]] · [[target-repo_src_modules_account|src/modules/account/]] · [[target-repo_src_modules_account_controllers|src/modules/account/controllers/]] · [[target-repo_src_modules_account_services|src/modules/account/services/]] · [[target-repo_src_modules_api-keys|src/modules/api-keys/]] · [[target-repo_src_modules_audit-logs|src/modules/audit-logs/]] · [[target-repo_src_modules_locales|src/modules/locales/]] · … and 5 more

## Files
- `src/app.ts` — Exports `createApp()`, which builds one Express application: it installs config, registers every enabled module, mounts the middleware stack and routes, and returns the app together with its `boot`/`start`/`stop` lifecycle. Importing the file does nothing by itself. Calling `createApp()` is what registers modules and mounts middleware. The file also makes sure `.env` is loaded and OpenTelemetry tracing starts before the code it instruments.
- `src/app/boot-rendering.ts` — Boots everything that turns a key into human-readable text: translation files, mail templates, and admin-edited copy overrides. The web app and every scheduled job call it, so a mail reads the same wherever it is built.
- `src/app/config-routes.ts` — Defines the public `GET /config` endpoint, which returns what a client needs before it has a session: the support email (`NODE_SUPPORT_EMAIL`) plus a member contributed by each enabled module that has pre-sign-in data (e.g. `operator`). It lives outside any module because the combined answer belongs to no single module owner. It composes module parts without naming any module, and works with `supportEmail` alone in a build with no modules.
- `src/app/config.ts` — Defines the app tier's own configuration (HTTP server bounds, trust-proxy hops, security.txt contact fields) and assembles the single list of every config slice a process validates at boot. Infrastructure, kernel, and app slices are judged together so a deployment's whole environment is checked in one pass, whether the process starts via `createApp()` or a script.
- `src/app/development-doubles.ts` — Provides the single runtime entry point from `src/` into `scenarios/`. When a process boots with `NODE_ENV=development`, it loads the development doubles at startup, which replaces a per-script `--import`. It uses a runtime `import()` because the production image has no `scenarios/` directory. A static import would break the build and the `src-cannot-reach-scenarios` rule.
- `src/app/error-handling.ts` — Defines what happens to a failure nobody else handled, at two levels. Inside a request, it provides the global Express error handler. Outside a request, it provides the process-level `unhandledRejection` and `uncaughtException` handlers. `installErrorHandling` wires both up.
- `src/app/jobs.ts` — Declares the scheduled jobs that belong to no module: the upload (quarantine) reaper, the orphaned-image sweep, and the outbox backstop. Jobs owned by a module are declared on that module's manifest (`AppModule.jobs`) instead. See `docs/reference/ops.md#scheduled-jobs`.
- `src/app/process-boot.ts` — Holds the startup and shutdown sequences that the web process and the worker process share, so the two can't drift apart: a step added for one is automatically a step for the other. It connects the stores and queue, sets up rendering and validation messages, and provides the graceful stop. It does not bind queue consumers (the worker's own last step) or open a listener (each process does that itself).
- `src/app/request-context.ts` — Sets up per-request context for the Express app: a request-id middleware and the installation of the access log / observability handle. Everything here attaches data that later request handling reads, so it must be mounted before the routes.
- `src/app/routes.ts` — Installs all HTTP routing on the Express app. Modules mount themselves: this file iterates `enabledModules` and mounts each module's declared `basePath` and router, without knowing any domain names. It also sets the default cache header, mounts the system and config routes, installs 405 handling, and ends with the 404 catch-all.
- `src/app/security-txt.ts` — Builds the body of the served `security.txt` document (RFC 9116, exposed under `/.well-known/`) as a pure function over parsed settings, so the route and the tests share one source. Publishing is opt-in: with no contact configured, a fork never publishes the boilerplate author's contact. The document is also withheld once its `Expires` date has passed, since RFC 9116 §2.5.5 says an expired file should not be trusted.
- `src/app/security.ts` — Groups the transport-level protections and body parsing for the Express app, because their order matters: `trust proxy` before the rate limiter (which keys on the client IP), the rate limiter before body parsers (a throttled flood shouldn't pay for parsing), and parsers before anything reading the request body. It exposes two install steps so `src/app.ts` can serve static files between them. Infrastructure supplies the handlers; this file decides which are installed and in what order.
- `src/app/static-assets.ts` — Installs the Express middleware that serves uploaded images and other public assets from disk. It is served by the app itself rather than a reverse proxy, so its safety and caching guarantees can be covered by the test suite.
- `src/app/system-routes.ts` — Defines the system-level Express routes that serve the process itself instead of a business domain: the root ping, the liveness and readiness probes, and the RFC 9116 security contact endpoint. `src/app/routes.ts` mounts the router at `/`. The routes live here rather than in `src/modules` because they belong to no domain's business logic.
- `src/app/telemetry.ts` — Installs Prometheus HTTP metrics on an Express app: per-request latency and an in-flight request gauge. It is meant to be mounted before the routes so the timer wraps the handler instead of running after it.
- `src/app/worker-process.ts` — Defines the worker process: it consumes jobs from the broker (sending emails, processing images, delivering webhooks). The web process only publishes jobs. Each `worker` service runs one copy. The worker also exposes a small HTTP listener for the container health check and the Prometheus scrape (port `NODE_WORKER_PORT`). It does not serve API routes, run the scheduler (`cron` does), or hold the rate-limit store.
- `src/app/workers.ts` — Queue-consumer registration for the worker process. It assembles the full list of consumers for this build (email, urgent email, image digest, plus every enabled module's own consumers) and registers the ones the process's role serves. It also starts draining the durable fallback queue for those same channels.
- `src/domain-primitives/lifecycle.ts` — Models a module's lifecycle as a pure event table: each named event lists the statuses it may start from, the single status it lands on, and optionally which actors may trigger it. `defineLifecycle` validates the table and returns a set of query functions. The event-based shape maps one verb to one transition (cf. Solidus, Symfony Workflow, Google AIP-216). The table stays in TypeScript, and only the status enum and `actions` flags go into the contract.
- `src/domain-primitives/money.ts` — Defines `Money`, a branded number holding an amount as a whole count of minor units, plus the helpers that convert it to and from decimal text and do arithmetic on it. Arithmetic stays in integers so totals are exact and order-independent. Decimal strings appear only at the boundaries, at each currency's number of places.
- `src/domain-primitives/time.ts` — The single place where minute, hour and day are defined (in milliseconds and seconds), plus a small set of calendar helpers for UTC and IANA time zones. It sits below every tier, so `domain/` code can use it without importing a module. Windows and TTLs are written in terms of these constants, for example `7 * DAY_MS` or `days * DAY_SECONDS`.
- `src/globals.d.ts` — Ambient type augmentation for Express. It extends the `Request` interface in `express-serve-static-core` with the optional fields that middleware attaches (auth context, request id, locale, upload URLs, and so on). Every handler sees these fields without importing anything at the call site.
- `src/kernel/ability.ts` — Builds the CASL `Ability` that every authorization question is asked of, per request, from the rules a resolved `Caller`'s role holds. CASL is used because its rules compile into database queries (restriction rides in the read) and can be packed for the browser. Rule keys come from `shared/authorization-keys.generated.yaml`, which the PHP twin also reads identically.
- `src/kernel/access/query.ts` — Compiles a caller's CASL rules into the MongoDB filter that restricts a read, so the restriction is applied inside the query by one library. Modules do not hand-write their own filter fragments that could drift from the route-guard rules. It fails closed: no matching rule yields CASL's `EMPTY_RESULT_QUERY`, which matches nothing, and never a missing filter.
- `src/kernel/access/tenant.ts` — Defines the single pinned `_id` of the deployment's one site (tenant) as a constant. It lives in its own file so `permissions.ts` and any modules that also need the id can import it without creating an import cycle.
- `src/kernel/authentication.ts` — Declares the kernel's "who is making this request" port. A sign-in module supplies an `AuthResolver` at boot, and an optional credential module supplies a `CredentialResolver` for `sk_…` machine keys. The kernel owns the port and the dispatch between the two credential paths, and it stays ignorant of what a credential actually is.
- `src/kernel/config.ts` — Defines the kernel-level configuration for step-up (re-authentication) windows and the outbox relay's retry policy. It lives in the kernel rather than a sign-in module because any module with a money or identity route mounts `requireFreshAuth`, and modules may not reach into a sibling's config.
- `src/kernel/cookies.ts` — Defines the session cookie's name and the helpers that read it and parse the `Authorization: Bearer` header. The session cookie is a sign-in module's own credential. It is also the SSE-only auth path in `src/kernel/middlewares/authorizations.ts`. Reading an arbitrary cookie is left to `@infrastructure/http/cookies`.
- `src/kernel/events.ts` — In-process domain event bus: the sanctioned way two modules communicate when neither can import the other (the import graph must stay acyclic). The emitter and subscriber relationship points one way as an event rather than an import. It is explicitly not a broker: no durability, no retry, no replay.
- `src/kernel/middlewares/authorizations.ts` — Express guards built on the credential resolver in `src/kernel/authentication.ts`. They populate `request.authContext`, reject unauthenticated callers, enforce permission rules, and gate callers on how recently they authenticated. Every rejection from the identity guards is audited before the response is sent, so a denied request always leaves a trail. Guards take an action and a subject, never a role name. `assertDeclared` refuses a rule that no module owns, so a typo at a mount fails at boot.
- `src/kernel/middlewares/locale-preview.ts` — Express middleware that lets staff preview a draft (switched-off) language's translated text. If the caller's first `Accept-Language` choice is a draft language and the caller may read drafts, the request is re-bound to that language. All other callers keep the live locale that `locale.ts` already chose, with no error.
- `src/kernel/module-config.ts` — The boot-time configuration gate. It checks everything the application refuses to start without in a single pass, so a misconfigured deployment reports every mistake at once instead of one per restart. Modules declare their own config slices on their manifest. Config that belongs to no module, and that the kernel must not name because it must never name an adapter, is passed in by the caller as `appSlices`.
- `src/kernel/outbox.ts` — Implements the transactional outbox. A domain event is written in the same Mongo transaction as the state change it announces, and a relay publishes it afterwards. The in-process bus (`./events`) has no durability, so this is the durable path for events that must not be lost.
- `src/kernel/permissions.ts` — Loads the declared permission rules, permission sets and preset roles from two shared YAML artefacts (`shared/authorization-keys.generated.yaml` and `shared/rules/authorization-roles.generated.yaml`) that the PHP twin reads identically. It uses a CanCan/Solidus-style model of three layers: a rule is one action on one subject, a set is a named bundle of rules, and a role is a list of sets. Roles are data and permissions are code: a deployment can't invent a rule. The files are parsed once at import, so a malformed file fails at boot instead of on a request.
- `src/kernel/registry.ts` — The module registry: the layer that turns the typed module list into a running application. A module is a typed value, and everything it needs the application to do for it is declared in one manifest object. This file defines the types for those declarations. The "app tier sees every module, infrastructure and kernel see none" boundary rule exists so that infrastructure and kernel code can't import `src/modules/*`. Modules register callbacks and descriptors instead.
- `src/kernel/staff-read.ts` — Records the audit entry `admin.<resource>.viewed` when staff read someone else's record. A customer reading their own data is not an event, so only callers holding the resource's staff read rule (`display:<Subject>` or `read:<Subject>`) are recorded, and only when the record isn't their own. It covers detail reads only, because a list would write one entry per page.
- `src/kernel/translation.ts` — The kernel's "translation port": the hook through which read paths resolve user-authored content (a note's title, a page's description) into the caller's language, and through which an owner's hard delete or erasure removes its translation rows. The translation module registers an implementation at startup, the same pattern as `AuthResolver` in `src/kernel/authentication.ts`. Decorators over `createRepository` can therefore depend on the port without importing `src/modules/*` and creating a cycle.
- `src/main.ts` — The default process entry point: one process runs one app. It is what `npm start`, `npm run dev`, `e2e:serve`, `debug`, `dev:docker` and the production image's CMD run. Its main job is to enforce a strict startup order so that OpenTelemetry can patch express, http and the models before they load.
- `src/modules.ts` — The single registry of which domain modules this build serves. It contains no module names itself: the list comes from the generated `./modules.generated`, so adding or removing a module means adding or deleting a folder under `src/modules/` and running `npm run regenerate`. It also derives a few shared views of that list for consumers.
- `src/modules/antibot/controllers/get-antibot-challenge.ts` — Express controller for the public `GET /antibot/challenge` route. It is the endpoint a self-hosted antibot provider's widget calls to fetch a challenge (work to solve). Vendor-hosted providers supply their own challenges and never reach this route.
- `src/modules/antibot/index.ts` — Public barrel for the `antibot` module. It is the only surface a sibling module may import. It publishes the service that `GET /config` composes and nothing else.
- `src/modules/antibot/module.ts` — Module manifest for the `antibot` feature. It publishes which human-challenge provider is active, so a frontend knows whether to render a widget before submitting a guarded form. The challenge gate is a separate cross-cutting middleware (`humanChallengeGate`), not part of this module.
- `src/modules/antibot/openapi.root.yaml` — An OpenAPI fragment that extends the root contract's `Config` schema (returned by `GET /config`) with the `antibot` module's human-challenge setup. A client reads this before submitting a guarded form. It isn't a standalone OpenAPI document. The bundler merges it into the root contract, and it is removed along with the module.
- `src/modules/antibot/openapi.yaml` — OpenAPI 3.1.0 contract for the antibot module (version `0.1.0`). It describes the human-check challenge that a protected form requests before submitting. It also declares the schemas the module owns, including `AntibotConfig`, which `GET /config` publishes.
- `src/modules/antibot/routes.ts` — Route table for the antibot module. It exposes one public route: the challenge a self-hosted antibot provider issues, which is the work the client needs to render that provider's widget. What the client actually renders is determined by `antibot` on `GET /config`, not by this file.
- `src/modules/antibot/service.ts` — Supplies the antibot module's contribution to `GET /config`. It reports which human-challenge provider is active, the public parameters the client needs to render that provider's widget, and a summary of the other antibot "rungs" (identity budgets and email policy).
- `src/modules/antibot/tests/contract/api.contract.test.ts` — Contract tests for the `/antibot` HTTP API (`GET /antibot/challenge`). It also proves end to end that a selected anti-bot provider gates a guarded route (`POST /account/signup`). The file explains that this second half lives here, not in `account`'s suite, because `antibot` knows both sides of the handshake: what the client is told to render and what counts as a token. It does this without importing the routes it guards. `GET /config` has its own contract test in `tests/contract/config.contract.test.ts`.
- `src/modules/antibot/tests/unit/service.test.ts` — Unit test for `antibotService.config`. It pins down the contract that a misconfigured antibot provider is reported by returning a rejected promise, not by throwing synchronously. The reason, per the file's module doc, is that the controller chains `.catch` on the returned promise and would not see a synchronous throw.
- `src/modules/site/config.ts` — Declares the `site` module's configuration: the operator's legal identity, supplied through `NODE_LEGAL_*` environment variables. Every field is optional. A site runs without them, and the frontend's pages then say the legal text is missing.
- `src/modules/site/frontend-links.yaml` — Declarative YAML config for the `site` module's frontend. It lists the link targets that other modules can reference, and the static pages the site serves.
- `src/modules/site/index.ts` — Public barrel for the Site module. It is the only surface a sibling module may import from this module. It publishes the operator identity that other modules print. The module's wiring (`module.ts`, `config.ts`) is deliberately not exported here.
- `src/modules/site/module.ts` — Manifest entry for the `site` module. It publishes the operator (provider) identity of the deployment as an `operator` member of `GET /config`, once the deployment has set the five required `NODE_LEGAL_*` variables. The module has no routes and no persistence, and it refuses nothing at boot.
- `src/modules/site/openapi.root.yaml` — An OpenAPI fragment owned by the `site` module. It extends the root contract's `Config` schema (returned by `GET /config`) with the operator's legal identity, once that identity is set. It is not a standalone document. The bundler merges it into the root contract, and it is removed along with the module.
- `src/modules/site/openapi.yaml` — Module contract for the `site` module. It declares no routes (`paths: {}`). It only owns the `Operator` schema, which describes who runs the site: the provider identity a visitor is entitled to see before any sale or signup (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)). `GET /config` carries it as `operator`, through `ConfigSite` in `openapi.root.yaml`.
- `src/modules/site/services/index.ts` — Barrel file for the `site` module's services. Its doc comment describes them as the reads other modules make of the operator's identity, plus the check that requires it. It re-exports these from `./operator-identity` and contains no logic of its own.
- `src/modules/site/services/operator-identity.ts` — Builds the site operator's legal identity (name, postal address, contact details) from the live `siteConfig` slice. This is the provider information a visitor is entitled to under e-Commerce Directive Art. 5(1) and GDPR Art. 13(1)(a). `GET /config` publishes it, and other modules print it.
- `src/modules/site/tests/contract/operator.contract.test.ts` — Contract tests for the `operator` member of the `GET /config` response. The member is published once the deployment sets the five required `NODE_LEGAL_*` variables. It is omitted until then, and it is never partially built.
- `src/modules/site/tests/unit/operator-identity.test.ts` — Unit tests for the site module's operator identity: the legal entity details read live from `NODE_LEGAL_*` environment variables. They pin down that optional fields appear only when set, that the support address stands in for an unset legal email, and that boot never refuses for a missing operator. A module that sells must add the `requireOperator` check itself. Everything is a pure env read, so unit tests are enough.
- `src/serve.ts` — Executable entry point (`#!/usr/bin/env node`) that builds the app with `createApp()`, wires it to process signals, and starts it. It is the one place that actually calls `start()`. `createApp` is kept free of any decision about whether the process should serve traffic. Callers that only need the built app, such as `tests/support/http.ts` and `scenarios/apply.ts`, don't need an environment flag to opt out.
- `src/types/auth-context.ts` — Type-only module defining who is making a request (`AuthContext`), what an authorization rule may safely read about them (`Caller`), and what a service reads about the request that carried them (`CallerContext`). It decouples HTTP/auth flow from Mongoose document internals: controllers, middleware and the `@kernel` resolver port depend on these types, never on `UserDocument`.
- `src/types/index.ts` — The public type barrel for the codebase. It re-exports generated API models, generated AsyncAPI types, and several hand-written types, so consumers import everything from one path (`@types`) whatever the source.
- `src/types/rate-limit-budget.ts` — Defines `RateLimitBudget`, the plain-data description of one rate-limit budget. A module declares it on its manifest (`AppModule.rateLimits` in `@kernel/registry`), and `buildRateLimiter` turns it into Express middleware. The file sits in `src/types/` instead of beside `AppModule` because infrastructure builds limiters from this shape and may not import kernel. Infrastructure can import downward into `types`, which is erased at compile time.
- `src/types/same-members.ts` — Provides a single, shared compile-time check that two union types name exactly the same members. It exists so that pairs that must not drift apart, such as a list owned by the app tier and the contract's enum of the same values, can assert this at the type level. Adding a member to only one side then fails `tsc`.
- `src/types/server-image.ts` — Defines the types for the image part of a write request as the server decides it, not as the client's body states it. Only the upload pipeline may set the image fields. This file gives request types a way to swap their client-supplied image fields for server-decided ones.
- `src/worker.ts` — The worker process entry point. It's what `npm run dev:worker`, the `worker` compose service and the `worker` Deployment run. It uses the same image as `main.ts` with a different command. It boots tracing, registers development doubles, then builds and starts the worker. To scale, run more copies of this entry. Don't fork inside it.

---
[[target-repo_INDEX|← target-repo index]]
