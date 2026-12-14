---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: shared/rules/
files: 27
updated: 2026-12-14T09:38:51.709515+00:00
---

# shared/rules/

## Purpose

`shared/rules/` holds the backend's rules and tuning data as YAML, shared by the Node backend and its PHP/Laravel twin. Roles, cookies, limits, defaults, job schedules, log redaction and similar policy are declared here once, as data, so both implementations produce the same product. Most files are source lists, not runtime config. `npm run regenerate` turns them into generated files and TypeScript, and the code reads those.

## Key parts

- **Authorization roles**: `authorization-roles.root.yaml` is the hand-written root. It defines the preset staff and platform roles and the computed `audience` roles (guest, unverified, customer). Modules add to it through their own `authorization-roles.yaml`. `authorization-roles.generated.yaml` is the merged, flat output that both backends seed from.
- **Cookies**: `cookies.root.yaml` covers only the cookies no module owns (the session cookie and the sign-in hint). `cookies.generated.yaml` is the merged catalog. Cookie-setting code reads names and lifetimes from it, and the log scrubber reads its `secret` entries.
- **Frontend links**: `frontend-links.root.yaml` and `frontend-links.generated.yaml` list the frontend routes used for links in mail and sitemaps. The generated file is also synced to the frontend (`sync:frontend`), whose tests check it against the router.
- **Kernel numbers and policies**: `defaults.yaml` (plain-number defaults, each overridable by an environment variable), `rate-limits.yaml` (`global`, `apiKey` and `uploads` budgets), `outbox.yaml` (retry and retention policy, copied by the PHP twin) and `jobs.yaml` (the kernel's own scheduled jobs). The `jobs.yaml` entries also feed `docker/crontab`.
- **Upload and audit rules**: `images.yaml` lists the allowed raster formats, identified by magic bytes. SVG is excluded on purpose. `audit-actions.yaml` lists audit actions that no module owns, emitted by guards for requests refused early.
- **Observability**: `log-redaction.yaml` lists keys that must never appear in clear in logs or spans. Keys are compared after normalisation, so spellings like `new_password` and `newPassword` match one entry. `metrics.yaml` is the catalogue of infrastructure metrics. `semantic-log-names.yaml` maps code field names to log names, using OpenTelemetry names where they exist and `app.*` otherwise.
- **`schemas/`**: generated JSON Schemas (draft 2020-12), one per rules file, that validate each document's shape.

## How it connects

- **Repository root**: `npm run regenerate` and `sync:frontend` are repo-level commands. They merge the `*.root.yaml` files with module-level files and emit the `*.generated.yaml` files and schemas. They also emit TypeScript such as `src/kernel/outbox.ts` and the rate-limit files under `src/infrastructure/http/middlewares/`. The `docker/crontab` is generated from `jobs.yaml` plus module jobs.
- **`src/modules/notes/` and `src/modules/site/`**: These modules sit alongside this one in the dependency graph. Modules contribute their own role, cookie, link and job declarations in their own files, and those are merged into the generated outputs here. The evidence given does not say which of these files each module contributes.
- **`src/infrastructure/adapters/`**: Listed as a connection. The rules provided do not show how it uses them.

## Where to start

- `authorization-roles.root.yaml`: a clear example of the root-plus-module-plus-generated pattern, with the "do not edit the generated file" rule.
- `defaults.yaml`: the simplest rules file, which shows how data here becomes generated code with environment-variable overrides.

## Connected modules
```mermaid
flowchart LR
    m_shared_rules["shared/rules/"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_modules_notes["src/modules/notes/<br/>52 files"]
    m_src_modules_site["src/modules/site/<br/>10 files"]
    m_shared_rules --- m_src_infrastructure_adapters
    m_shared_rules --- m_src_modules_notes
    m_shared_rules --- m_src_modules_site
    style m_shared_rules stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_modules_notes|src/modules/notes/]] · [[target-repo_src_modules_site|src/modules/site/]]

## Files
- `shared/rules/audit-actions.yaml` — Declares the audit actions that belong to no module. The guards emit them for requests refused before any domain saw them, so no module could own them. The file is a source list, not a runtime config.
- `shared/rules/authorization-roles.generated.yaml` — The committed, generated list of preset roles every installation starts with, plus the per-request "audience" roles. It is flat, with no inheritance. Both the Node and PHP/Laravel backends seed from these identical bytes, so the two implementations produce the same product and not just the same test results. Roles are a starting point; a deployment may edit them afterwards. Do not edit this file by hand: change `authorization-roles.root.yaml` or a module's `authorization-roles.yaml`, then run `npm run regenerate`.
- `shared/rules/authorization-roles.root.yaml` — This file is the hand-written root of the authorization role data. It defines the preset staff and platform roles every installation starts with, plus the computed `audience` roles (guest, unverified, customer). Modules add to it through their own `authorization-roles.yaml`, and `npm run regenerate` merges everything into `shared/rules/authorization-roles.generated.yaml`. Both the Node and PHP/Laravel backends seed from that generated file, so the two implementations produce the same product rather than just passing the same tests.
- `shared/rules/cookies.generated.yaml` — A generated catalog of every cookie the backend sets, declared once. The code that sets a cookie reads its name and lifetime from here, and the log scrubber reads the `secret` entries to know what to redact. This file holds only the rows no module owns: the session cookie and the sign-in hint. Modules declare their own cookies in their own module-level cookie files. Do not edit it by hand: change a source file and run `npm run regenerate`.
- `shared/rules/cookies.root.yaml` — Single source of truth for the cookies the backend sets that no module owns: the session cookie and the sign-in hint cookie. The code that sets a cookie reads its name and lifetime from here, and the log scrubber reads the `secret` ones. `docs/understand/data-protection.md` links to this file.
- `shared/rules/defaults.yaml` — Holds the plain-number defaults that both backends start from. Each value has an environment variable that overrides it, and the number in this file is what an unset variable means. The file is not read at boot. `npm run regenerate` generates a TypeScript defaults file from it.
- `shared/rules/frontend-links.generated.yaml` — A generated rules file listing the frontend paths the backend uses when building links in mail and sitemaps. Each path is a route in the paired frontend, placed under `/<locale>/`. The file is also synced to the frontend (`sync:frontend`), whose tests walk the router against it, so a link can't point at a route the router lacks (a 404 in the reader's inbox).
- `shared/rules/frontend-links.root.yaml` — Declares the frontend link paths that no single module owns. The backend uses these paths when building links in mail and sitemaps, under the paired frontend's `/<locale>/` prefix. Each path is the frontend's own route. A path the router doesn't have would be a 404 in a reader's inbox, so the frontend also receives this file (`sync:frontend`) and its tests walk the router against it.
- `shared/rules/images.yaml` — Declares which raster image formats an upload may be, identified by their leading bytes (magic numbers) rather than the client-supplied `Content-Type`. SVG is deliberately excluded because browsers execute it as XML. It is the source of truth for upload image validation.
- `shared/rules/jobs.yaml` — Declares the kernel's own scheduled jobs as data: the ones that belong to no module. A module's jobs live in its own module manifest under `jobs:` with the same fields. This file is not read at boot. `npm run regenerate` turns it into a generated TypeScript jobs file and, together with module jobs, into `docker/crontab`.
- `shared/rules/log-redaction.yaml` — Declares which keys a log line or trace span must never carry in clear. Key names are compared after normalisation (lowercase, `_` and `-` dropped), so one entry covers every spelling (`new_password` / `newPassword` / `new-password`).
- `shared/rules/metrics.yaml` — Declarative catalogue of every infrastructure metric: its name, kind, help text, label names and (for histograms) buckets. Dashboards and alert rules are written against these names, so they are kept as data that a twin copy of the project can reuse. Recording, `collect()` hooks and the registry remain code, and a module's own metrics stay in its `metrics.ts`.
- `shared/rules/outbox.yaml` — Declares the default retry and retention policy for the transactional outbox as plain data. The PHP twin copies these values. The file is not read at boot. `npm run regenerate` turns it into `src/kernel/outbox.ts`.
- `shared/rules/rate-limits.yaml` — Declares the kernel's rate-limit budgets as data: the browsing brake (`global`), the api-key brake (`apiKey`) and the upload brake (`uploads`). It is not read at boot. `npm run regenerate` turns it into generated TypeScript under `src/infrastructure/http/middlewares/`. Key generators, what counts as a success and what is skipped stay in code (`rate-limit.ts`).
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
[[target-repo_INDEX|← target-repo index]]
