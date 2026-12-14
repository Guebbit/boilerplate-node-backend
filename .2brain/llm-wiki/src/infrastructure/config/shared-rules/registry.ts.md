---
source: src/infrastructure/config/shared-rules/registry.ts
source_sha256: 24c8678a769a9fb742e82efbe1fda714c92b6d5a4915fd253bd269d145278a02
context_sha256: 40adcebbf3125159a18e5c9a374f4b14d2430730304da530c1641268c48cb0a1
generated_at: 2026-12-14T07:48:44.460945+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/registry.ts

## Purpose
Single list of every shared rules file together with its Zod schema. The `regenerate` step reads it to write `shared/rules/schemas/<name>.generated.schema.json`, plus a generated TypeScript file for entries that declare one. The boot-time loaders read the same schemas. It uses relative imports only (see `load.ts`).

## Key elements
- `SharedRuleEntry` (interface) with these fields:
  - `schema`: the `z.ZodType` the document must satisfy.
  - `generate?`: a `GenerateSpec`. It is present when the data types a union, so code imports a generated file instead of the YAML.
  - `file?`: the data file under `shared/rules/`, when it isn't `<key>.yaml`. An assembled file is `<key>.generated.yaml`.
- `SHARED_RULES` (`Readonly<Record<string, SharedRuleEntry>>`): maps rule name to entry. The schema file is named by the key.
  - **Entries with a `generate` spec** (each exports a single named constant; the output path is the `out` value in the spec):
    - `audit-actions` → `coreAuditActions`, shape `keyed-list`, field `actions`
    - `cookies` → `cookieData`
    - `defaults` → `sharedDefaults`
    - `images` → `imageRuleData`
    - `jobs` → `appJobData`
    - `metrics` → `infrastructureMetricData`
    - `outbox` → `outboxRuleData`
    - `rate-limits` → `infrastructureRateLimitData`
    - `semantic-log-names` → `semanticLogNameData`
  - **Entries with no `generate` spec:** `frontend-links` and `log-redaction` are schema-only.

## Relationships
- Imports one `*Schema` from each sibling file: `audit-actions.ts`, `cookies.ts`, `defaults.ts`, `frontend-links.ts`, `images.ts`, `jobs.ts`, `log-redaction.ts`, `metrics.ts`, `outbox.ts`, `rate-limits.ts` and `semantic-log-names.ts`.
- Imports the `GenerateSpec` type from `generate-spec.ts`. That type describes each `generate` block (`out` and `exports`).
- `scripts/contracts/generate-shared-rule-schemas.ts` is a graph neighbor. The file's own header names `regenerate` as the consumer that writes the schema JSON and generated TS, and this script is likely that consumer.

## Notes
- The file is registry data only. Adding a new shared rules file means adding its schema import and an entry here.
- Every generated export in this registry uses `shape: 'verbatim'`, except `coreAuditActions`, which uses `keyed-list`.
- `cookies` is the only entry that sets `file` (`cookies.generated.yaml`), which marks it as an assembled data file.
- Some descriptions say the generated data is only part of the picture. For example, `jobs.ts` adds what each job runs, and `rate-limit.ts` adds the key and skip logic for the rate-limit budgets.
