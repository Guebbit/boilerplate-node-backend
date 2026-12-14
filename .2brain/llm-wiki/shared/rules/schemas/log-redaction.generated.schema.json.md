---
source: shared/rules/schemas/log-redaction.generated.schema.json
source_sha256: 3f132716ce0d7748f5c0fdf85031a260e6198ec8815c3a18c10c97e0cd5fc388
context_sha256: fa312fa33215790c76bb8a845847562bafd3585ef2badb217ab1a0ba5dc77e63
generated_at: 2026-12-14T07:34:18.837161+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/schemas/log-redaction.generated.schema.json

## Purpose
A generated JSON Schema (draft 2020-12) that defines the shape of the log-redaction rules configuration. It describes four lists of strings used to decide which log data counts as sensitive or personal, so rule data can be validated before use.

## Key elements
All four properties are required. Each is an array with at least one item (`minItems: 1`), and every item is a non-empty string (`minLength: 1`).

- `sensitiveFields`: list of field names treated as sensitive.
- `sensitiveKeyFragments`: list of key-name fragments that mark a key as sensitive.
- `personalFields`: list of field names holding personal data.
- `traceUrlSecrets`: list of strings tied to secrets in trace URLs.

The root is an object with `additionalProperties: false`, so no other keys are allowed.

## Relationships
- `src/infrastructure/adapters/log-scrub.ts` is the related adapter in the dependency graph. It is presumably the consumer of rule data conforming to this schema. Its internals are not visible here.

## Notes
- The file name has `.generated`, so it is produced by tooling. Change its source and regenerate rather than editing it by hand.
- The schema checks structure only. It does not say how entries are matched, such as exact versus substring or case sensitivity.
- Empty lists and empty strings fail validation.
