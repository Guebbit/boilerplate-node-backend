---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/config/
files: 20
updated: 2026-12-29T05:36:57.465442+00:00
---

# src/infrastructure/config/

## Purpose

This module is the one layer that reads the process environment and the rule tables shared by both backends. It turns environment variables into typed, validated configuration. It also loads and validates the YAML rule files under the repo-root `shared/` directory. The aim is that the environment is read and checked in one place, and the rest of the code only sees typed results.

## Key parts

- **Environment store (`store.ts`, `secret-files.ts`, `dotenv.ts`)**
  - `store.ts` freezes a snapshot of `process.env` on first read, layers overrides on top, and exposes the merged result. It is the only place the environment is read or overridden. Its state lives on `globalThis`, so a `jest.resetModules()` re-import sees the same store.
  - `secret-files.ts` resolves `NODE_X_FILE=/path` into `NODE_X=<secret>`. Secrets then stay out of `docker inspect` and out of child processes' environments. The store runs it over the merged environment.
  - `dotenv.ts` loads `.env` into `process.env` and tells the store to re-read. Entry points import it first, so the store never snapshots an environment that lacks `.env` values.
- **Config declaration (`define.ts`, `fields.ts`)**
  - `defineConfig` turns one owner's slice of the environment into a typed, memoised accessor. A slice has a name, a shape of `Field`s keyed by variable name, and an optional cross-field check.
  - `assertConfigIn` is the boot gate. It validates every slice and reports all problems together.
  - `fields.ts` holds the field builders. Values are trimmed and a blank value counts as unset. A value that is set but invalid is reported as an issue, not replaced by a fallback. Presence rules (length, placeholder, production-only) are stored as data and checked at boot, not on every read.
- **Shared rules (`shared-rules/`)**
  - `load.ts` loads YAML from the repo-root `shared/` directory. It validates each file against a Zod schema once at boot, so a malformed file fails startup instead of a request.
  - `registry.ts` is the single list of every shared rules file with its schema. The `regenerate` step reads it to write `shared/rules/schemas/<name>.generated.schema.json`, plus a generated TypeScript file for entries that declare one. `generate-spec.ts` holds the types and a Zod helper for declaring that generation. `load.ts`, `registry.ts` and `generate-spec.ts` use relative imports only.
  - The remaining files each define the Zod schema for one rules file. They cover the following:
    - audit actions
    - cookies
    - defaults
    - frontend links
    - images
    - jobs
    - log redaction
    - metrics
    - outbox
    - rate limits
    - semantic log names
    - step-up
  - These files describe data shape only. Behaviour such as redaction logic, job `run`, or rate-limit bucketing stays in code elsewhere.

## How it connects

The dependency graph links this module to the repository root, `scripts/` (including `ci`, `contracts` and `docs`), `src/app`, `src/kernel`, `src/modules/*` (`admin-key`, `notes`, `site`) and the sibling infrastructure modules. Only some of these links are documented here:

- **Repo root:** the YAML files live under the repo-root `shared/` directory. `dotenv.ts` reads `.env` from the working directory.
- **`src/kernel/`:** `JobDeclaration` in `@kernel/registry` combines the job data schema with code. `src/kernel/permissions.ts` owns the rest of the `shared/authorization-keys.generated.yaml` document. This module validates only its `stepUp:` block.
- **Module descriptors:** the job and rate-limit schemas also validate the `jobs:` and `rateLimits:` blocks of each module's YAML descriptor. `RateLimitBudget` in `@types` combines the rate-limit data with code.
- **Entry points and consumers:** entry points import `dotenv.ts` first. Other layers, such as observability, security, persistence and HTTP, are linked in the graph. They read their settings through `defineConfig` slices and the shared-rule tables instead of reading `process.env` themselves. The evidence does not show which slices each layer defines.
- **Twin backend:** several schemas (images, defaults, metrics, rate limits) are written so a counterpart "twin" backend can read the same data. The images schema is also written into a shared JSON schema.

## Where to start

- `define.ts`: it shows the config model (slice, fields, memoised accessor, boot gate) that other code builds on.
- `shared-rules/load.ts` together with `shared-rules/registry.ts`: they show how the shared YAML rule files are loaded, validated and registered.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_config["src/infrastructure/config/"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_ci["scripts/ci/<br/>7 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src["src/<br/>10 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_i18n["src/infrastructure/i18n/<br/>8 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_infrastructure_security["src/infrastructure/security/<br/>7 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_admin_key["src/modules/admin-key/<br/>6 files"]
    m_src_infrastructure_config --- m_scripts
    m_src_infrastructure_config --- m_scripts_ci
    m_src_infrastructure_config --- m_scripts_contracts
    m_src_infrastructure_config --- m_scripts_docs
    m_src_infrastructure_config --- m_src
    m_src_infrastructure_config --- m_src_app
    m_src_infrastructure_config --- m_src_infrastructure_adapters
    m_src_infrastructure_config --- m_src_infrastructure_http
    m_src_infrastructure_config --- m_src_infrastructure_i18n
    m_src_infrastructure_config --- m_src_infrastructure_observability
    m_src_infrastructure_config --- m_src_infrastructure_persistence
    m_src_infrastructure_config --- m_src_infrastructure_runtime
    m_src_infrastructure_config --- m_src_infrastructure_security
    m_src_infrastructure_config --- m_src_kernel
    m_src_infrastructure_config --- m_src_modules_admin_key
    style m_src_infrastructure_config stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_ci|scripts/ci/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_i18n|src/infrastructure/i18n/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_infrastructure_security|src/infrastructure/security/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · … and 3 more

## Files
- `src/infrastructure/config/define.ts` — Defines `defineConfig`, which turns one owner's slice of the environment into a typed, memoised accessor. A slice has a name, a shape of `Field`s keyed by environment variable name, and an optional cross-field check. The environment is read and validated in one layer, and the rest of the code reads the typed result. A boot gate (`assertConfigIn`) validates every slice at once and reports all problems together.
- `src/infrastructure/config/dotenv.ts` — A side-effect-only module that loads `.env` from the working directory into `process.env`, then tells the config store to re-read the environment. Entry points import it first so the store never freezes a snapshot of `process.env` that is missing `.env` values.
- `src/infrastructure/config/fields.ts` — Defines the field builders that configuration slices use to declare environment variables. Every field is read through one parser. A value is trimmed, and a blank value counts as unset. A value that is set but invalid is reported as an issue, never silently replaced by a fallback. Presence rules (length, placeholder, production-only) are stored as data on the field. They are checked at boot, not on every read, because a developer machine may legitimately leave a secret unset.
- `src/infrastructure/config/secret-files.ts` — Implements "secrets as files": a variable `NODE_X_FILE=/run/secrets/x` stands in for `NODE_X=<secret>`. This keeps secrets out of `docker inspect` and out of child processes' environments. The config store runs it over its merged environment, so downstream slices, checks and presence rules only see the resolved values.
- `src/infrastructure/config/shared-rules/audit-actions.ts` — Defines the Zod schema for `shared/rules/audit-actions.yaml`, which lists audit actions that don't belong to any module. It validates that file's structure so malformed action names are rejected when the rules are loaded.
- `src/infrastructure/config/shared-rules/cookies.ts` — Defines the Zod schemas for the cookie inventory: every cookie (or, in the frontend's own file, browser storage item) an app sets. One row format serves both the per-module fragment files and the joined generated inventory. It uses relative imports only (see `load.ts`).
- `src/infrastructure/config/shared-rules/defaults.ts` — Defines the Zod schema for `shared/rules/defaults.yaml`, which holds the plain-number defaults that both backends start from. Each value can be overridden by an environment variable, and the twin backend reads the same numbers.
- `src/infrastructure/config/shared-rules/frontend-links.ts` — Defines the Zod schema for `shared/rules/frontend-links.generated.yaml`. That file lists the frontend paths that mails link to (and a sitemap, where the `sitemap` module exists), the staff screens that work-notice mails point at, and public pages that take no id. The YAML is assembled from a root file plus one `frontend-links.yaml` per module, so which rows exist depends on which modules are present.
- `src/infrastructure/config/shared-rules/generate-spec.ts` — Defines the types a shared-rules file uses to declare how it becomes a committed `as const` TypeScript file, plus one Zod schema helper for the `keyed-list` shape. It is read by the `regenerate` step only, never at runtime. It uses relative imports only (see `load.ts`).
- `src/infrastructure/config/shared-rules/images.ts` — Defines the Zod schema for `shared/rules/images.yaml`. That file lists the accepted image formats, each identified by its leading bytes ("magic numbers"), and the version segment used in thumbnail paths. The schema is also written into a shared JSON schema that a "twin" (a counterpart consumer) reads, so some details are kept deliberately explicit.
- `src/infrastructure/config/shared-rules/jobs.ts` — Defines the Zod schemas for a scheduled job's *data*, as written in `shared/rules/jobs.yaml` (the kernel's jobs) and in the `jobs:` block of each module's YAML descriptor. It covers only what the crontab, the ops table and the stale-job alerts need: name, cron schedule, summary and `staleAfter`. Behaviour (`run`, the lease, what the job needs booted) stays in code. `JobDeclaration` in `@kernel/registry` combines this data with that code.
- `src/infrastructure/config/shared-rules/load.ts` — Loads rule tables shared by both backends from YAML files under the repo-root `shared/` directory. Each file is parsed and validated against a Zod schema once, at boot, so a malformed file fails startup instead of a request.
- `src/infrastructure/config/shared-rules/log-redaction.ts` — Defines the Zod schema for `shared/rules/log-redaction.yaml`. That file declares which log keys are credentials, which are personal data, and which URL query parameters a trace span may not carry. This module describes only the shape of the data. It contains no redaction logic.
- `src/infrastructure/config/shared-rules/metrics.ts` — Defines the zod schema for `shared/rules/metrics.yaml`, which lists every infrastructure metric (name, kind, help text, labels, buckets). Metric names are consumed by dashboards and alert rules, so they are kept as data that a twin implementation can copy. Recording and `collect()` hooks stay in code.
- `src/infrastructure/config/shared-rules/outbox.ts` — Defines the Zod schema for `shared/rules/outbox.yaml`, which holds the default retry-policy settings for the transactional outbox. It validates the shape and types of that YAML file when it is loaded.
- `src/infrastructure/config/shared-rules/rate-limits.ts` — Defines the zod schema for the *data* of rate-limit budgets, as written in `shared/rules/rate-limits.yaml` (the kernel's budgets) and in each module's `module.yaml` `rateLimits:` block. It covers only the fields a twin backend must copy. Bucketing (`keyGenerator`), what counts as a success and what is skipped stay in code. `RateLimitBudget` (`@types`) combines this data with that code.
- `src/infrastructure/config/shared-rules/registry.ts` — Single list of every shared rules file together with its Zod schema. The `regenerate` step reads it to write `shared/rules/schemas/<name>.generated.schema.json`, plus a generated TypeScript file for entries that declare one. The boot-time loaders read the same schemas. It uses relative imports only (see `load.ts`).
- `src/infrastructure/config/shared-rules/semantic-log-names.ts` — Defines the Zod schema for `shared/rules/semantic-log-names.yaml`. That YAML file maps each field the code logs to the name that field is written with on a structured log line. The file holds only the schema, and its module doc comment states that it uses relative imports only.
- `src/infrastructure/config/shared-rules/step-up.ts` — Defines the Zod schema for the `stepUp:` block of `shared/authorization-keys.generated.yaml`. That block states, per tier, how recent a sign-in must be (in seconds) before a sensitive action is allowed. The file validates only this slice of the YAML document; the rest of the document belongs to `src/kernel/permissions.ts`.
- `src/infrastructure/config/store.ts` — The single place where the process environment is read and the single place it can be overridden. It freezes a snapshot of `process.env` on first read, layers overrides on top, resolves `NODE_X_FILE` secret-file variables into `NODE_X`, and exposes the merged result. State is kept on `globalThis`, so a `jest.resetModules()` re-import sees the same store.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
