---
source: tests/cross-cutting/contract-scalars.test.ts
source_sha256: 14b80808a450ca74e3a8d9a184116e0c84a08ac6fad3afba4e284d3c01d4b57b
context_sha256: 346e6dd44cf6e608469481044ee02e5e5c38e565a061419e2b07a6f063420832
generated_at: 2026-12-14T08:28:22.640333+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-scalars.test.ts

## Purpose
A guard test that keeps `infrastructure`'s hand-declared HTTP scalars (page size, page number, hard-delete default, id pattern) in sync with the OpenAPI contract. Orval flattens the shared `PageSize`, `Page` and `hardDelete` components into one generated constant per operation, so `infrastructure` can't import a single canonical constant without naming a domain. This test substitutes for that import: if the contract changes and `infrastructure` doesn't, it fails instead of silently returning 422 for a legal value.

## Key elements
- `constantsEndingIn(suffix)`: returns `[name, value]` entries from the generated `@api/schemas.zod` module whose export name ends with the suffix. Sweeping the generated module means new endpoints are covered automatically.
- Canary test: asserts that `PageSizeMax` and `PageMax` sweeps are non-empty, so a change in orval's naming can't make the other tests pass vacuously.
- Page size tests: every `*PageSizeMax` value must be accepted by `pageSizeSchema`, and `value + 1` must be rejected. Together these catch both a raised and a lowered contract maximum.
- Page tests: the same accept/reject pair for every `*PageMax` value against `pageSchema`.
- Hard-delete test: every `*HardDeleteDefault` must equal `hardDeleteSchema.parse(undefined)`.
- Id pattern test: at least one generated `*RegExp` constant must have a `source` equal to `CONTRACT_ID_PATTERN`.

## Relationships
- `src/infrastructure/http/schemas.ts`: supplies `pageSchema`, `pageSizeSchema` and `hardDeleteSchema`, the hand-declared bounds that this test checks against the generated constants.
- `src/infrastructure/http/ids.ts`: supplies `CONTRACT_ID_PATTERN`. `ids.ts` identifies a request schema's id fields by this pattern, so the test confirms the contract still emits it.

## Notes
- The generated constants come from the orval-generated `@api/schemas.zod` module, which is the source of truth for the comparisons.
- Matching is by name suffix, so it depends on orval's naming (`PageSizeMax`, `PageMax`, `HardDeleteDefault`, `RegExp`).
- The id-pattern check only requires that some constant matches (`> 0`). It doesn't require every id field to match.
