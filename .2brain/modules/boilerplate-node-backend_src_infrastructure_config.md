---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/config/
files: 20
updated: 2026-12-24T04:44:32.624549+00:00
---

# src/infrastructure/config/

## Purpose

This module is the one place where the process environment and the shared YAML rule tables are turned into typed, validated configuration. Environment variables are read and checked in one layer, and the rest of the codebase consumes the typed result. Rule tables that both backends share are parsed from `shared/` and checked against Zod schemas when the app boots, so a malformed file stops startup instead of failing a request.

## Key parts

- **Environment store** (`store.ts`, `secret-files.ts`, `dotenv.ts`)
  - `store.ts` is the only code that reads `process.env`, and the only place it can be overridden. It snapshots the environment on first read, layers overrides on top, and caches the merged result. The state lives on `globalThis`, so it survives a `jest.resetModules()` re-import.
  - `secret-files.ts` resolves `NODE_X_FILE=/run/secrets/x` into `NODE_X`. This keeps secrets out of `docker inspect` and out of child processes' environments. The store applies it to the merged environment.
  - `dotenv.ts` loads `.env` into `process.env`, then tells the store to re-read. Entry points import it first.
- **Slice definitions** (`define.ts`, `fields.ts`)
  - `define.ts` provides `defineConfig`. An owner declares a name, a set of fields keyed by environment variable name, and an optional cross-field check. `defineConfig` returns a typed, memoised accessor. `assertConfigIn` is the boot gate. It validates all slices at once and reports every problem.
  - `fields.ts` has the field builders: `int`, `flag`, `choice`, `secret`, `email`, `keyRing` and others. All of them follow the same rules. Values are trimmed, blank means unset, and a set-but-invalid value is an issue rather than a silent fallback. Presence rules such as minimum length, placeholder or production-only are attached to the field as data and checked at boot.
- **Shared rules** (`shared-rules/`)
  - `load.ts` loads `shared/<folder>/<name>.yaml` and validates it against a Zod schema, once at boot.
  - `registry.ts` is the single list of every shared rules file with its schema. The `regenerate` step reads it to write the JSON schemas under `shared/rules/schemas/` and a generated TypeScript file for entries that declare one. The boot loaders use the same schemas.
  - `generate-spec.ts` holds the types a rules file uses to declare how it becomes a committed `as const` TypeScript file. It is read only by `regenerate`.
  - One schema file per rules table: `audit-actions`, `cookies`, `defaults`, `frontend-links`, `images`, `jobs`, `log-redaction`, `metrics`, `outbox`, `rate-limits`, `semantic-log-names` and `step-up`. These describe data shape only. Behaviour, such as redaction logic, job `run` code, rate-limit key generators, and metric recording, stays in code.
  - `load.ts`, `registry.ts`, `generate-spec.ts`, `cookies.ts` and `semantic-log-names.ts` state that they use relative imports only. `load.ts` is the file that explains why.

## How it connects

The dependency graph links this module to the repository root, `src/` and `src/infrastructure/`, along with the sibling infrastructure areas (`adapters`, `http`, `i18n`, `observability`, `persistence`, `runtime`). It also links to `src/kernel/`, `src/app/`, `src/modules/notes/`, `src/modules/site/`, `scripts/` (including `scripts/contracts/` and `scripts/docs/`) and `scenarios/`.

The documentation supports only these specific relationships:

- Several rules schemas describe data that other code extends or consumes. `jobs.ts` is combined with code into `JobDeclaration` in `@kernel/registry`. `rate-limits.ts` is combined with code into `RateLimitBudget` from `@types`. `step-up.ts` validates one block of a document that otherwise belongs to `src/kernel/permissions.ts`.
- The `jobs:` and `rateLimits:` blocks in each module's YAML descriptor, the per-module cookie fragments, and the per-module `frontend-links.yaml` files all feed these schemas. This is why the available rows depend on which modules are present.
- The `regenerate` step, which sits outside this module's runtime path, reads `registry.ts` and `generate-spec.ts`.
- Entry points import `dotenv.ts` first. Slice owners elsewhere call `defineConfig`, and the boot gate checks them all.

The evidence doesn't say which specific modules import which files, so check imports before assuming a link beyond these.

## Where to start

- `define.ts`: the slice abstraction that the rest of the environment code builds on. Read it with `fields.ts` to see how a config slice is written.
- `shared-rules/registry.ts`: it lists every shared rules file and its schema. Follow it into `load.ts` to see how those files are loaded and validated.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_config["src/infrastructure/config/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>50 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>19 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>53 files"]
    m_src_modules_site["src/modules/site/<br/>10 files"]
    m_src_infrastructure_config --- m_scenarios
    m_src_infrastructure_config --- m_scripts
    m_src_infrastructure_config --- m_scripts_contracts
    m_src_infrastructure_config --- m_scripts_docs
    m_src_infrastructure_config --- m_src
    m_src_infrastructure_config --- m_src_app
    m_src_infrastructure_config --- m_src_infrastructure
    m_src_infrastructure_config --- m_src_infrastructure_adapters
    m_src_infrastructure_config --- m_src_infrastructure_http
    m_src_infrastructure_config --- m_src_infrastructure_observability
    m_src_infrastructure_config --- m_src_infrastructure_persistence
    m_src_infrastructure_config --- m_src_infrastructure_runtime
    m_src_infrastructure_config --- m_src_kernel
    m_src_infrastructure_config --- m_src_modules_notes
    m_src_infrastructure_config --- m_src_modules_site
    style m_src_infrastructure_config stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scenarios|scenarios/]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] · … and 1 more

## Files
- `src/infrastructure/config/define.ts` — Defines the "slice" abstraction for environment configuration. Each owner declares a name, a shape of `Field`s keyed by environment variable name, and an optional cross-field check. `defineConfig` turns that into a typed, memoised accessor. The environment is read and validated in one layer, and everything else consumes the typed result. A boot gate (`assertConfigIn`) validates all slices at once and reports every problem rather than only the first.
- `src/infrastructure/config/dotenv.ts` — A side-effect-only module that loads `.env` from the working directory into `process.env` and then tells the config store to re-read the environment. Entry points import it first so the store never freezes a snapshot of `process.env` that lacks `.env` values.
- `src/infrastructure/config/fields.ts` — Defines the field builders that a configuration slice is written with (`int`, `decimal`, `flag`, `choice`, `text`, `email`, `timeZone`, `currency`, `country`, `countries`, `locale`, `locales`, `secret`, `csv`, `keyRing`, `versionedKeyRing`). Every variable is read through one parser with one rule: values are trimmed, blank counts as unset, and a value that is set but invalid is an issue, never a silent fallback. Presence rules, such as minimum length, placeholder or production-only, are attached to the field as data and checked at boot, not on every read.
- `src/infrastructure/config/secret-files.ts` — Implements "secrets as files": a variable `NODE_X_FILE=/run/secrets/x` stands in for `NODE_X=<secret>`. This keeps secrets out of `docker inspect` and out of child processes' environments. The config store runs it over its merged environment, so downstream slices, checks and presence rules only see the resolved values.
- `src/infrastructure/config/shared-rules/audit-actions.ts` — Defines the Zod schema for `shared/rules/audit-actions.yaml`, which lists audit actions that don't belong to any module. It validates that file's structure so malformed action names are rejected when the rules are loaded.
- `src/infrastructure/config/shared-rules/cookies.ts` — Defines the Zod schemas for the cookie inventory: every cookie (or, in the frontend's own file, browser storage item) an app sets. One row format serves both the per-module fragment files and the joined generated inventory. It uses relative imports only (see `load.ts`).
- `src/infrastructure/config/shared-rules/defaults.ts` — Defines the Zod schema for `shared/rules/defaults.yaml`, which holds the plain-number defaults that both backends start from. Each value can be overridden by an environment variable, and the twin backend reads the same numbers.
- `src/infrastructure/config/shared-rules/frontend-links.ts` — Defines the Zod schema for `shared/rules/frontend-links.generated.yaml`. That file lists the frontend paths that mails link to (and a sitemap, where the `sitemap` module exists), the staff screens that work-notice mails point at, and public pages that take no id. The YAML is assembled from a root file plus one `frontend-links.yaml` per module, so which rows exist depends on which modules are present.
- `src/infrastructure/config/shared-rules/generate-spec.ts` — Defines the types a shared-rules file uses to declare how it becomes a committed `as const` TypeScript file, plus one Zod schema helper for the `keyed-list` shape. It is read by the `regenerate` step only, never at runtime. It uses relative imports only (see `load.ts`).
- `src/infrastructure/config/shared-rules/images.ts` — Defines the Zod schema for `shared/rules/images.yaml`. That file lists the accepted image formats, each identified by its leading bytes ("magic numbers"), and the version segment used in thumbnail paths. The schema is also written into a shared JSON schema that a "twin" (a counterpart consumer) reads, so some details are kept deliberately explicit.
- `src/infrastructure/config/shared-rules/jobs.ts` — Defines the Zod schemas for a scheduled job's *data*, as written in `shared/rules/jobs.yaml` (the kernel's jobs) and in the `jobs:` block of each module's YAML descriptor. It covers only what the crontab, the ops table and the stale-job alerts need: name, cron schedule, summary and `staleAfter`. Behaviour (`run`, the lease, what the job needs booted) stays in code. `JobDeclaration` in `@kernel/registry` combines this data with that code.
- `src/infrastructure/config/shared-rules/load.ts` — Loads a rule table shared by both backends from `shared/<folder>/<name>.yaml`, parses it, and validates it against a Zod schema. This happens once at boot, so a malformed file fails startup rather than a request.
- `src/infrastructure/config/shared-rules/log-redaction.ts` — Defines the Zod schema for `shared/rules/log-redaction.yaml`. That file declares which log keys are credentials, which are personal data, and which URL query parameters a trace span may not carry. This module describes only the shape of the data. It contains no redaction logic.
- `src/infrastructure/config/shared-rules/metrics.ts` — Defines the zod schema for `shared/rules/metrics.yaml`, which lists every infrastructure metric (name, kind, help text, labels, buckets). Metric names are consumed by dashboards and alert rules, so they are kept as data that a twin implementation can copy. Recording and `collect()` hooks stay in code.
- `src/infrastructure/config/shared-rules/outbox.ts` — Defines the Zod schema for `shared/rules/outbox.yaml`, which holds the default retry-policy settings for the transactional outbox. It validates the shape and types of that YAML file when it is loaded.
- `src/infrastructure/config/shared-rules/rate-limits.ts` — Defines the zod schema for the data of a rate-limit budget, as written in `shared/rules/rate-limits.yaml` (the kernel's budgets) and in each module's `rateLimits:` block. It covers only the fields a twin backend must copy; how a caller is bucketed (`keyGenerator`), what counts as a success, and what is skipped stay in code. `RateLimitBudget` (from `@types`) is this data plus that code.
- `src/infrastructure/config/shared-rules/registry.ts` — Single list of every shared rules file together with its Zod schema. The `regenerate` step reads it to write `shared/rules/schemas/<name>.generated.schema.json`, plus a generated TypeScript file for entries that declare one. The boot-time loaders read the same schemas. It uses relative imports only (see `load.ts`).
- `src/infrastructure/config/shared-rules/semantic-log-names.ts` — Defines the Zod schema for `shared/rules/semantic-log-names.yaml`. That YAML file maps each field the code logs to the name that field is written with on a structured log line. The file holds only the schema, and its module doc comment states that it uses relative imports only.
- `src/infrastructure/config/shared-rules/step-up.ts` — Defines the Zod schema for the `stepUp:` block of `shared/authorization-keys.generated.yaml`. That block states, per tier, how recent a sign-in must be (in seconds) before a sensitive action is allowed. The file validates only this slice of the YAML document; the rest of the document belongs to `src/kernel/permissions.ts`.
- `src/infrastructure/config/store.ts` — The single place the process environment is read and the single place it can be overridden. It snapshots `process.env` once on first read, layers overrides on top, resolves `NODE_X_FILE` secret-file variables into `NODE_X`, and caches the merged result. State is kept on `globalThis`, so a `jest.resetModules()` re-import still sees the same store.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
