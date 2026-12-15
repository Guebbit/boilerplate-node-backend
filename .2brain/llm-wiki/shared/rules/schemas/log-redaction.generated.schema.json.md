---
source: shared/rules/schemas/log-redaction.generated.schema.json
source_sha256: 3f132716ce0d7748f5c0fdf85031a260e6198ec8815c3a18c10c97e0cd5fc388
context_sha256: fa312fa33215790c76bb8a845847562bafd3585ef2badb217ab1a0ba5dc77e63
generated_at: 2026-12-14T10:24:20.022223+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/schemas/log-redaction.generated.schema.json

## Purpose
A generated JSON Schema (draft 2020-12) that defines the shape of the log-redaction rules configuration. It describes four lists of strings used to decide which log data is sensitive, and it rejects any configuration that deviates from that shape.

## Key elements
- `sensitiveFields`: array of non-empty strings (at least one item).
- `sensitiveKeyFragments`: array of non-empty strings (at least one item).
- `personalFields`: array of non-empty strings (at least one item).
- `traceUrlSecrets`: array of non-empty strings (at least one item).
- `required`: all four properties must be present.
- `additionalProperties: false`: unknown keys are not allowed.

## Relationships
- `src/infrastructure/adapters/log-scrub.ts` is the related neighbor in the dependency graph. It is the log-scrubbing adapter, so it is presumably the consumer of the rule lists this schema describes. The schema itself contains no reference to it.

## Notes
- The `.generated` name indicates the file is produced by tooling, so edits should go to the source of truth and the file should be regenerated rather than edited by hand. The source is not visible in this file.
- Each list needs at least one entry, so an empty list fails validation.
- The schema only fixes the structure. It does not say how each list is matched or applied. Semantics such as exact-name matching versus substring matching are not specified here. The names suggest `sensitiveKeyFragments` is matched by fragment, but that is an inference.
