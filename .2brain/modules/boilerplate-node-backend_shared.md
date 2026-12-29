---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: shared/
files: 35
updated: 2026-12-29T05:31:33.216590+00:00
---

# shared/

## Purpose

`shared/` holds the language-neutral source material that keeps the Node backend (`boilerplate-node-backend`) and its PHP Laravel twin (`boilerplate-php-laravel-backend`) behaving identically. It contains three kinds of files: test-case tables both backends must pass, API and permission contracts, and declarative rules (defaults, roles, cookies, metrics and more) that are generated into code or read by seeders. Several files are committed byte-for-byte in both repositories.

## Key parts

- **`cases/` – shared test vectors.** Plain YAML tables that each implementation runs against its own code, so no twin is checked only against its own output.
  - Security and authorization: `authorization.cases.yaml` (deny-heavy, with `allow` controls), `security-headers.cases.yaml`, `ssrf.cases.yaml`, `log-redaction.cases.yaml`.
  - Crypto and keys: `crypto.cases.yaml` (test-only keys, ciphertexts sealed by independent `node:crypto` code), `permission-model-version.cases.yaml`, `rate-limit-keys.cases.yaml`.
  - Parsing and formatting: `env-booleans.cases.yaml`, `money.cases.yaml`, `normalize-email.cases.yaml`, `request-headers.cases.yaml` (`If-Match`, `x-request-id`), `outbox-backoff.cases.yaml`.
- **`contracts/` – API and permission contracts plus their lint rules.**
  - OpenAPI: `openapi.root.yaml` holds cross-cutting API rules and the shared error-code catalogue. A bundler merges it with each module's `openapi.yaml`.
  - AsyncAPI: `asyncapi.root.yaml` (service preamble), `asyncapi.domain-events.yaml` (module-less events such as `outbox.event_dead`) and `asyncapi.workers.yaml` (email and image `worker.*` queues).
  - Permissions: `authorization-keys.root.yaml` defines the permission rules, sets and vocabulary. `authorization-keys.kernel.yaml` adds the `Translation` subject for `core`. `npm run regenerate` splices these with per-module fragments into the generated bundle.
  - Spectral rulesets: `spectral.yaml` (house rules for the OpenAPI contract), `spectral.modules.yaml` and `spectral.asyncapi.modules.yaml` (lint a single module section), and `spectral.asyncapi.names.yaml` (US-English names).
- **`rules/` – declarative data for kernel-level concerns that no module owns.** Most files are inputs to `npm run regenerate`, which turns them into TypeScript or `docker/crontab`. They are not read at boot.
  - Operations: `defaults.yaml` (defaults that environment variables override), `outbox.yaml`, `rate-limits.yaml`, `jobs.yaml`, `metrics.yaml`.
  - Logging: `log-redaction.yaml` and `semantic-log-names.yaml` (OpenTelemetry-style field names).
  - Identity and access: `authorization-roles.root.yaml` (preset and `audience` roles, generated into a flat file both seeders read), `cookies.root.yaml`.
  - Content: `images.yaml` (accepted raster formats by magic number, no SVG), `frontend-links.root.yaml` (frontend paths used in mail and sitemap links), `audit-actions.yaml`.
- **`scenarios/personas.root.yaml`** – the root set of demo login accounts. Modules add their own persona files, and the merged result is generated.

Files named `*.root.yaml` are hand-edited roots that modules extend with their own fragments (`openapi.yaml`, `authorization.yaml`, `module.yaml`) before generation.

## How it connects

- **Repository root:** the `npm run` scripts named in these files (`regenerate`, `lint:openapi:modules`, `lint:asyncapi:modules`, `lint:asyncapi:names`, `sync:frontend`) are run from the root. They merge the `*.root.yaml` files with module fragments and write generated output. `sync:frontend` also copies `frontend-links.root.yaml` to the paired frontend.
- **`src/modules/site/` and `src/modules/admin-key/`:** these are among the modules whose own fragments sit beside the roots here. The module-level contract and rule files in the descriptions above (`src/modules/<name>/openapi.yaml`, `authorization.yaml`, `module.yaml`) are merged with the roots in `shared/`. The evidence doesn't say what site or admin-key contribute in particular.
- **`scripts/audit/`:** listed as a dependency, but the file descriptions give no detail on how it uses `shared/`. Treat the audit-related file `rules/audit-actions.yaml` as the likeliest point of contact, and check the scripts directly.
- **PHP twin:** its seeders read the generated roles file. Its tests and implementations load the `cases/` tables, and several `contracts/` and `rules/` files are committed there byte-identical.

## Where to start

- `shared/contracts/authorization-keys.root.yaml` – it defines the permission vocabulary and shows the root plus module-fragment pattern that much of `shared/` follows.
- `shared/cases/authorization.cases.yaml` – it shows how a case table pins behavior both backends must share, and it reads quickly.

## Connected modules
```mermaid
flowchart LR
    m_shared["shared/"]
    m_scripts_audit["scripts/audit/<br/>27 files"]
    m_src_modules_admin_key["src/modules/admin-key/<br/>6 files"]
    m_src_modules_site["src/modules/site/<br/>9 files"]
    m_shared --- m_scripts_audit
    m_shared --- m_src_modules_admin_key
    m_shared --- m_src_modules_site
    style m_shared stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts_audit|scripts/audit/]] · [[boilerplate-node-backend_src_modules_admin-key|src/modules/admin-key/]] · [[boilerplate-node-backend_src_modules_site|src/modules/site/]]

## Files
- `shared/cases/authorization.cases.yaml` — A shared, declarative list of authorization test cases that both backends (`boilerplate-node-backend`, using CASL, and `boilerplate-php-laravel-backend`, using an evaluator over `spatie/laravel-permission`) must answer identically. The file is committed byte-for-byte in both repositories, and each repository runs every case against its own implementation. It is deny-heavy by design: each `allow` is a control that shows the neighbouring `deny` was earned by the rule and not by an evaluator that refuses everything.
- `shared/cases/crypto.cases.yaml` — Language-neutral test vectors for the crypto and secrets layer. Each implementation ("twin") must reproduce the pseudonym, subkey and label values and must open ciphertexts sealed by independent `node:crypto` code (fixed IV). No twin therefore proves itself against its own output. All keys and secrets are test-only and public.
- `shared/cases/env-booleans.cases.yaml` — A shared, data-only table of test cases that defines how a single word is read as a boolean when it comes from an environment variable, a query string, or a form field. Parsing is trimmed and case-insensitive. Words that are not recognizably boolean map to `invalid`, so a set-but-wrong environment value is a boot error and never a silent default.
- `shared/cases/log-redaction.cases.yaml` — A shared, language-neutral test-case table that pins down what a log line hides. The header says it is run by BEnode and by the PHP twin against their own loggers, so both backends redact identically. The masking logic lives in code in each backend; these rows are what pins its behavior. Every `redact` case sits next to a `keep` case that bounds it.
- `shared/cases/money.cases.yaml` — A shared table of test cases for money handling, expressed as whole minor units. It defines how the ISO 4217 exponent table, which the header says stays in `money.ts`, must be read. The cases are data only, so any implementation can check itself against the same expectations.
- `shared/cases/normalize-email.cases.yaml` — A shared, data-driven test-case table for an email-to-mailbox normalizer. The mailbox is the address's delivery target and is used only to bucket budgets (e.g. rate limits), never to store or compare accounts. Each case pairs an input `email` with its expected `mailbox`.
- `shared/cases/outbox-backoff.cases.yaml` — Language-neutral table of test cases for the outbox retry backoff: how many milliseconds to wait after the Nth failed dispatch. The schedule is a 5 s base delay that doubles with each failure, capped at 1 hour, with no jitter. Implementations can load these cases to check they agree on the same schedule.
- `shared/cases/permission-model-version.cases.yaml` — Shared test-case data for computing a "permission-model version": the number a client uses to key its cached permission rules. The version is the first 4 bytes of `sha256` over the sorted rule ids joined by `"\n"`, read as a big-endian unsigned integer. Keeping the expected values in a language-neutral YAML file lets multiple implementations ("twins") be checked against the same cases.
- `shared/cases/rate-limit-keys.cases.yaml` — A shared, data-driven table of test cases describing how a request is bucketed by a rate-limit budget. Each case supplies an input (IP, optionally a request body and a test root secret) and the expected bucket key. Because it is plain YAML, any implementation or test suite can consume it to check the same bucketing behaviour.
- `shared/cases/request-headers.cases.yaml` — A shared, language-neutral table of test cases for how the service interprets two request headers: `If-Match` (RFC 9110 §13.1.1) and `x-request-id`. Each case gives an input header and the expected parsed outcome, so every implementation can be checked against the same expectations.
- `shared/cases/security-headers.cases.yaml` — A shared, declarative list of test cases that pins down the security headers every response must carry, regardless of route. They come from `installSecurity`, which uses helmet's defaults but refuses framing and `<base>`. The comments say a "twin" implementation sets the same headers with the same values, so this one file drives both.
- `shared/cases/ssrf.cases.yaml` — A declarative table of test cases for an outbound-call SSRF guard. The policy being specified is: https only, port 443 unless the operator allows more, and only ordinary public unicast addresses allowed. The address rule is an allowlist, so special-purpose ranges are refused without being listed individually. All cases use literal IPs, so none needs DNS.
- `shared/contracts/asyncapi.domain-events.yaml` — AsyncAPI 3.0.0 contract for domain events that belong to no module. Today it declares only the outbox's own `outbox.event_dead`. Every other event is declared by its emitting module in `src/modules/<module>/asyncapi.domain-events.yaml` and merged into this section by the bundler. It is a backend-only section: it never reaches the public contract, so the paired frontend never sees it.
- `shared/contracts/asyncapi.root.yaml` — The preamble of the service's AsyncAPI contract. It declares the facts about the service itself (spec version, application `id`, `info` prose, tags, default content type) once, so no domain module has to restate them. It is the async twin of `openapi.root.yaml`.
- `shared/contracts/asyncapi.workers.yaml` — A standalone AsyncAPI 3.0.0 document for the `worker.*` queues that belong to no domain: email delivery and image digesting. It is the async counterpart of what `openapi.root.yaml` files under `system`. Sending an email is a verb rather than a domain, so its contract sits beside the root instead of inside whichever module enqueues the most jobs. Webhook delivery is not here. It is webhooks' own queue, in `src/modules/webhooks/asyncapi.internal.yaml`.
- `shared/contracts/authorization-keys.kernel.yaml` — Declares the authorization keys (rules) and permission sets owned by the `core` module for the `Translation` subject. It makes translating an entity's fields a separately grantable permission, distinct from changing the entity itself.
- `shared/contracts/authorization-keys.root.yaml` — The root residual of the shared permission bundle: it defines every permission rule and permission set that exists, along with the vocabulary around them (actions, implications, scopes, step-up tiers). The final bundle is generated. `npm run regenerate` splices this file together with one `src/modules/<name>/authorization.yaml` fragment per owning module. This file itself holds the app-level `core` rules and the markers where fragments are joined. The same bytes are committed in `boilerplate-node-backend` and `boilerplate-php-laravel-backend`.
- `shared/contracts/openapi.root.yaml` — The root OpenAPI 3.1.0 document ("Boilerplate API", version `0.1.0`, AGPL-3.0-or-later) for a codegen-oriented, multi-language contract. It holds the cross-cutting API rules and the shared catalogue of error codes that belong to no single module. Module-specific paths and codes live in each module's own `openapi.yaml` fragment, and a bundler merges the fragments with this root.
- `shared/contracts/spectral.asyncapi.modules.yaml` — A Spectral ruleset (run via `npm run lint:asyncapi:modules`) for linting a single section of the AsyncAPI contract on its own. Sections such as `src/modules/<name>/asyncapi.yaml` and `shared/contracts/asyncapi.workers.yaml` are complete AsyncAPI documents but not complete APIs. Service-wide facts (tag list, id, `info` prose) are declared once in `asyncapi.root.yaml`. This ruleset turns off only the rules that would make a section restate those facts. It is the async counterpart of `spectral.modules.yaml`.
- `shared/contracts/spectral.asyncapi.names.yaml` — A Spectral ruleset that checks that machine-read names in the bundled AsyncAPI contract are spelled in US English. It is run with `npm run lint:asyncapi:names`. It mirrors the `names-in-us-english-*` rules in `spectral.yaml` (AIP-190, Zalando #103). It deliberately has no `extends`, because the parser's own rules already run in `lint:asyncapi`. Prose such as descriptions is not checked.
- `shared/contracts/spectral.modules.yaml` — Spectral ruleset for linting a single module's OpenAPI document (`src/modules/<name>/openapi.yaml`) on its own, run via `npm run lint:openapi:modules`. A module file is a complete OpenAPI document but not a complete API, because the tag list, servers and `info` prose are declared once in `shared/contracts/openapi.root.yaml`. This ruleset turns off only the rules that expect a module to be the whole API.
- `shared/contracts/spectral.yaml` — The Spectral lint ruleset for the project's OpenAPI 3.1 contract. It extends `spectral:oas` and adds house rules that enforce operation metadata, security declarations, error and success body shapes, naming conventions and field-level constraints. Each rule is a contract lint with `severity: error`.
- `shared/rules/audit-actions.yaml` — Declares the audit actions that belong to no module. Guards emit these for requests refused before any domain saw them, so no single module could own them. Each entry is a wire string with a description of when it fires.
- `shared/rules/authorization-roles.root.yaml` — This file is the hand-edited root of `shared/rules/authorization-roles.generated.yaml`. It defines the preset roles every installation ships with, plus the `audience` roles that describe what a request is before any staff role is added. Modules can extend it from their own `authorization-roles.yaml` by declaring roles, granting sets, or wording them. `npm run regenerate` merges these into a flat file with no inheritance. The generated file is committed byte-identical in the Node and PHP Laravel backends, and both seeders read it. This keeps the two backends producing the same product, because their role storage differs: PHP uses `spatie/laravel-permission` tables and Node does not.
- `shared/rules/cookies.root.yaml` — Declares every cookie the backend sets that no module owns, in one place. The code that sets each cookie reads its name and lifetime from here, and the log scrubber reads the `secret` ones. `docs/understand/data-protection.md` links to this file. The frontend's `browser-storage.yaml` uses the same format for what the frontend stores itself.
- `shared/rules/defaults.yaml` — Holds the plain-number defaults that both backends start from. Each value has a matching environment variable that overrides it, and the number in this file is what an unset variable means. The file is not read at boot: `npm run regenerate` generates a TypeScript defaults file from it.
- `shared/rules/frontend-links.root.yaml` — Declares the root-level rows of the table of frontend paths that the backend puts in mail and sitemap links, under the paired frontend's `/<locale>/`. Each path must be a real route in the frontend. A path the router lacks would be a 404 in the reader's inbox. So the frontend also receives this file (`sync:frontend`), and its tests walk the router against it.
- `shared/rules/images.yaml` — Declares which raster image formats an upload may be, identified by their leading bytes (magic numbers) rather than the client-supplied `Content-Type`. SVG is deliberately excluded because browsers execute it as XML. It is the source of truth for upload image validation.
- `shared/rules/jobs.yaml` — Declares the kernel's own scheduled jobs as data — those that belong to no module. A module's jobs live in its `module.yaml` under `jobs:` with the same fields. The file is not read at boot. `npm run regenerate` generates TypeScript from it and, together with module jobs, `docker/crontab`.
- `shared/rules/log-redaction.yaml` — Declares which log-line and trace-span keys must never appear in clear. It is a shared rule list: one set of key names that logging and tracing redaction (and a "twin" implementation) read. Keys are compared after normalisation (lowercase, `_` and `-` dropped), so `new_password`, `newPassword` and `new-password` all match one entry.
- `shared/rules/metrics.yaml` — Declarative catalogue of every infrastructure metric: its name, kind, help text, label names and (for histograms) buckets. Dashboards and alert rules are written against these names, so they are kept as data that a twin can copy. Recording, `collect()` hooks and the registry remain in code. A module's own metrics stay in its own `metrics.ts`.
- `shared/rules/outbox.yaml` — Declares the default retry-policy values for the transactional outbox as plain data. The comment describes it as the source the PHP twin copies. It is not read at boot. `npm run regenerate` uses it to write a generated TypeScript file in `src/kernel/`.
- `shared/rules/rate-limits.yaml` — Declares the kernel's rate-limit budgets as data: the browsing brake (`global`), the api-key brake (`apiKey`) and the upload brake (`uploads`). It keeps budget values (names, env vars, defaults, windows, audit mode) in one declarative place, separate from the behavior code. Modules declare their own budgets in their `module.yaml` under `rateLimits:`, using the same fields.
- `shared/rules/semantic-log-names.yaml` — Single source of truth mapping each camelCase field the code logs to the name it is written with in structured log lines. It uses standard OpenTelemetry semantic-convention names where the spec defines one, and `app.*` for custom attributes, so custom fields never sit on a standard namespace. `traceId` and `spanId` become top-level `trace_id` and `span_id`, matching the OpenTelemetry Logs Data Model and Grafana's Loki → Tempo link.
- `shared/scenarios/personas.root.yaml` — Declares the demo login accounts: who they are, which roles they hold, and what state they start in. This is the root set. Modules add their own accounts from a persona file in their own folder, and `npm run regenerate` merges everything into a generated personas file under `shared/scenarios/`. Ids, images, address books and filler customers are not here. They stay in `scenarios/` code.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
