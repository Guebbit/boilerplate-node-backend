---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: shared/rules/
files: 27
updated: 2026-12-14T14:22:52.078968+00:00
---

# shared/rules/

## Purpose

`shared/rules/` holds the language-neutral rule data that the Node and PHP/Laravel backends share: preset roles, cookies, frontend link paths, default numbers, rate limits, jobs, outbox retry policy, image formats, metrics, log redaction and log field names. Keeping these as YAML (with JSON Schemas) lets both implementations start from the same committed bytes, so they produce the same product and not merely the same rule behaviour.

## Key parts

- **Hand-written sources (`*.yaml`, `*.root.yaml`)**: `defaults.yaml`, `rate-limits.yaml`, `jobs.yaml`, `outbox.yaml`, `images.yaml`, `metrics.yaml`, `log-redaction.yaml`, `semantic-log-names.yaml` and `audit-actions.yaml` are edited by hand. Most are not read at boot. They are source files for code generation, for example `jobs.yaml` becomes a generated TypeScript jobs file and `docker/crontab`, and `outbox.yaml` becomes `src/kernel/outbox.ts`.
- **Root files for merged catalogues**: `authorization-roles.root.yaml`, `cookies.root.yaml` and `frontend-links.root.yaml` hold only the entries that no single module owns. Each module declares its own entries in its own `authorization-roles.yaml`, `cookies.yaml` or `frontend-links.yaml`.
- **Generated outputs (`*.generated.yaml`)**: `authorization-roles.generated.yaml`, `cookies.generated.yaml` and `frontend-links.generated.yaml` merge the root file with the module contributions. `npm run regenerate` produces them, and they must not be edited by hand. The Node and PHP seeders read the generated roles file. Cookie-setting code reads cookie names and lifetimes from the generated cookies file, and the log scrubber reads its `secret` entries. The frontend-links file is also synced to the frontend (`sync:frontend`), whose tests check it against the router.
- **Cross-cutting declarations**: `audit-actions.yaml` lists audit actions that belong to no module, emitted by the guards for requests refused before any domain saw them. It is the source of truth for the `CoreAuditAction` type. `log-redaction.yaml` matches keys after normalisation (lowercased, `_` and `-` dropped). `semantic-log-names.yaml` maps camelCase log fields to OpenTelemetry-style names, with `app.*` for custom ones.
- **`schemas/`**: generated JSON Schemas (draft 2020-12), one per rules file, that describe each file's shape.

## How it connects

- **`shared/`**: this directory sits inside it, and the rules are the data shared between the backends.
- **`src/modules/access/` and `src/modules/account/`**: these are the modules in the dependency graph. The role and cookie catalogues are built from root files plus per-module contributions, so the access and account modules are the natural owners of the role and cookie entries they declare. The evidence here does not show which entries they contribute.
- **`src/infrastructure/adapters/`**: this is connected in the graph. The rules supply values and names, such as cookie names and lifetimes, metric names, redaction keys and log field names. Adapters would be the natural consumers, but the evidence here does not show the exact link.

## Where to start

- `authorization-roles.root.yaml`: shows the root-plus-module-contributions pattern and the preset roles every installation starts with.
- `defaults.yaml`: the simplest example of a plain data file that code generation turns into code, with each value overridable by an environment variable.

## Connected modules
```mermaid
flowchart LR
    m_shared_rules["shared/rules/"]
    m_shared["shared/<br/>26 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_modules_access["src/modules/access/<br/>21 files"]
    m_src_modules_account["src/modules/account/<br/>182 files"]
    m_shared_rules --- m_shared
    m_shared_rules --- m_src_infrastructure_adapters
    m_shared_rules --- m_src_modules_access
    m_shared_rules --- m_src_modules_account
    style m_shared_rules stroke-width:3px
```

[[target-repo_shared|shared/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_modules_access|src/modules/access/]] · [[target-repo_src_modules_account|src/modules/account/]]

## Files
- `shared/rules/audit-actions.yaml` — Declares the audit actions that belong to no single module. The guards emit them for requests refused before any domain saw them, so no module could own them. It is the source of truth for the `CoreAuditAction` union type.
- `shared/rules/authorization-roles.generated.yaml` — The generated, flat definition of the preset roles every installation starts with. It lists which permission sets each staff or platform role holds, and which sets each request audience (`guest`, `unverified`, `customer`) gets. Both the Node and PHP/Laravel backends read the same committed bytes in their seeders, so the two implementations produce the same product rather than only passing the same tests. It is produced by `npm run regenerate` and must not be edited by hand.
- `shared/rules/authorization-roles.root.yaml` — Hand-written root of the authorization role catalogue. It defines the preset staff and platform roles every installation starts with, plus the computed `audience` roles (`guest`, `unverified`, `customer`). `npm run regenerate` merges per-module `authorization-roles.yaml` contributions into it to produce `shared/rules/authorization-roles.generated.yaml`. Both the Node and PHP/Laravel backends seed from that generated file, so the two implementations produce the same product, not just the same rule behaviour.
- `shared/rules/cookies.generated.yaml` — A generated registry of every cookie the backend sets. It is built by `npm run regenerate` from `shared/rules/cookies.root.yaml` plus each module's `cookies.yaml`, and must not be edited by hand. Code that sets a cookie reads its name and lifetime from here, and the log scrubber reads the `secret` entries. `docs/understand/data-protection.md` links to it.
- `shared/rules/cookies.root.yaml` — Declares every cookie the backend sets that no module owns: the session cookie and the `isAuth` sign-in hint. Code that sets the cookies reads the name and lifetime from here, and the log scrubber reads the `secret` ones. Modules that set their own cookies declare them in their own `cookies.yaml`. The file is also linked from `docs/understand/data-protection.md`.
- `shared/rules/defaults.yaml` — Holds the plain-number default values that both backends start from. Each value has a corresponding environment variable that overrides it. The number in this file is what an unset variable means. The file is not read at boot. According to its header comment, `npm run regenerate` generates a TypeScript defaults file from it.
- `shared/rules/frontend-links.generated.yaml` — A generated config listing the frontend paths that the backend places in outgoing mail and sitemap links. Each path is relative to the paired frontend's `/<locale>/` prefix and is a real frontend route. The file is also synced to the frontend (`sync:frontend`), whose tests walk the router against it, so a link to a missing route is caught before it becomes a 404 in a reader's inbox.
- `shared/rules/frontend-links.root.yaml` — Declares the frontend link paths that the backend places in mail and sitemap links, under the paired frontend's `/<locale>/` prefix. Each path is the frontend's own route, so a path the router lacks would be a 404 in a reader's inbox. This file holds the rows that no single module owns. Module-owned rows are declared in each module's own `frontend-links.yaml`.
- `shared/rules/images.yaml` — Declares the raster image formats an upload may be, identified by magic bytes rather than the client's `Content-Type` (which is whatever the client wrote). SVG is deliberately excluded because browsers execute it as XML. It is a source file for code generation, not a runtime config.
- `shared/rules/jobs.yaml` — Declares, as data, the kernel's scheduled jobs that belong to no module. A module's own jobs live in its own module definition under `jobs:` with the same fields. The file is not read at boot: `npm run regenerate` turns it into a generated TypeScript jobs file and, together with module jobs, into `docker/crontab`.
- `shared/rules/log-redaction.yaml` — Declares which keys a log line or trace span may never carry in clear. Key names are compared after normalisation (lowercased, `_` and `-` dropped), so one entry covers every spelling (`new_password` / `newPassword` / `new-password`).
- `shared/rules/metrics.yaml` — Declarative catalogue of every infrastructure metric: its name, kind, help text, label names and histogram buckets. Dashboards and alert rules are written against these names, so they are kept as data that a twin copy can reuse. Recording, `collect()` hooks and the registry remain code, and a module's own metrics stay in its own `metrics.ts`.
- `shared/rules/outbox.yaml` — Data file holding the transactional outbox's retry policy defaults, written as data so the PHP twin implementation can copy it. It is not read at boot: `npm run regenerate` turns it into `src/kernel/outbox.ts`.
- `shared/rules/rate-limits.yaml` — Declares the kernel's rate-limit budgets as data: the browsing (global) brake, the api-key brake and the upload brake. It is a source file for code generation, not read at boot. Modules declare their own budgets in their `module.yaml` under `rateLimits:` using the same fields.
- `shared/rules/schemas/audit-actions.generated.schema.json` — A JSON Schema (draft 2020-12) describing the shape of a generated list of audit actions. The filename's `.generated` marker suggests it is produced by tooling rather than hand-edited. It validates that each action has a namespaced identifier and a human-readable description.
- `shared/rules/schemas/authorization-roles.generated.schema.json` — A generated JSON Schema (draft 2020-12) that describes the shape of an authorization-roles configuration document. It defines the roles available in the system, plus the permissions granted to three built-in audiences (guest, unverified, customer). The `.generated` name suggests it is produced by tooling and not meant to be edited by hand.
- `shared/rules/schemas/cookies.generated.schema.json` — A generated JSON Schema (draft 2020-12) that validates a registry of cookies and browser-storage entries. It defines the allowed shape of a document with a single top-level `cookies` object, so each entry must declare its name, who sets it, what it is for, and how necessary it is.
- `shared/rules/schemas/defaults.generated.schema.json` — A generated JSON Schema (draft 2020-12) describing the shape of a `defaults` configuration object. It defines the required keys and value constraints for shared default limits and settings (response cache, idempotency, pagination, images, uploads). The `.generated` name suggests it is produced by tooling rather than edited by hand.
- `shared/rules/schemas/frontend-links.generated.schema.json` — A JSON Schema (draft 2020-12) describing the shape of a generated frontend-links data file. The `.generated` name suggests it is produced by tooling rather than edited by hand. It validates three top-level collections: named links, staff pages, and static pages.
- `shared/rules/schemas/images.generated.schema.json` — A generated JSON Schema (draft 2020-12) that validates the shape of an image-rules configuration object. It describes supported image formats, how to detect them from file bytes (magic numbers), and a thumbnail version tag. The filename indicates it is produced by tooling rather than edited by hand.
- `shared/rules/schemas/jobs.generated.schema.json` — A generated JSON Schema (draft 2020-12) describing a `jobs` registry: a map of job IDs to scheduled-job definitions. The `.generated` name suggests it is produced from another source (likely a code-side schema) rather than hand-edited, but the file itself does not say what generates it.
- `shared/rules/schemas/log-redaction.generated.schema.json` — A generated JSON Schema (draft 2020-12) that defines the shape of the log-redaction rules configuration. It describes four lists of strings used to decide which log data is sensitive, and it rejects any configuration that deviates from that shape.
- `shared/rules/schemas/metrics.generated.schema.json` — A generated JSON Schema (draft 2020-12) that validates a metrics definition document. It constrains how metrics are declared (naming, kind, help text, labels, histogram buckets) so that malformed definitions are rejected before use.
- `shared/rules/schemas/outbox.generated.schema.json` — A generated JSON Schema (draft 2020-12) that describes the shape of the outbox configuration. It validates an object with a single top-level `outbox` key holding five tuning parameters for an outbox-style retry/delivery mechanism. The `.generated` name suggests it is produced from another source (likely a TypeScript/Zod definition) and should not be edited by hand.
- `shared/rules/schemas/rate-limits.generated.schema.json` — A generated JSON Schema (draft 2020-12) describing the shape of a rate-limit configuration: a single top-level `rateLimits` map whose entries each define one named rate limiter. The `.generated` filename suggests it is produced by tooling and should not be edited by hand.
- `shared/rules/schemas/semantic-log-names.generated.schema.json` — A JSON Schema (draft 2020-12) that validates a "semantic log names" document: an object mapping camelCase identifiers to non-empty string values. The `.generated` name suggests it is produced by tooling rather than hand-edited.
- `shared/rules/semantic-log-names.yaml` — Single source of truth mapping each camelCase field the code logs to the name it is written with in structured log lines. It uses standard OpenTelemetry semantic-convention names where the spec defines one, and `app.*` for custom attributes, so custom fields never sit on a standard namespace. `traceId` and `spanId` become top-level `trace_id` and `span_id`, matching the OpenTelemetry Logs Data Model and Grafana's Loki → Tempo link.

---
[[target-repo_INDEX|← target-repo index]]
