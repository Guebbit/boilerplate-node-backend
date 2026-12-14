---
source: src/infrastructure/config/shared-rules/log-redaction.ts
source_sha256: 7b61b6bae6e4a135ad38497a36919f8fc94b6eaae0055c77897719b95a24f470
context_sha256: 078b05b95c36781a52cd41dc5215f6041bb588859fd33a65b66ac69502179e47
generated_at: 2026-12-14T07:48:06.976974+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/log-redaction.ts

## Purpose
Defines the Zod schema for `shared/rules/log-redaction.yaml`. That file declares which log keys are credentials, which are personal data, and which URL query parameters a trace span may not carry. This module describes only the shape of the data. It contains no redaction logic.

## Key elements
- `logRedactionSchema`: an exported `z.strictObject` with four required fields. Unknown keys are rejected. Each field is a non-empty array of non-empty strings.
  - `sensitiveFields`: exact key names (after normalisation) whose values are replaced and never logged.
  - `sensitiveKeyFragments`: fragments that make a key sensitive wherever they appear in it.
  - `personalFields`: personal-data keys, hashed by default rather than dropped.
  - `traceUrlSecrets`: query parameters that a span's URL attributes may not carry in clear.
- `names` (module-private): the shared `z.array(z.string().min(1)).min(1)` building block.

## Relationships
- `src/infrastructure/adapters/log-scrub.ts` is a graph neighbor. The schema describes the redaction rules that log scrubbing works with.
- `src/infrastructure/config/shared-rules/registry.ts` is a graph neighbor. The schema is part of the shared-rules configuration that the registry deals with.

## Notes
- The module doc says to use relative imports only. See `load.ts` in the same directory for the reason.
- Because the schema is strict, adding a new list to the YAML requires adding it here too.
- Empty lists and empty strings fail validation.
