---
source: src/infrastructure/config/shared-rules/log-redaction.ts
source_sha256: 7b61b6bae6e4a135ad38497a36919f8fc94b6eaae0055c77897719b95a24f470
context_sha256: 078b05b95c36781a52cd41dc5215f6041bb588859fd33a65b66ac69502179e47
generated_at: 2026-12-14T10:38:58.887562+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/log-redaction.ts

## Purpose
Defines the Zod schema for `shared/rules/log-redaction.yaml`. That file declares which log keys are credentials, which are personal data, and which URL query parameters a trace span may not carry. This module describes only the shape of that data. It contains no redaction logic.

## Key elements
- `logRedactionSchema`: an exported `z.strictObject`, so unknown keys are rejected. It has four required fields:
  - `sensitiveFields`: exact key names (after normalisation) whose values are replaced and never logged.
  - `sensitiveKeyFragments`: fragments that make a key sensitive wherever they appear in it.
  - `personalFields`: personal-data keys, hashed by default rather than dropped.
  - `traceUrlSecrets`: query parameters a span's URL attributes may not carry in clear.
- `names` (module-private): a non-empty array of non-empty strings, used by all four fields.

## Relationships
- `src/infrastructure/config/shared-rules/registry.ts` is a neighbor in the same directory. By the shared-rules layout, it is the likely place where this schema is registered for the YAML rule file.
- `src/infrastructure/adapters/log-scrub.ts` is the likely consumer of the validated rule lists when scrubbing logs.

## Notes
- Every list must contain at least one entry, and no entry may be an empty string. An empty list in the YAML fails validation.
- Because the schema is strict, adding a new category to the YAML requires adding it here first.
- The comments refer to key "normalisation", but this file does not implement it.
- The file header says it uses relative imports only, per `load.ts` in the same directory.
