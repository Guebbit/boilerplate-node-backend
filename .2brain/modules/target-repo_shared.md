---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: shared/
files: 26
updated: 2026-12-19T06:42:35.931706+00:00
---

# shared/

## Purpose

`shared/` holds the language-neutral artifacts that the Node backend (`boilerplate-node-backend`) and the PHP/Laravel backend (`boilerplate-php-laravel-backend`) both use. Most of it is committed byte-identical in both repositories. It has three parts: the permission vocabulary, the API contracts and their lint rules, and data-only test-case tables that each backend must answer identically. It also holds the demo login personas.

## Key parts

- **Permission catalogue**
  - `authorization-keys.generated.yaml` is the single catalogue of rules, actions, scopes and step-up tiers.
  - `npm run regenerate` builds it from per-module `authorization.yaml` fragments plus `contracts/authorization-keys.root.yaml`. That root file holds the action vocabulary, scopes, step-up windows and splice markers.
  - `contracts/authorization-keys.kernel.yaml` declares the `Translation` subject rules owned by `core`.
  - `--check` fails the build if the bundle drifts from its fragments.
- **API contracts (`contracts/`)**
  - `openapi.root.yaml` is the OpenAPI 3.1.0 root. It holds the API-wide `info`, conventions and the error-code catalogue for codes that belong to no module. Module fragments are bundled into it.
  - `asyncapi.root.yaml` is the AsyncAPI preamble and holds no channels.
  - `asyncapi.workers.yaml` covers the `worker.*` queues (email delivery, image digesting).
  - `asyncapi.domain-events.yaml` declares only the outbox's own `outbox.event_dead`. Other domain events live in each emitting module.
- **Spectral lint rulesets (`contracts/spectral.*.yaml`)**
  - `spectral.yaml` is the main OpenAPI gate.
  - `spectral.modules.yaml` lints a single module's OpenAPI file.
  - `spectral.asyncapi.modules.yaml` lints a single AsyncAPI section.
  - `spectral.asyncapi.names.yaml` checks US English spelling of names.
- **Shared test cases (`cases/*.cases.yaml`)**
  - These are data tables that every implementation loads and must satisfy. Many pair a deny, redact or other negative case with a control case that bounds it.
  - Authorization: `authorization.cases.yaml` and `permission-model-version.cases.yaml`.
  - Crypto: `crypto.cases.yaml`, whose ciphertexts were sealed by independent `node:crypto` code, so no twin checks itself against its own output.
  - Security and transport: `security-headers`, `ssrf`, `request-headers`, `rate-limit-keys` and `normalize-email`.
  - Logging and environment: `log-redaction` and `env-booleans`.
  - Money and queues: `money` and `outbox-backoff`.
- **Scenarios (`scenarios/`)**
  - `personas.root.yaml` is the root set of demo accounts. Modules add their own persona files.
  - `personas.generated.yaml` is the merged output of `npm run regenerate` and must not be edited by hand.
  - `schemas/personas.generated.schema.json` is a generated JSON Schema for validating persona fixtures.

## How it connects

The dependency graph links `shared/` to `src/`, `shared/rules/`, `scripts/audit/`, and the module folders `access`, `account`, `api-keys`, `audit-logs`, `locales`, `notes`, `observability`, `users` and `webhooks` under `src/modules/`. The documented evidence supports only the following relationships:

- Modules contribute fragments that are merged into the generated files here. These are `src/modules/<name>/authorization.yaml`, `openapi.yaml`, `asyncapi.yaml`, `asyncapi.domain-events.yaml` and persona files. `npm run regenerate` and the bundler do the merging.
- The generated bundles are produced by the build tooling and checked with `--check`.
- The Spectral rulesets are run through `npm run lint:openapi:modules`, `lint:asyncapi:modules` and `lint:asyncapi:names` against module and bundled contracts.
- `src/` implementations are checked against the case tables. The cases cover the money exponent table that stays in `money.ts`, and the permission and logging behavior.

The sources don't say how `shared/rules/` and `scripts/audit/` use these files, so this page doesn't describe that.

## Where to start

- `authorization-keys.generated.yaml`, together with `contracts/authorization-keys.root.yaml`. They define the permission vocabulary that both backends depend on, and show the root-plus-fragments pattern behind the other generated files.
- `cases/authorization.cases.yaml`. It is a good example of how the shared case tables work, including the deny-heavy design where each `allow` acts as a control.

## Connected modules
```mermaid
flowchart LR
    m_shared["shared/"]
    m_scripts_audit["scripts/audit/<br/>29 files"]
    m_shared_rules["shared/rules/<br/>27 files"]
    m_src["src/<br/>64 files"]
    m_src_modules_access["src/modules/access/<br/>21 files"]
    m_src_modules_account["src/modules/account/<br/>182 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>34 files"]
    m_src_modules_audit_logs["src/modules/audit-logs/<br/>23 files"]
    m_src_modules_locales["src/modules/locales/<br/>55 files"]
    m_src_modules_notes["src/modules/notes/<br/>53 files"]
    m_src_modules_observability["src/modules/observability/<br/>44 files"]
    m_src_modules_users["src/modules/users/<br/>72 files"]
    m_src_modules_webhooks["src/modules/webhooks/<br/>72 files"]
    m_shared --- m_scripts_audit
    m_shared --- m_shared_rules
    m_shared --- m_src
    m_shared --- m_src_modules_access
    m_shared --- m_src_modules_account
    m_shared --- m_src_modules_api_keys
    m_shared --- m_src_modules_audit_logs
    m_shared --- m_src_modules_locales
    m_shared --- m_src_modules_notes
    m_shared --- m_src_modules_observability
    m_shared --- m_src_modules_users
    m_shared --- m_src_modules_webhooks
    style m_shared stroke-width:3px
```

[[target-repo_scripts_audit|scripts/audit/]] · [[target-repo_shared_rules|shared/rules/]] · [[target-repo_src|src/]] · [[target-repo_src_modules_access|src/modules/access/]] · [[target-repo_src_modules_account|src/modules/account/]] · [[target-repo_src_modules_api-keys|src/modules/api-keys/]] · [[target-repo_src_modules_audit-logs|src/modules/audit-logs/]] · [[target-repo_src_modules_locales|src/modules/locales/]] · [[target-repo_src_modules_notes|src/modules/notes/]] · [[target-repo_src_modules_observability|src/modules/observability/]] · [[target-repo_src_modules_users|src/modules/users/]] · [[target-repo_src_modules_webhooks|src/modules/webhooks/]]

## Files
- `shared/authorization-keys.generated.yaml` — The single catalogue of every permission rule, action, scope and step-up tier in the system. It is generated by `npm run regenerate` from per-module fragments (`src/modules/<name>/authorization.yaml`) plus a root residual for app-level `core` rules. It is committed byte-identical in the Node and Laravel backends so both share one permission vocabulary. `--check` (wired into `complete`) fails the build if the bundle drifts from its fragments.
- `shared/cases/authorization.cases.yaml` — A language-neutral table of authorization test cases that both backends (`boilerplate-node-backend`, using CASL, and `boilerplate-php-laravel-backend`, using an evaluator over `spatie/laravel-permission`) must answer identically. The file is committed byte-for-byte in both repositories, and each runs every case against its own implementation. It deliberately favors deny cases. Each `allow` exists as a control proving that the neighbouring `deny` came from the rule and not from an evaluator that refuses everything.
- `shared/cases/crypto.cases.yaml` — Language-neutral test vectors for the project's crypto and secrets scheme. Each implementation ("twin") loads these cases and must reproduce the digests and subkeys, and open the ciphertexts. The ciphertexts were sealed by independent `node:crypto` code with a fixed IV, so no twin proves itself against its own output. All keys and secrets are TEST-ONLY and public.
- `shared/cases/env-booleans.cases.yaml` — A shared, data-driven test-case table that defines how a single word is read as a boolean when it comes from an environment variable, a query string, or a form field. It pins down the accepted vocabulary so that every implementation consuming the file parses booleans identically.
- `shared/cases/log-redaction.cases.yaml` — A shared, language-neutral table of test cases that pins what a log line hides. It is run by BEnode and by the PHP twin against their own loggers, so both backends redact the same way. Each `redact` case sits next to a `keep` case that bounds it.
- `shared/cases/money.cases.yaml` — A shared, language-neutral table of test cases for money handling, where money is whole minor units (e.g. cents). It pins down how both sides must read the ISO 4217 exponent table, which itself stays in `money.ts`. Exponent 2 is the default; the file records the deviations (JPY/KRW/ISK 0, KWD/BHD/IQD 3, CLF 4) and the currencies where this project deliberately differs from CLDR/`Intl` (HUF, IDR, COP, PKR, LBP are 2 here; IQD is 3).
- `shared/cases/normalize-email.cases.yaml` — A shared, data-driven test-case table for an email-to-mailbox normalizer. The mailbox is the address's delivery target and is used only to bucket budgets (e.g. rate limits), never to store or compare accounts. Each case pairs an input `email` with its expected `mailbox`.
- `shared/cases/outbox-backoff.cases.yaml` — A table of test cases for the outbox retry backoff. Each case gives a 1-based `failedAttempts` count and the expected `delayMs`, the milliseconds to wait after that many failed dispatches. The delay starts at 5 s, doubles on each failure, is capped at 1 h, and has no jitter. The file is data only, so any implementation can be checked against the same expectations.
- `shared/cases/permission-model-version.cases.yaml` — Shared test-case fixtures for computing the "permission-model version", a number a client uses to cache its permission rules. The version is the first 4 bytes of `sha256(sorted rule ids joined by "\n")`, read as a big-endian unsigned integer. Implementations (e.g. in different languages) can load these cases to check they produce identical versions.
- `shared/cases/rate-limit-keys.cases.yaml` — A shared, data-driven table of test cases describing how a request is bucketed by a rate-limit budget. Each case gives an input (IP, optional body, optional root secret) and the expected key, so any implementation of the rate-limit keying can be checked against the same expectations.
- `shared/cases/request-headers.cases.yaml` — A shared, data-only table of test cases for two request-header readers: how a write interprets `If-Match` (RFC 9110 §13.1.1) and how `x-request-id` is handled. Each case supplies a header value and the expected outcome, so any implementation can be checked against the same behavior.
- `shared/cases/security-headers.cases.yaml` — A shared, declarative list of test cases describing the security headers that every response must carry regardless of route. The headers come from `installSecurity` with helmet's defaults. A "twin" implementation sets the same headers with the same values, so both are checked against this one file.
- `shared/cases/ssrf.cases.yaml` — A shared, data-only test-case table for the outbound-call (SSRF) policy: what an outbound call may reach. The policy is https only, port 443 unless the operator allows more. The address rule is an allowlist: only ordinary public unicast space is allowed, so special-purpose ranges are refused without being listed individually. All cases use literal IPs, so none needs DNS.
- `shared/contracts/asyncapi.domain-events.yaml` — AsyncAPI 3.0.0 contract for domain events that belong to no module. Today it declares only the outbox's own `outbox.event_dead`. All other domain events are declared by their emitting module in `src/modules/<module>/asyncapi.domain-events.yaml` and merged into this section by the bundler.
- `shared/contracts/asyncapi.root.yaml` — The preamble of the service's AsyncAPI contract. It holds the facts about the service as a whole (spec version, application `id`, `info` prose, tags, default content type) and deliberately holds no channels. It is the async twin of `openapi.root.yaml`. A bundler merges it with the per-domain sections to produce the full contract and a public one.
- `shared/contracts/asyncapi.workers.yaml` — A standalone AsyncAPI 3.0.0 document for the `worker.*` queues that belong to no domain (email delivery and image digesting). It is the async counterpart of what `openapi.root.yaml` files under `system`. It sits beside the root contract rather than inside a module, because sending an email is a verb that any module may need and the app should still make sense with no modules.
- `shared/contracts/authorization-keys.kernel.yaml` — Declares the authorization keys (rules) and permission sets for the `Translation` subject, owned by the `core` module. It gates reading and writing an entity's translated fields, separately from the entity itself and from `Locale`.
- `shared/contracts/authorization-keys.root.yaml` — This file is the shared, generated root of the permission model: the action vocabulary, scopes, step-up windows, and the splice markers for rules and permission sets. `npm run regenerate` builds the full bundle from this root residual plus one `authorization.yaml` fragment per owning module, and `--check` fails the build if the bundle drifts. The file is committed byte-identical in `boilerplate-node-backend` and `boilerplate-php-laravel-backend`.
- `shared/contracts/openapi.root.yaml` — Root OpenAPI 3.1.0 document ("Boilerplate API", version `0.1.0`, AGPL-3.0-or-later) for a codegen-oriented contract. It holds the API-wide `info` and the conventions that apply to every operation. It also holds the error-code catalogue for codes that belong to no single module. Module-owned fragments are bundled into it.
- `shared/contracts/spectral.asyncapi.modules.yaml` — A Spectral ruleset for linting a single AsyncAPI section on its own (`npm run lint:asyncapi:modules`). Sections such as `src/modules/<name>/asyncapi.yaml` and `shared/contracts/asyncapi.workers.yaml` are complete AsyncAPI documents but not complete APIs. Service-wide facts live once in the root contract document, so this ruleset turns off only the rules that would force each section to restate them.
- `shared/contracts/spectral.asyncapi.names.yaml` — A Spectral ruleset, run via `npm run lint:asyncapi:names`, that checks the machine-read names in the bundled AsyncAPI contract are spelled in US English. It is the AsyncAPI counterpart of the `names-in-us-english-*` rules in `spectral.yaml` (AIP-190, Zalando #103). Only names are checked. Prose is not.
- `shared/contracts/spectral.modules.yaml` — Spectral ruleset for linting a single module's OpenAPI document (`src/modules/<name>/openapi.yaml`) on its own, run via `npm run lint:openapi:modules`. Module files are valid OpenAPI documents but not complete APIs, so this ruleset extends the main ruleset and disables only the rules that expect a whole-API document.
- `shared/contracts/spectral.yaml` — Spectral lint ruleset for the project's OpenAPI 3.1 contracts. It extends `spectral:oas` and layers on house rules for operation metadata, error and success body shapes, naming conventions, and field-level quality (dates, string length). Violations are mostly set to `error`, so the ruleset works as a contract gate.
- `shared/scenarios/personas.generated.yaml` — Generated list of demo login accounts: who each persona is, what roles it holds, and what state it starts in. It is produced by `npm run regenerate` from `shared/scenarios/personas.root.yaml` plus every module's persona file, and must not be edited by hand. Passwords are public on purpose, because they only reach demo data and generated API client collections, never a deployed database. `NODE_SEED_<NAME>_PASSWORD` overrides a password per account.
- `shared/scenarios/personas.root.yaml` — Declares the root set of demo login accounts: who each persona is, which roles it holds, and what state it starts in. Modules can add their own accounts from their own folders, and `npm run regenerate` merges them into `shared/scenarios/personas.generated.yaml`. Passwords are public on purpose, since they only reach demo data and generated API client collections, never a deployed database.
- `shared/scenarios/schemas/personas.generated.schema.json` — A generated JSON Schema (draft 2020-12) describing the shape of the "personas" scenario data: a staff TOTP secret plus a set of named test accounts. It lets tooling validate persona fixtures. The `.generated` name suggests it is produced from another source (likely a typed schema) and should not be edited by hand.

---
[[target-repo_INDEX|← target-repo index]]
