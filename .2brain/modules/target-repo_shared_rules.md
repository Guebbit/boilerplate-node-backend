---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: shared/rules/
files: 27
updated: 2026-12-19T06:42:45.450321+00:00
---

# shared/rules/

## Purpose

`shared/rules/` holds the data-as-config rules that both the Node and PHP/Laravel backends share: preset authorization roles, cookies, frontend link paths, image formats, scheduled jobs, rate limits, metrics, outbox retry policy, log redaction, and similar defaults. The rules are written as YAML so a twin implementation can reuse the same values instead of re-deriving them. Several files are inputs to `npm run regenerate`, which produces TypeScript code and other generated artifacts.

## Key parts

- **Hand-written roots and sources**
  - `authorization-roles.root.yaml`: preset staff and platform roles, plus the computed `audience` roles (`guest`, `unverified`, `customer`).
  - `cookies.root.yaml`: the cookies no module owns (the session cookie and the `isAuth` hint).
  - `frontend-links.root.yaml`: frontend route paths used in mail and sitemap links that no module owns.
  - `audit-actions.yaml`: audit actions that belong to no single module. It is the source for the `CoreAuditAction` wire strings.
- **Generated, merged files** (built by `npm run regenerate`, not edited by hand)
  - `authorization-roles.generated.yaml`: the root file merged with per-module `authorization-roles.yaml` contributions. Both backends seed from it.
  - `cookies.generated.yaml`: the root file merged with each module's `cookies.yaml`. Cookie-setting code reads names and lifetimes from it, and the log scrubber reads its `secret` entries.
  - `frontend-links.generated.yaml`: also synced to the paired frontend (`sync:frontend`), whose tests walk its router against the paths.
- **Kernel data files** (not read at boot, used for code generation)
  - `defaults.yaml`: default numbers, each overridable by an environment variable.
  - `jobs.yaml`: the kernel's scheduled jobs. Together with module jobs it also feeds `docker/crontab`.
  - `rate-limits.yaml`: the browsing, api-key and upload budgets.
  - `outbox.yaml`: the outbox retry defaults. It generates `src/kernel/outbox.ts`.
- **Observability and safety rules**
  - `metrics.yaml`: the catalog of infrastructure metrics (name, kind, help, labels, buckets).
  - `log-redaction.yaml`: keys that logs and traces must never carry in clear. Keys are compared after normalisation.
  - `semantic-log-names.yaml`: maps code field names to OpenTelemetry-style log names, with `app.*` for custom attributes.
  - `images.yaml`: allowed raster upload formats, identified by magic bytes. SVG is excluded.
- **`schemas/`**: generated JSON Schemas (draft 2020-12), one per rules file, that describe each file's shape.

## How it connects

- **`src/modules/access/` and `src/modules/account/`**: the generated role, cookie and link files merge in per-module contributions (`authorization-roles.yaml`, `cookies.yaml`). The listed modules are probably among those contributors, but the evidence doesn't say which ones.
- **`src/infrastructure/adapters/`**: the backend code that sets cookies, scrubs logs, and handles uploads and metrics reads these rules. The evidence doesn't say which adapters do so.
- **`shared/`**: the parent area these rules belong to. The evidence doesn't describe a more specific relationship.
- **Paired frontend**: it receives `frontend-links.generated.yaml` through `sync:frontend`, and `cookies.root.yaml` uses the same format as the frontend's own storage.

## Where to start

- `authorization-roles.root.yaml`: shows the root-plus-module-contribution pattern and the preset roles. Read it next to `authorization-roles.generated.yaml` to see what `npm run regenerate` produces.
- `defaults.yaml` or `rate-limits.yaml`: short examples of the "plain data, overridable, code-generated" convention used by the kernel files.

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
- `shared/rules/audit-actions.yaml` — Declares the audit actions that belong to no single module. The guards emit them for requests refused before any domain saw them, so no module could own them. It is the source of truth for the `CoreAuditAction` set of wire strings.
- `shared/rules/authorization-roles.generated.yaml` — The generated, flat definition of the preset roles every installation starts with. It lists which permission sets each staff or platform role holds, and which sets each request audience (`guest`, `unverified`, `customer`) gets. Both the Node and PHP/Laravel backends read the same committed bytes in their seeders, so the two implementations produce the same product rather than only passing the same tests. It is produced by `npm run regenerate` and must not be edited by hand.
- `shared/rules/authorization-roles.root.yaml` — Hand-written root of the authorization role catalogue. It defines the preset staff and platform roles every installation starts with, plus the computed `audience` roles (`guest`, `unverified`, `customer`). `npm run regenerate` merges per-module `authorization-roles.yaml` contributions into it to produce `shared/rules/authorization-roles.generated.yaml`. Both the Node and PHP/Laravel backends seed from that generated file, so the two implementations produce the same product, not just the same rule behaviour.
- `shared/rules/cookies.generated.yaml` — A generated registry of every cookie the backend sets. It is built by `npm run regenerate` from `shared/rules/cookies.root.yaml` plus each module's `cookies.yaml`, and must not be edited by hand. Code that sets a cookie reads its name and lifetime from here, and the log scrubber reads the `secret` entries. `docs/understand/data-protection.md` links to it.
- `shared/rules/cookies.root.yaml` — Declares the cookies the backend sets that no module owns: the session cookie and the `isAuth` sign-in hint. It is the single source for each cookie's name, lifetime and secrecy. The code that sets the cookies reads it, and so does the log scrubber (for the `secret` ones). `docs/understand/data-protection.md` links to it, and the paired frontend uses the same format for what it stores itself.
- `shared/rules/defaults.yaml` — Holds the plain-number default values that both backends start from. Each value has a corresponding environment variable that overrides it. The number in this file is what an unset variable means. The file is not read at boot. According to its header comment, `npm run regenerate` generates a TypeScript defaults file from it.
- `shared/rules/frontend-links.generated.yaml` — A generated rules file listing the frontend paths the backend puts in mail and sitemap links, under the paired frontend's `/<locale>/`. Each path is a route the frontend actually serves, since a path the router lacks would be a 404 in the reader's inbox. The frontend receives this file too (`sync:frontend`), and its tests walk the router against it.
- `shared/rules/frontend-links.root.yaml` — Declares the frontend route paths that the backend embeds in mail and sitemap links, under the paired frontend's `/<locale>/` prefix. It holds only the rows that no single module owns. Each path must be a real frontend route, because a path the router lacks becomes a 404 in the reader's inbox. For that reason the frontend gets this file too (`sync:frontend`), and its tests walk the router against it.
- `shared/rules/images.yaml` — Declares which raster image formats an upload may be, identified by their leading bytes (magic numbers) rather than the client-supplied `Content-Type`, which is whatever the client wrote. Only raster formats are listed; SVG is excluded because it is XML that browsers execute.
- `shared/rules/jobs.yaml` — Declares, as data, the kernel's scheduled jobs that belong to no module. A module's own jobs live in its own module definition under `jobs:` with the same fields. The file is not read at boot: `npm run regenerate` turns it into a generated TypeScript jobs file and, together with module jobs, into `docker/crontab`.
- `shared/rules/log-redaction.yaml` — Declares which keys a log line or trace span may never carry in clear. Key names are compared after normalisation (lowercased, `_` and `-` dropped), so one entry covers every spelling (`new_password` / `newPassword` / `new-password`).
- `shared/rules/metrics.yaml` — Declarative catalog of every infrastructure metric: its name, kind, help text, label names and (for histograms) buckets. Dashboards and alert rules are written against these names, so they are kept as data that a twin copy can reuse. Recording, `collect()` hooks and the registry remain in code. A module's own metrics stay in its own `metrics.ts`.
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
