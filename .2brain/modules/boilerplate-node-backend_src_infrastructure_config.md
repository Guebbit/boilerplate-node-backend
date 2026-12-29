---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/config/
files: 20
updated: 2026-12-29T06:48:51.070964+00:00
---

# src/infrastructure/config/

## Purpose

This module is the only place the process environment is read, validated and exposed to the rest of the app as typed config. It also holds the Zod schemas for the rule tables in `shared/rules/*.yaml`, which both backends read. Those files are parsed and checked at boot, so a malformed file or a bad environment stops startup instead of failing a request.

## Key parts

- **Environment store (`store.ts`)**
  - Freezes a snapshot of `process.env` on first read and layers overrides on top.
  - Resolves `NODE_X_FILE` secret-file variables and exposes the merged result to config slices.
  - Keeps its state on `globalThis` under a `Symbol.for` key, so `jest.resetModules()` re-imports see the same state.
- **Secret files (`secret-files.ts`)**
  - Lets `NODE_X_FILE=/run/secrets/x` stand in for `NODE_X=<secret>`.
  - Keeps secrets out of `docker inspect` and out of child processes' environments.
  - The store runs it, so slices only see resolved values.
- **Slice definition (`define.ts`, `fields.ts`)**
  - `defineConfig` turns one owner's slice into a typed, memoised accessor. A slice has a name, a shape of `Field`s keyed by environment variable name, and an optional cross-field check.
  - The field builders in `fields.ts` share one parsing rule. Values are trimmed, a blank value counts as unset, and a value that is set but wrong is an issue, never a silent fallback.
  - Presence rules (length, placeholder, production-only) are data on the field and are checked only at boot.
  - `assertConfigIn` validates all slices at once and reports every problem.
- **`.env` loading (`dotenv.ts`)**
  - A side-effect-only module. It loads `.env` into `process.env`, then tells the store to re-read.
  - Entry points import it first so the store never freezes a snapshot that lacks `.env` values.
- **Shared rules (`shared-rules/`)**
  - `load.ts` loads `shared/rules/<name>.yaml` (or `shared/scenarios/`) and checks it against a Zod schema once at boot.
  - `registry.ts` is the single list of every rules file and its schema. Where code needs the data as types, an entry can also declare a spec for a generated TypeScript file. The `regenerate` step reads it to write `shared/rules/schemas/<name>.generated.schema.json` and those TypeScript files, and the boot loaders read the same schemas.
  - `generate-spec.ts` defines the types for that generation step, plus a `keyed-list` Zod helper. It is read by `regenerate`, never at runtime.
  - One schema file per rules file:
    - `audit-actions`, `cookies`, `defaults`, `frontend-links`, `images`
    - `jobs`, `log-redaction`, `metrics`, `outbox`, `rate-limits`
    - `semantic-log-names`, `step-up`
  - These files describe data shape only. Behaviour such as redaction logic, `keyGenerator`, and job `run`/lease stays in code.
  - Some schemas cover only the data half of a type that code completes. `jobs.ts` pairs with `JobDeclaration` in `@kernel/registry`, and `rate-limits.ts` pairs with `RateLimitBudget` from `@types`.
  - Several of these files (`cookies.ts`, `generate-spec.ts`, `semantic-log-names.ts`) say they may use only relative imports. `load.ts` is the file their headers point to for the reason.

## How it connects

The module sits under `src/infrastructure/`. The dependency graph also links it to `src/kernel/`, `src/app/`, `src/modules/*`, `scripts/` and the other infrastructure areas (`adapters`, `http`, `observability`, `persistence`). The documented evidence supports these relationships:

- `jobs.ts` and `rate-limits.ts` supply the data half of declarations that `@kernel/registry` and `@types` complete with code. Module `module.yaml` files use the same schemas for their `jobs:` and `rateLimits:` blocks.
- `step-up.ts` validates only the `stepUp:` block of `shared/authorization-keys.generated.yaml`. The rest of that document belongs to `src/kernel/permissions.ts`.
- The `regenerate` step, which sits in the `scripts/` area of the graph, reads `shared-rules/registry.ts` to emit JSON schemas and generated TypeScript.
- Config slices defined with `defineConfig` belong to their owners. Which modules own which slices is not documented here, so check the callers.

## Where to start

- `define.ts` for how a config slice is declared, validated and read. Read `fields.ts` next for the field builders.
- `shared-rules/registry.ts` for the full list of shared rule files and their schemas. Then read `shared-rules/load.ts` to see how they are loaded at boot.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_config["src/infrastructure/config/"]
    m_scripts["scripts/<br/>77 files"]
    m_scripts_contracts["scripts/contracts/<br/>49 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules["src/modules/<br/>15 files"]
    m_src_modules_access["src/modules/access/<br/>18 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_account_controllers["src/modules/account/controllers/<br/>44 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>38 files"]
    m_src_infrastructure_config --- m_scripts
    m_src_infrastructure_config --- m_scripts_contracts
    m_src_infrastructure_config --- m_scripts_docs
    m_src_infrastructure_config --- m_src_app
    m_src_infrastructure_config --- m_src_infrastructure
    m_src_infrastructure_config --- m_src_infrastructure_adapters
    m_src_infrastructure_config --- m_src_infrastructure_http
    m_src_infrastructure_config --- m_src_infrastructure_observability
    m_src_infrastructure_config --- m_src_infrastructure_persistence
    m_src_infrastructure_config --- m_src_kernel
    m_src_infrastructure_config --- m_src_modules
    m_src_infrastructure_config --- m_src_modules_access
    m_src_infrastructure_config --- m_src_modules_account
    m_src_infrastructure_config --- m_src_modules_account_controllers
    m_src_infrastructure_config --- m_src_modules_account_services
    style m_src_infrastructure_config stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules|src/modules/]] · [[boilerplate-node-backend_src_modules_access|src/modules/access/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_account_controllers|src/modules/account/controllers/]] · … and 10 more

## Files
- `src/infrastructure/config/define.ts` — Defines `defineConfig`, which turns one owner's slice of the environment into a typed, memoised accessor. A slice has a name, a shape of `Field`s keyed by environment variable name, and an optional cross-field check. The environment is read and validated in this one layer, and everything else reads the typed result. A boot gate (`assertConfigIn`) validates all slices at once and reports every problem, not just the first.
- `src/infrastructure/config/dotenv.ts` — A side-effect-only module that loads `.env` from the working directory into `process.env` and then tells the config store to re-read the environment. Entry points import it first so that the store never freezes a snapshot of `process.env` that lacks `.env` values.
- `src/infrastructure/config/fields.ts` — Defines the field builders used to write a configuration slice: each builder turns one environment variable into a typed, validated `Field`. Every field is read through one parser with a single rule: values are trimmed, a blank value counts as unset, and a value that is set but wrong is an issue, never a silent fallback. Presence rules (length, placeholder, production-only) are kept as data on the field and checked only at boot, because a developer machine may legitimately leave a secret unset.
- `src/infrastructure/config/secret-files.ts` — Implements "secrets as files": a variable `NODE_X_FILE=/run/secrets/x` stands in for `NODE_X=<secret>`. This keeps secrets out of `docker inspect` and out of child processes' environments. The config store runs it over its merged environment, so downstream slices, checks and presence rules only see the resolved values.
- `src/infrastructure/config/shared-rules/audit-actions.ts` — Defines the Zod schema for `shared/rules/audit-actions.yaml`, which lists audit actions that don't belong to any module. It validates that file's structure so malformed action names are rejected when the rules are loaded.
- `src/infrastructure/config/shared-rules/cookies.ts` — Defines the Zod schemas for the cookie inventory: every cookie (or, in the frontend's own file, browser storage item) an app sets. One row format serves both the per-module fragment files and the joined `shared/rules/cookies.generated.yaml`. It imports only `zod` (the header says relative imports only, see `load.ts`).
- `src/infrastructure/config/shared-rules/defaults.ts` — Defines the Zod schema for `shared/rules/defaults.yaml`, which holds the plain-number defaults that both backends start from. Each value can be overridden by an environment variable, and the twin backend reads the same numbers.
- `src/infrastructure/config/shared-rules/frontend-links.ts` — Defines the zod schema for `shared/rules/frontend-links.generated.yaml`. That file lists the frontend paths a mail links to (and a sitemap, where the `sitemap` module exists), the staff screens a work-notice mail points at, and the public pages that take no id. The YAML is assembled from a root file plus one `frontend-links.yaml` per module, so the rows present depend on which modules exist. The schema therefore keeps the lists open.
- `src/infrastructure/config/shared-rules/generate-spec.ts` — Defines the types that describe how a shared-rules file is turned into a committed `as const` TypeScript file, plus a Zod helper for one list shape (`keyed-list`). It is read by the `regenerate` step, never at runtime. Only relative imports are allowed (see `load.ts`).
- `src/infrastructure/config/shared-rules/images.ts` — Defines the Zod schema for `shared/rules/images.yaml`. That file lists the accepted image formats, each identified by its leading bytes ("magic numbers"), and the version segment under which thumbnails are filed. The schema validates the YAML and is also written into a shared JSON schema that a "twin" consumer reads (per a comment in the file).
- `src/infrastructure/config/shared-rules/jobs.ts` — Defines the Zod schema for a scheduled job's *data*, as written in `shared/rules/jobs.yaml` (the kernel's jobs) and in the `jobs:` block of each module's `module.yaml`. It covers only what the crontab, the ops table and the stale-job alerts need: name, cron schedule, summary and `staleAfter`. Code-side concerns (`run`, the lease, what the job needs booted) stay out of it. `JobDeclaration` in `@kernel/registry` combines this data with that code.
- `src/infrastructure/config/shared-rules/load.ts` — Loads a rule table shared by both backends from `shared/rules/<name>.yaml` (or `shared/scenarios/`). The YAML is parsed and checked against a Zod schema once at boot, so a malformed file fails startup instead of a request.
- `src/infrastructure/config/shared-rules/log-redaction.ts` — Defines the Zod schema for `shared/rules/log-redaction.yaml`. That file declares which log keys are credentials, which are personal data, and which URL query parameters a trace span may not carry. This module describes only the shape of that data. It contains no redaction logic.
- `src/infrastructure/config/shared-rules/metrics.ts` — Defines the Zod schema for `shared/rules/metrics.yaml`, which lists every infrastructure metric (name, kind, help text, labels, buckets). Dashboards and alert rules depend on the metric names, so these are kept as data that a twin implementation can copy. Recording and `collect()` hooks stay in code.
- `src/infrastructure/config/shared-rules/outbox.ts` — Defines the Zod schema for `shared/rules/outbox.yaml`, which holds the default retry-policy settings for the transactional outbox. It validates the shape and types of that YAML file when it is loaded.
- `src/infrastructure/config/shared-rules/rate-limits.ts` — Defines the zod schemas for the *data* of rate-limit budgets, as written in `shared/rules/rate-limits.yaml` (the kernel's budgets) and in each module's `module.yaml` `rateLimits:` block. It covers only the fields a twin backend must copy. How a caller is bucketed (`keyGenerator`), what counts as a success and what is skipped stay in code. `RateLimitBudget` (`@types`) combines this data with that code.
- `src/infrastructure/config/shared-rules/registry.ts` — Single list of every shared rules file together with its Zod schema, and, where code needs the data as types, a spec for the TypeScript file generated from it. `regenerate` reads this list to write `shared/rules/schemas/<name>.generated.schema.json` and the generated TypeScript file of entries that declare one. The boot-time loaders read the same schemas.
- `src/infrastructure/config/shared-rules/semantic-log-names.ts` — Defines the Zod schema for `shared/rules/semantic-log-names.yaml`. That YAML file maps each field the code logs to the name that field is written with on a structured log line. The file holds only the schema, and its module doc comment states that it uses relative imports only.
- `src/infrastructure/config/shared-rules/step-up.ts` — Defines the Zod schema for the `stepUp:` block of `shared/authorization-keys.generated.yaml`. That block states, per tier, how recent a sign-in must be (in seconds) before a sensitive action is allowed. The file validates only this slice of the YAML document; the rest of the document belongs to `src/kernel/permissions.ts`.
- `src/infrastructure/config/store.ts` — The single place the process environment is read and the single place it can be overridden. It freezes a snapshot of `process.env` on first read, layers overrides on top, resolves `NODE_X_FILE` secret-file variables, and exposes the merged result to config slices. State is kept on `globalThis` under a `Symbol.for` key, so a `jest.resetModules()` re-import sees the same state.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
