---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: shared/rules/
files: 27
updated: 2026-12-24T23:48:08.008985+00:00
---

# shared/rules/

## Purpose

`shared/rules/` holds the declarative, language-neutral rule data that the Node backend (`boilerplate-node-backend`) and the PHP/Laravel backend (`boilerplate-php-laravel-backend`) both build from. It covers audit actions, preset roles, cookies, defaults, frontend links, image formats, jobs, log redaction, metrics, outbox retry policy, rate limits and semantic log names. The aim is that the two backends produce the same product and not only agree on the rules. Most of these files are inputs to code generation (`npm run regenerate`). They are not read at boot.

## Key parts

- **Hand-written rule sources** (kernel-owned data that belongs to no module):
  - `defaults.yaml`: plain-number defaults. Each has an environment variable that overrides it.
  - `rate-limits.yaml`: the global, api-key and image-upload budgets.
  - `jobs.yaml`: the kernel's scheduled jobs. It feeds generated TypeScript and `docker/crontab`.
  - `outbox.yaml`: default retry-policy values for the transactional outbox. The PHP twin copies them.
  - `metrics.yaml`: the catalogue of metric names, kinds, help text, labels and buckets.
  - `images.yaml`: allowed raster formats, identified by magic bytes. SVG is deliberately excluded.
  - `log-redaction.yaml`: keys that must never appear in clear in logs or spans. Keys are normalised before comparison.
  - `semantic-log-names.yaml`: maps camelCase log fields to OpenTelemetry or `app.*` names.
  - `audit-actions.yaml`: audit actions emitted by guards, which no single module owns.
- **Root and generated pairs**: `authorization-roles`, `cookies` and `frontend-links` each have a hand-written `*.root.yaml`. `npm run regenerate` merges module contributions into it and writes a `*.generated.yaml`. Don't edit the generated files by hand.
  - `authorization-roles.generated.yaml` is committed with identical bytes in both backends, and both seeders read it.
  - `cookies.generated.yaml` is read by the code that sets cookies and by the log scrubber, which uses it to find `secret` cookies.
  - `frontend-links.generated.yaml` lists the paths used in mail and sitemap links. Each path must be a real frontend route.
- **`schemas/`**: generated JSON Schemas (draft 2020-12), one per rule file. They let tools and editors validate rule data. Examples are `rate-limits.generated.schema.json` and `cookies.generated.schema.json`.

## How it connects

- **`shared/cases/` and `shared/contracts/`**: these are sibling shared modules. The roles file's description says the keys and cases files make the two implementations agree on rules, and the roles make them the same installation. The evidence given doesn't show how the code in `shared/contracts/` uses these files.
- **`src/infrastructure/adapters/`**: this is listed as a dependency. The files here don't say which adapters consume which rules. Cookie-setting code and the log scrubber do read the cookie registry.
- **Repository root**: `npm run regenerate` generates TypeScript (including a file in `src/kernel/`) and `docker/crontab` from these files. `sync:frontend` copies `frontend-links` to the paired frontend, whose tests walk its router against it. `docs/understand/data-protection.md` links to the cookie registry.
- **Modules**: a module declares its own jobs and rate limits in its `module.yaml`, its own cookies in a per-module cookie file, and its own metrics in its `metrics.ts`. These use the same fields as the kernel files here.

## Where to start

- `authorization-roles.root.yaml`, then `cookies.root.yaml`: these show the root/generated split and the byte-identical-across-backends principle.
- `defaults.yaml`: the simplest example of a rule source that becomes generated code, with environment-variable overrides.

## Connected modules
```mermaid
flowchart LR
    m_shared_rules["shared/rules/"]
    m_shared_cases["shared/cases/<br/>12 files"]
    m_shared_contracts["shared/contracts/<br/>10 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_shared_rules --- m_shared_cases
    m_shared_rules --- m_shared_contracts
    m_shared_rules --- m_src_infrastructure_adapters
    style m_shared_rules stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_shared_cases|shared/cases/]] · [[boilerplate-node-backend_shared_contracts|shared/contracts/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]]

## Files
- `shared/rules/audit-actions.yaml` — Declares the audit actions that belong to no module. Guards emit these for requests refused before any domain saw them, so no single module could own them. Each entry is a wire string with a description of when it fires.
- `shared/rules/authorization-roles.generated.yaml` — The merged, flat list of preset roles and audience roles that every installation starts with. Both backends (`boilerplate-node-backend` and `boilerplate-php-laravel-backend`) read this one file, committed with identical bytes, so their seeders produce the same product. The keys and cases files make the two implementations agree on rules. Only the roles make them the same installation. It is generated, so don't edit it by hand.
- `shared/rules/authorization-roles.root.yaml` — This file is the hand-written root of the preset roles every installation ships with, plus the audience sets that no module owns. `npm run regenerate` merges module contributions into it and writes `shared/rules/authorization-roles.generated.yaml`. The generated file is committed byte-identical in the Node and PHP/Laravel backends, and both seeders read it. That keeps the two backends producing the same product and not just agreeing on rules. Deployments get these roles on day one and may edit them afterwards, so they are a starting point and not a schema.
- `shared/rules/cookies.generated.yaml` — A generated registry of every cookie the backend sets that no module owns. It currently holds the session cookie and the sign-in hint cookie. Code that sets cookies reads it for each cookie's name and lifetime. The log scrubber reads it to find the `secret` cookies. The file is built by `npm run regenerate` from `shared/rules/cookies.root.yaml` and each module's own cookie declarations. Do not edit it by hand.
- `shared/rules/cookies.root.yaml` — A single declarative registry of the cookies the backend sets that no module owns. It is read by the code that sets each cookie (for its name and lifetime) and by the log scrubber (for the `secret` ones). `docs/understand/data-protection.md` links to it. A module that sets its own cookies declares them in its own per-module cookie file. The frontend uses the same format for what it stores itself.
- `shared/rules/defaults.yaml` — Holds the plain-number defaults that both backends start from. Each value has a matching environment variable that overrides it, and the number in this file is what an unset variable means. The file is not read at boot: `npm run regenerate` generates a TypeScript defaults file from it.
- `shared/rules/frontend-links.generated.yaml` — A generated YAML rules file listing the frontend paths the backend uses when building links in mails and sitemaps. Paths are relative to the paired frontend's `/<locale>/` prefix and must match real frontend routes, because a nonexistent path becomes a 404 in a reader's inbox. The frontend receives a copy too (`sync:frontend`), and its tests walk the router against this file.
- `shared/rules/frontend-links.root.yaml` — Declares the root-level rows of the table of frontend paths that the backend puts in mail and sitemap links, under the paired frontend's `/<locale>/`. Each path must be a real route in the frontend. A path the router lacks would be a 404 in the reader's inbox. So the frontend also receives this file (`sync:frontend`), and its tests walk the router against it.
- `shared/rules/images.yaml` — Declares which raster image formats an upload may be, identified by their leading bytes (magic numbers) rather than the client-supplied `Content-Type`. SVG is deliberately excluded because browsers execute it as XML. It is the source of truth for upload image validation.
- `shared/rules/jobs.yaml` — Declares the kernel's own scheduled jobs as data — those that belong to no module. A module's jobs live in its `module.yaml` under `jobs:` with the same fields. The file is not read at boot. `npm run regenerate` generates TypeScript from it and, together with module jobs, `docker/crontab`.
- `shared/rules/log-redaction.yaml` — Declares which keys a log line or trace span must never carry in clear. Key names are compared after normalisation (lowercase, `_` and `-` dropped), so one entry covers every spelling (`new_password` / `newPassword` / `new-password`).
- `shared/rules/metrics.yaml` — Declarative catalogue of every infrastructure metric: its name, kind, help text, label names and (for histograms) buckets. Dashboards and alert rules are written against these names, so they are kept as data that a twin can copy. Recording, `collect()` hooks and the registry remain in code. A module's own metrics stay in its own `metrics.ts`.
- `shared/rules/outbox.yaml` — Declares the default retry-policy values for the transactional outbox as plain data. The comment describes it as the source the PHP twin copies. It is not read at boot. `npm run regenerate` uses it to write a generated TypeScript file in `src/kernel/`.
- `shared/rules/rate-limits.yaml` — Declares the kernel's rate-limit budgets as data: the browsing ("global") brake, the api-key brake and the image-upload brake. It is a source file for code generation, not a runtime config. Modules can declare their own budgets in their `module.yaml` under `rateLimits:`, using the same fields.
- `shared/rules/schemas/audit-actions.generated.schema.json` — A JSON Schema (draft 2020-12) describing the shape of a generated list of audit actions. The filename's `.generated` marker suggests it is produced by tooling rather than hand-edited. It validates that each action has a namespaced identifier and a human-readable description.
- `shared/rules/schemas/authorization-roles.generated.schema.json` — A generated JSON Schema (draft 2020-12) that describes the shape of an authorization-roles configuration document. It defines the roles available in the system, plus the permissions granted to three built-in audiences (guest, unverified, customer). The `.generated` name suggests it is produced by tooling and not meant to be edited by hand.
- `shared/rules/schemas/cookies.generated.schema.json` — A generated JSON Schema (draft 2020-12) that validates a registry of cookies and browser-storage entries. It defines the allowed shape of a document with a single top-level `cookies` object, so each entry must declare its name, who sets it, what it is for, and how necessary it is.
- `shared/rules/schemas/defaults.generated.schema.json` — A generated JSON Schema (draft 2020-12) describing the shape of a `defaults` configuration object. It defines the required keys and value constraints for shared default limits and settings (response cache, idempotency, pagination, images, uploads). The `.generated` name suggests it is produced by tooling rather than edited by hand.
- `shared/rules/schemas/frontend-links.generated.schema.json` — A JSON Schema (draft 2020-12) describing the shape of a generated frontend-links data file. It defines the structure of a document holding named links, staff pages, and static pages. The `.generated` name suggests it is produced by tooling rather than edited by hand, but the file itself does not say so.
- `shared/rules/schemas/images.generated.schema.json` — A generated JSON Schema (draft 2020-12) that validates the shape of an image-rules configuration object. It describes supported image formats, how to detect them from file bytes (magic numbers), and a thumbnail version tag. The filename indicates it is produced by tooling rather than edited by hand.
- `shared/rules/schemas/jobs.generated.schema.json` — A generated JSON Schema (draft 2020-12) describing a `jobs` configuration document: a map of job IDs to scheduled-job definitions. The `.generated` name suggests it is produced from another source (likely a code-level schema) rather than hand-edited. It lets tools and editors validate job definitions.
- `shared/rules/schemas/log-redaction.generated.schema.json` — A generated JSON Schema (draft 2020-12) that defines the shape of the log-redaction rules configuration. It describes four lists of strings used to decide which log data counts as sensitive or personal, so rule data can be validated before use.
- `shared/rules/schemas/metrics.generated.schema.json` — A generated JSON Schema (draft 2020-12) that validates a metrics definition document. It constrains how metrics are declared (naming, kind, help text, labels, histogram buckets) so that malformed definitions are rejected before use.
- `shared/rules/schemas/outbox.generated.schema.json` — A generated JSON Schema (draft 2020-12) that describes the shape of the outbox configuration. It validates an object with a single top-level `outbox` key holding five tuning parameters for an outbox-style retry/delivery mechanism. The `.generated` name suggests it is produced from another source (likely a TypeScript/Zod definition) and should not be edited by hand.
- `shared/rules/schemas/rate-limits.generated.schema.json` — A generated JSON Schema (draft 2020-12) that describes the shape of a rate-limit registry: a single `rateLimits` object mapping arbitrary string keys to rate-limit definitions. It lets tooling validate that each entry declares its identity, environment-variable override, default ceiling, window, bounds description, and audit setting.
- `shared/rules/schemas/semantic-log-names.generated.schema.json` — A JSON Schema (draft 2020-12) that validates a "semantic log names" document: an object mapping camelCase identifiers to non-empty string values. The `.generated` name suggests it is produced by tooling rather than hand-edited.
- `shared/rules/semantic-log-names.yaml` — Single source of truth mapping each camelCase field the code logs to the name it is written with in structured log lines. It uses standard OpenTelemetry semantic-convention names where the spec defines one, and `app.*` for custom attributes, so custom fields never sit on a standard namespace. `traceId` and `spanId` become top-level `trace_id` and `span_id`, matching the OpenTelemetry Logs Data Model and Grafana's Loki → Tempo link.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
