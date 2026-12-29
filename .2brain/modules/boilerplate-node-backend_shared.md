---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: shared/
files: 35
updated: 2026-12-29T06:48:03.276346+00:00
---

# shared/

## Purpose

`shared/` holds the language-neutral source of truth that the Node backend (`boilerplate-node-backend`) and its PHP Laravel twin (`boilerplate-php-laravel-backend`) both build from. It contains no runtime logic of its own. It is data: test-case tables, API and permission contracts, and declarative rule registries. Several files are committed byte-for-byte in both backends, and some are also synced to the paired frontend. The aim is that the two backends produce the same product, not only the same rules.

## Key parts

- **`cases/`** hold shared test tables that each implementation runs against its own code, so neither side validates itself.
  - They cover authorization, crypto, env booleans, log redaction, money, email normalization, outbox backoff, permission-model version, rate-limit keys, request headers, security headers and SSRF.
  - The authorization, log-redaction and SSRF tables pair or weight their cases so a `deny` or `redact` row is not satisfied by an evaluator that refuses or hides everything.
- **`contracts/`** holds the API and permission contracts.
  - `openapi.root.yaml` is the root OpenAPI 3.1 document and the shared error-code catalogue.
  - `asyncapi.root.yaml`, `asyncapi.workers.yaml` and `asyncapi.domain-events.yaml` are the AsyncAPI preamble, the worker queues and the module-less domain events.
  - `authorization-keys.root.yaml` and `authorization-keys.kernel.yaml` hold the action vocabulary, scopes, step-up windows and `core` rules. `npm run regenerate` splices them with per-module fragments into the permission bundle.
  - `spectral.*.yaml` are the lint rulesets for the OpenAPI and AsyncAPI documents, whole and per module. They also check US-English names.
- **`rules/`** holds declarative registries for things no single module owns.
  - Defaults, jobs, outbox policy, rate-limit budgets and metrics.
  - Audit actions, cookies, image magic numbers, frontend link paths and preset roles.
  - Log redaction and semantic log names.
  - Several are inputs to `npm run regenerate`, which produces generated TypeScript, `docker/crontab` and merged YAML. Others are read directly, for example cookies by the log scrubber.
- **`scenarios/personas.root.yaml`** defines the demo login accounts. Modules add their own, and `npm run regenerate` merges them into `personas.generated.yaml`.

## How it connects

- **`src/modules/`** (including `access`, `account`, `locales`, `observability` and `webhooks`) contributes per-module fragments that sit beside this module's root files. Examples are `authorization.yaml`, `openapi.yaml`, `asyncapi.yaml`, `asyncapi.domain-events.yaml`, `personas.yaml` and `module.yaml` rate limits. The bundler and `npm run regenerate` merge them with the `shared/` roots. The `shared/` file for each of these is the root residual, and the module owns its own entries.
- **`scripts/audit/`** is a listed dependency. The evidence here doesn't show what it reads from `shared/`.
- **Repository root:** `npm run regenerate`, `lint:openapi:modules`, `lint:asyncapi:modules` and `lint:asyncapi:names` consume these files. `--check` is wired into `complete` and fails on drift in the permission bundle.
- **Paired frontend:** `frontend-links.root.yaml` is synced there (`sync:frontend`), and its tests walk the router against it.

## Where to start

- `shared/contracts/authorization-keys.root.yaml`: it shows the root-plus-fragment model that `contracts/` and `rules/` follow, and what `npm run regenerate` assembles.
- `shared/cases/authorization.cases.yaml`: it is the clearest example of how the twin backends are kept in step by a shared case table.

## Connected modules
```mermaid
flowchart LR
    m_shared["shared/"]
    m_scripts_audit["scripts/audit/<br/>27 files"]
    m_src_modules["src/modules/<br/>15 files"]
    m_src_modules_access["src/modules/access/<br/>18 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_locales["src/modules/locales/<br/>40 files"]
    m_src_modules_observability["src/modules/observability/<br/>29 files"]
    m_src_modules_webhooks["src/modules/webhooks/<br/>40 files"]
    m_shared --- m_scripts_audit
    m_shared --- m_src_modules
    m_shared --- m_src_modules_access
    m_shared --- m_src_modules_account
    m_shared --- m_src_modules_locales
    m_shared --- m_src_modules_observability
    m_shared --- m_src_modules_webhooks
    style m_shared stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts_audit|scripts/audit/]] · [[boilerplate-node-backend_src_modules|src/modules/]] · [[boilerplate-node-backend_src_modules_access|src/modules/access/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_locales|src/modules/locales/]] · [[boilerplate-node-backend_src_modules_observability|src/modules/observability/]] · [[boilerplate-node-backend_src_modules_webhooks|src/modules/webhooks/]]

## Files
- `shared/cases/authorization.cases.yaml` — A shared, language-neutral test-case table for authorization. Both `boilerplate-node-backend` (CASL) and `boilerplate-php-laravel-backend` (an evaluator over `spatie/laravel-permission`) commit it byte-for-byte and run every case against their own implementation. The two backends are "twins" only as far as this file says. It is deliberately weighted toward **deny** cases. Each `allow` exists as a control proving a neighbouring `deny` was earned by the rule and not by an evaluator that refuses everything.
- `shared/cases/crypto.cases.yaml` — Language-neutral test vectors for the project's crypto layer (pseudonyms, HKDF subkeys, key labels, and AES-256-GCM field decryption). Each "twin" implementation must open ciphertext sealed by independent `node:crypto` code (fixed IV), so no side validates itself against its own output. All keys and secrets are TEST-ONLY and public. The file's header points to `docs/understand/defences/http-and-caches.md` for background.
- `shared/cases/env-booleans.cases.yaml` — A shared, data-driven set of test cases that defines how a single word is read as a boolean in an environment variable, a query string or a form field. Matching is trimmed and case-insensitive. A word that isn't a boolean word is `invalid`. The file's comments give the reason: an env value that is set but wrong is a boot error, never a silent default.
- `shared/cases/log-redaction.cases.yaml` — A shared, language-neutral table of test cases that pins down what a log line hides. The header says it is run by BEnode and by the PHP twin against their own loggers, so both backends must redact identically. Each `redact` case is paired with a `keep` case that bounds it, which stops redaction from over-reaching. The mask itself is code in each backend. These rows only pin its behavior.
- `shared/cases/money.cases.yaml` — A shared, language-neutral table of test cases for money handling, where amounts are whole minor units. The ISO 4217 exponent table itself lives in `money.ts`. These cases define how every implementation must read that table and the helpers built on it. The default exponent is 2, with exceptions such as JPY/KRW/ISK at 0, KWD/BHD/IQD at 3 and CLF at 4.
- `shared/cases/normalize-email.cases.yaml` — A shared, data-driven test-case table for an email-to-mailbox normalizer. The mailbox is the address's delivery target and is used only to bucket budgets (e.g. rate limits), never to store or compare accounts. Each case pairs an input `email` with its expected `mailbox`.
- `shared/cases/outbox-backoff.cases.yaml` — A table of test cases for the outbox retry backoff. Each case gives a 1-based `failedAttempts` count and the expected `delayMs`, the milliseconds to wait after that many failed dispatches. The delay starts at 5 s, doubles on each failure, is capped at 1 h, and has no jitter. The file is data only, so any implementation can be checked against the same expectations.
- `shared/cases/permission-model-version.cases.yaml` — Shared test-case fixtures for computing the "permission-model version", a number a client uses to cache its permission rules. The version is the first 4 bytes of `sha256(sorted rule ids joined by "\n")`, read as a big-endian unsigned integer. Implementations (e.g. in different languages) can load these cases to check they produce identical versions.
- `shared/cases/rate-limit-keys.cases.yaml` — A shared, data-driven table of test cases describing how a request is bucketed by a rate-limit budget. Each case gives an input (IP, optional body, optional root secret) and the expected key, so any implementation of the rate-limit keying can be checked against the same expectations.
- `shared/cases/request-headers.cases.yaml` — A shared, data-only table of test cases for two request-header readers: how a write interprets `If-Match` (RFC 9110 §13.1.1) and how `x-request-id` is handled. Each case supplies a header value and the expected outcome, so any implementation can be checked against the same behavior.
- `shared/cases/security-headers.cases.yaml` — A shared, data-driven list of test cases describing the security headers every HTTP response must carry regardless of route. They reflect what `installSecurity` produces: helmet's defaults, with framing and `<base>` refused. A "twin" implementation sets the same headers with the same values, so this one file serves as the expected-behavior spec for both.
- `shared/cases/ssrf.cases.yaml` — A data-only table of test cases for the outbound-call (SSRF) guard. It defines what an outbound call may reach: https only, port 443 unless the operator allows more. The address rule is an allowlist. Only ordinary public unicast space is allowed, so special-purpose ranges are refused without being listed. All cases use literal IPs, so none needs DNS.
- `shared/contracts/asyncapi.domain-events.yaml` — AsyncAPI 3.0.0 contract for domain events that belong to no module. Today it holds only `outbox.event_dead`. Every other event is declared by its emitting module in `src/modules/<module>/asyncapi.domain-events.yaml`, and the bundler merges those into this section. It is a backend-only section. It never reaches the public AsyncAPI document, so the paired frontend never sees it. Events meant as promises to API clients are webhook events, which live in `asyncapi.webhooks.yaml`.
- `shared/contracts/asyncapi.root.yaml` — The service-level preamble of the AsyncAPI contract. It declares the facts about the backend as a whole (AsyncAPI version, application `id`, `info`, tags, default content type) once, instead of having each module restate them. It is the async twin of `openapi.root.yaml`.
- `shared/contracts/asyncapi.workers.yaml` — A standalone AsyncAPI 3.0.0 document for the `worker.*` queues that belong to no domain. These are application-level jobs such as sending email and digesting images. It is the async counterpart of what `openapi.root.yaml` files under `system`. The `info` block exists only so the file can be linted like a module contract with `npm run lint:asyncapi:modules`.
- `shared/contracts/authorization-keys.kernel.yaml` — Declares the authorization keys (rules) and key sets owned by the `core` module for the `Translation` subject. It lets modules gate reading and writing of an entity's translated fields without depending on the `locales` module being installed.
- `shared/contracts/authorization-keys.root.yaml` — The root residual of the generated permission bundle. It declares the action vocabulary, implication map, scopes and step-up windows, and it holds the app-level `core` rules. `npm run regenerate` splices the full bundle from this file plus one fragment per module (`src/modules/<name>/authorization.yaml`). Rules, sets and verbs are introduced in the owning fragment, not in the bundle. `--check` (wired into `complete`) fails the build if the bundle drifts. The file is committed byte-identical in `boilerplate-node-backend` and `boilerplate-php-laravel-backend`.
- `shared/contracts/openapi.root.yaml` — The root OpenAPI 3.1.0 document for the "Boilerplate API" (version `0.1.0`, AGPL-3.0-or-later). It is a codegen-oriented contract for multi-project, multi-language use (client/server stubs, DTOs, SDKs). It holds the API-wide rules and the shared catalogue of non-module error codes. Module fragments are bundled with it.
- `shared/contracts/spectral.asyncapi.modules.yaml` — A Spectral ruleset for linting a single AsyncAPI section on its own (`npm run lint:asyncapi:modules`). Sections such as `src/modules/<name>/asyncapi.yaml` and `shared/contracts/asyncapi.workers.yaml` are complete AsyncAPI documents but not complete APIs. Service-wide facts live once in the root contract document, so this ruleset turns off only the rules that would force each section to restate them.
- `shared/contracts/spectral.asyncapi.names.yaml` — A Spectral ruleset that enforces US English spelling for machine-read names in the bundled AsyncAPI contract. It is run via `npm run lint:asyncapi:names`. It mirrors the `names-in-us-english-*` rules in `spectral.yaml` (AIP-190, Zalando #103). Only names are checked. Prose is not.
- `shared/contracts/spectral.modules.yaml` — A Spectral ruleset for linting a single module's OpenAPI document in isolation (`npm run lint:openapi:modules`). Each `src/modules/<name>/openapi.yaml` is a valid OpenAPI document but not a complete API, so this ruleset extends the main ruleset and turns off only the rules that expect a document to describe the whole deployment.
- `shared/contracts/spectral.yaml` — Spectral lint ruleset for the project's OpenAPI 3.1 contracts. It extends `spectral:oas` and adds house rules for security declarations, error bodies, naming, date formats, nullability and string length bounds. Its aim is to catch contract drift that tools would otherwise ignore without complaint.
- `shared/rules/audit-actions.yaml` — Declares the audit actions that belong to no single module. The guards emit them for requests refused before any domain saw them, so no module could own them. Each entry is a wire string with a description of when it fires.
- `shared/rules/authorization-roles.root.yaml` — Root source for the preset roles every installation ships with, plus the audience sets that no module owns. `npm run regenerate` merges module contributions into `shared/rules/authorization-roles.generated.yaml`, which is committed byte-identical in the Node and PHP Laravel backends. Both seeders read it. This keeps the two backends producing the same product, not just agreeing on rules. The PHP side stores roles in a table via `spatie/laravel-permission`, and the Node side doesn't store them that way.
- `shared/rules/cookies.root.yaml` — A single declarative registry of the cookies the backend sets that no module owns. It is read by the code that sets each cookie (for its name and lifetime) and by the log scrubber (for the `secret` ones). `docs/understand/data-protection.md` links to it, and the paired frontend's `browser-storage.yaml` uses the same format for what the frontend stores itself.
- `shared/rules/defaults.yaml` — Holds the plain-number default values that both backends start from. Each value has a corresponding environment variable that overrides it. The number in this file is what an unset variable means. The file is not read at boot. According to its header comment, `npm run regenerate` generates a TypeScript defaults file from it.
- `shared/rules/frontend-links.root.yaml` — Declares the root-level rows of the frontend path table that the backend uses when building links in mail and sitemaps. Every path is a route in the paired frontend, placed under its `/<locale>/` prefix. The file exists so the backend and frontend share one list of paths. A path the frontend router doesn't have would be a 404 in a reader's inbox, so the frontend receives this file too (`sync:frontend`) and its tests walk the router against it.
- `shared/rules/images.yaml` — Declares the raster image formats an upload may be, identified by their leading bytes (magic numbers) rather than the client-supplied `Content-Type`. SVG is deliberately excluded because it is XML that browsers execute. It is a source-of-truth rules file, not read at runtime.
- `shared/rules/jobs.yaml` — Declares, as data, the kernel's scheduled jobs that belong to no module. A module's own jobs live in its own module definition under `jobs:` with the same fields. The file is not read at boot: `npm run regenerate` turns it into a generated TypeScript jobs file and, together with module jobs, into `docker/crontab`.
- `shared/rules/log-redaction.yaml` — Declares which log-line and trace-span fields must never appear in clear. It is a shared rule list of field names, split by how each category is treated. Keys are compared after normalisation (lowercase, `_` and `-` dropped), so one entry covers every spelling, e.g. `new_password`, `newPassword` and `new-password`.
- `shared/rules/metrics.yaml` — Declarative catalogue of every infrastructure metric: its name, kind, help text, label names and (for histograms) buckets. Dashboards and alert rules are written against these names, so they are kept as data that a twin copy of the codebase can reuse. Recording, `collect()` hooks and the metric registry remain in code. A module's own metrics live in its own `metrics.ts`, not here.
- `shared/rules/outbox.yaml` — Declares the default retry and retention policy for the transactional outbox as plain data, so the PHP twin can copy the same values. The file is not read at boot. `npm run regenerate` turns it into `src/kernel/outbox.ts`.
- `shared/rules/rate-limits.yaml` — Declares the kernel's rate-limit budgets as data: the browsing ("global") brake, the api-key brake and the image-upload brake. It keeps budget values (names, namespaces, env vars, defaults, window, audit mode) in one declarative place. Modules declare their own budgets in their `module.yaml` under `rateLimits:` using the same fields.
- `shared/rules/semantic-log-names.yaml` — Single source of truth mapping each camelCase field the code logs to the name it is written with in structured log lines. It uses standard OpenTelemetry semantic-convention names where the spec defines one, and `app.*` for custom attributes, so custom fields never sit on a standard namespace. `traceId` and `spanId` become top-level `trace_id` and `span_id`, matching the OpenTelemetry Logs Data Model and Grafana's Loki → Tempo link.
- `shared/scenarios/personas.root.yaml` — Defines the demo login accounts: who they are, what roles they hold, and what state they start in. It is the root persona file. Modules add their own accounts from their folders (`personas.yaml`), and `npm run regenerate` merges them into `shared/scenarios/personas.generated.yaml`. Ids, images, address books and filler customers stay in `scenarios/` code.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
