---
source: src/infrastructure/config/shared-rules/registry.ts
source_sha256: 24c8678a769a9fb742e82efbe1fda714c92b6d5a4915fd253bd269d145278a02
context_sha256: 40adcebbf3125159a18e5c9a374f4b14d2430730304da530c1641268c48cb0a1
generated_at: 2026-12-14T10:39:39.558640+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/registry.ts

## Purpose
Single list of every shared rules file together with its Zod schema, and, where code needs the data as types, a spec for the TypeScript file generated from it. `regenerate` reads this list to write `shared/rules/schemas/<name>.generated.schema.json` and the generated TypeScript file of entries that declare one. The boot-time loaders read the same schemas.

## Key elements
- `SharedRuleEntry` (interface):
  - `schema`: the Zod type the document must satisfy.
  - `generate?`: a `GenerateSpec` with the output path and exports. Present when the data types a union, so code imports a generated file rather than the YAML.
  - `file?`: the data file under `shared/rules/` when it is not `<key>.yaml`. An assembled file is `<key>.generated.yaml`.
- `SHARED_RULES`: a read-only `Record<string, SharedRuleEntry>` from rule name to entry. The schema file is named by the key.

Registered keys and their generated output (`out`):
- `audit-actions`: generates a file under `src/infrastructure/observability/` exporting `coreAuditActions` (`keyed-list`, field `actions`).
- `cookies`: uses the data file `cookies.generated.yaml`. Generates a file under `src/infrastructure/http/` exporting `cookieData`.
- `defaults`: generates a file under `src/infrastructure/config/` exporting `sharedDefaults`.
- `images`: generates a file under `src/infrastructure/adapters/` exporting `imageRuleData`.
- `jobs`: generates a file under `src/app/` exporting `appJobData`.
- `metrics`: generates a file under `src/infrastructure/observability/` exporting `infrastructureMetricData`.
- `outbox`: generates a file under `src/kernel/` exporting `outboxRuleData`.
- `rate-limits`: generates a file under `src/infrastructure/http/middlewares/` exporting `infrastructureRateLimitData`.
- `semantic-log-names`: generates a file under `src/infrastructure/adapters/` exporting `semanticLogNameData`.
- `frontend-links` and `log-redaction`: schema only, with no generated TypeScript.

Each `out` file is named `<key>.generated.ts`. All exports use the `verbatim` shape except `coreAuditActions`.

## Relationships
- Imports each sibling `*Schema` from `audit-actions`, `cookies`, `defaults`, `frontend-links`, `images`, `jobs`, `log-redaction`, `metrics`, `outbox`, `rate-limits` and `semantic-log-names`, and wires each into `SHARED_RULES`.
- Imports the `GenerateSpec` type from `generate-spec.ts`, which defines the shape of every `generate` block.
- The generator script `scripts/contracts/generate-shared-rule-schemas.ts` is the consumer of this registry. Per the module doc, it is the `regenerate` step that writes the schema JSON and generated TS.

## Notes
- Imports must stay relative. The module doc points to `src/infrastructure/config/shared-rules/load.ts` for the reason.
- Some generated files feed code that adds logic on top, such as `jobs.ts` and `rate-limit.ts`, per the export descriptions.
- Some `outbox` and `defaults` values can be overridden by environment variables, per their export descriptions.
