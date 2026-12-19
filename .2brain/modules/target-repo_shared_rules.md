---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: shared/rules/
files: 27
updated: 2026-12-19T04:54:55.179496+00:00
---

# shared/rules/

## Purpose

`shared/rules/` holds the language-neutral, data-only rules that the Node and PHP/Laravel backends both follow: preset roles, cookies, defaults, rate limits, jobs, outbox policy, image formats, log redaction, metrics, frontend links, and log field names. Keeping them as YAML lets the two implementations produce the same product and not just pass the same tests. Most files are inputs to `npm run regenerate`. Per the file descriptions, only a few are described as read or consumed directly at runtime, such as the cookie and redaction lists.

## Key parts

- **Authorization roles**: `authorization-roles.root.yaml` is the hand-written root. It holds the preset staff roles and the `guest`, `unverified` and `customer` audience roles. `authorization-roles.generated.yaml` is the merged result, committed byte-identical in both backends, and both seeders read it. Modules add their own roles and grants from their own folders.
- **Root and generated pairs**: `cookies.root.yaml` and `frontend-links.root.yaml` hold only the rows no module owns. Modules declare the rest themselves. The matching `*.generated.yaml` files are regenerated and must not be edited by hand.
  - Cookies: the code that sets a cookie reads its name and lifetime from the catalog. The log scrubber reads the `secret` entries.
  - Frontend links: the paths used in mail and sitemap links. They are synced to the frontend (`sync:frontend`), whose tests walk the router against the file so a link never lands on a 404.
- **Kernel data feeding generated code**: `defaults.yaml`, `rate-limits.yaml`, `jobs.yaml` and `outbox.yaml` are not read at boot. `npm run regenerate` turns them into TypeScript files. `jobs.yaml`, together with module jobs, also produces `docker/crontab`. Env vars override the defaults.
- **Validation and observability rules**:
  - `images.yaml` lists the allowed raster formats by magic number. SVG is excluded.
  - `log-redaction.yaml` lists keys that must never appear in clear in logs or traces.
  - `semantic-log-names.yaml` maps camelCase log fields to OpenTelemetry or `app.*` names.
  - `metrics.yaml` is the catalogue of infrastructure metrics.
  - `audit-actions.yaml` lists audit actions that no module owns, emitted by the guards for refused requests.
- **`schemas/`**: generated JSON Schemas (draft 2020-12), one per rule file. They describe each file's shape so the data can be validated before use.

## How it connects

- **Repository root**: the `npm run regenerate` and `sync:frontend` scripts, along with `docker/crontab`, `docs/understand/data-protection.md` and the paired frontend, are tied to these files. This is why the root appears as a dependency.
- **`src/infrastructure/adapters/`**: consumes these rules through generated code and shared definitions. Examples include rate-limit budgets written under `src/infrastructure/http/middlewares/` and the image, log or metrics settings. The evidence does not say which adapters read which file.
- **`src/modules/notes/` and `src/modules/site/`**: modules contribute their own roles, jobs, cookies and links from their own folders. Those are merged with the root files here at regeneration. They are not defined in `shared/rules/`.

## Where to start

- `authorization-roles.root.yaml`: the clearest example of the root, module and generated pattern, and it shows how the two backends are kept in sync.
- `defaults.yaml` or `rate-limits.yaml`: short, plain-data examples of a rule file that `npm run regenerate` turns into TypeScript. Read the matching file in `schemas/` to see how the shape is enforced.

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
- `shared/rules/audit-actions.yaml` — Declares the audit actions that belong to no module. The guards emit them for requests refused before any domain saw them, so no module could own them. The file is a YAML list of wire strings with descriptions.
- `shared/rules/authorization-roles.generated.yaml` — The committed, generated list of preset roles every installation starts with, plus the per-request "audience" roles. It is flat, with no inheritance. Both the Node and PHP/Laravel backends seed from these identical bytes, so the two implementations produce the same product and not just the same test results. Roles are a starting point; a deployment may edit them afterwards. Do not edit this file by hand: change `authorization-roles.root.yaml` or a module's `authorization-roles.yaml`, then run `npm run regenerate`.
- `shared/rules/authorization-roles.root.yaml` — The hand-written root of the authorization role model. It defines the preset staff roles every installation starts with, plus the `audience` roles (`guest`, `unverified`, `customer`) that no module owns. Modules add their own roles, grants and descriptions from their own folders. `npm run regenerate` merges everything into `authorization-roles.generated.yaml`. That generated file is committed byte-identical in the Node and PHP Laravel backends, and both seeders read it. This keeps the two backends producing the same product rather than just passing the same tests.
- `shared/rules/cookies.generated.yaml` — A generated catalog of every cookie the backend sets, declared once. The code that sets a cookie reads its name and lifetime from here, and the log scrubber reads the `secret` entries to know what to redact. This file holds only the rows no module owns: the session cookie and the sign-in hint. Modules declare their own cookies in their own module-level cookie files. Do not edit it by hand: change a source file and run `npm run regenerate`.
- `shared/rules/cookies.root.yaml` — Declares the cookies the backend sets that no module owns, in one place. The code that sets each cookie reads its name and lifetime from here, and the log scrubber reads the `secret` ones. Docs (`docs/understand/data-protection.md`) link here. Modules that set their own cookies declare them in their own per-module cookie files.
- `shared/rules/defaults.yaml` — Holds the plain-number defaults that both backends start from. Each value has an environment variable that overrides it, and the number in this file is what an unset variable means. The file is not read at boot. `npm run regenerate` generates a TypeScript defaults file from it.
- `shared/rules/frontend-links.generated.yaml` — A generated YAML file listing the frontend paths the backend puts in mail and sitemap links, all under the paired frontend's `/<locale>/`. It exists so the backend and the frontend share one list of routes. The frontend receives it too (`sync:frontend`), and its tests walk the router against the file so a link never lands on a 404 in a reader's inbox.
- `shared/rules/frontend-links.root.yaml` — Declares the frontend paths the backend embeds in mail and sitemap links, relative to the paired frontend's `/<locale>/`. Each path must be a real frontend route, since a missing route becomes a 404 in a reader's inbox. For that reason the file is also synced to the frontend (`sync:frontend`), whose tests walk the router against it. This file holds only the rows that no single module owns.
- `shared/rules/images.yaml` — Declares which raster image formats an upload may be, identified by their leading bytes (magic numbers) rather than the client-supplied `Content-Type`. SVG is deliberately excluded because browsers execute it as XML. It is the source of truth for upload image validation.
- `shared/rules/jobs.yaml` — Declares the kernel's own scheduled jobs as data: the ones that belong to no module. A module's jobs live in its own module manifest under `jobs:` with the same fields. This file is not read at boot. `npm run regenerate` turns it into a generated TypeScript jobs file and, together with module jobs, into `docker/crontab`.
- `shared/rules/log-redaction.yaml` — Declares which keys a log line or trace span must never carry in clear. Key names are compared after normalisation (lowercase, `_` and `-` dropped), so one entry covers every spelling (`new_password` / `newPassword` / `new-password`).
- `shared/rules/metrics.yaml` — Declarative catalogue of every infrastructure metric: its name, kind, help text, label names and (for histograms) buckets. Dashboards and alert rules are written against these names, so they are kept as data that a twin copy of the project can reuse. Recording, `collect()` hooks and the registry remain code, and a module's own metrics stay in its `metrics.ts`.
- `shared/rules/outbox.yaml` — Declares the default retry and retention policy for the transactional outbox as plain data. The PHP twin copies these values. The file is not read at boot. `npm run regenerate` turns it into `src/kernel/outbox.ts`.
- `shared/rules/rate-limits.yaml` — Declares the kernel's rate-limit budgets as data: the browsing ("global") brake, the api-key brake and the image-upload brake. It isn't read at boot. `npm run regenerate` generates a TypeScript rate-limits file from it, written to the `src/infrastructure/http/middlewares/` directory. Key generators, success counting and skip logic stay in code (`rate-limit.ts`).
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
