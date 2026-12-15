---
source: tests/cross-cutting/contract-scalars.test.ts
source_sha256: 5aa41faaa3e04dfb5e753714e59c9054d9309a04058ecf4bba0613f1a00f4c13
context_sha256: 346e6dd44cf6e608469481044ee02e5e5c38e565a061419e2b07a6f063420832
generated_at: 2026-12-14T12:55:25.950963+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-scalars.test.ts

## Purpose
Guards the shared scalars that `infrastructure` declares (page size, page, hard-delete default, id pattern) against drift from the OpenAPI contract. `PageSize` and `hardDelete` are single shared components in `openapi.yaml`, but orval emits one constant per operation. `infrastructure` therefore can't import a single constant without naming a domain. This test stands in for the guarantee an import would give. If the contract changes and regenerated constants move but `infrastructure` doesn't, the test fails. Without it, requests would silently get a 422 for values the contract calls legal.

## Key elements
- `constantsEndingIn(suffix)`: returns `[name, value]` pairs for every export of the generated `@api/schemas.zod` module whose name ends in `suffix`. It sweeps the generated module rather than a fixed list, so new endpoints are covered automatically.
- Canary test: asserts the sweeps for `PageSizeMax`, `PageMax` and `HardDeleteDefault` find constants (more than 5, more than 5 and more than 0 respectively). This catches a change in orval's naming that would make the other tests check nothing.
- Page-size tests:
  - Every `*PageSizeMax` value must be accepted by `pageSizeSchema`.
  - `value + 1` must be rejected, so a lowered contract maximum can't pass unnoticed.
- Page tests: the same two checks for every `*PageMax` against `pageSchema`.
- Hard-delete test: every `*HardDeleteDefault` must equal `hardDeleteSchema.parse(undefined)`.
- Id pattern test: collects generated `*RegExp` constants whose `.source` equals `CONTRACT_ID_PATTERN`. It expects more than 50, since the comment says dozens of fields carry the shared `Id` (87 in a fuller tier).

## Relationships
- `src/infrastructure/http/schemas.ts`: supplies `pageSchema`, `pageSizeSchema` and `hardDeleteSchema`, the hand-declared bounds under test.
- `src/infrastructure/http/ids.ts`: supplies `CONTRACT_ID_PATTERN`. Per the test's comments, `ids.ts` recognises request-schema id fields by that pattern. A pattern change in the contract must fail here rather than quietly stop id checks.

## Notes
- The generated `@api/schemas.zod` module is the source of truth the tests sweep. It is imported as `generated`.
- Failure messages list the offending constant names and values, as `name = value` for disagreements and name only for over-permissive cases.
- The id-pattern threshold (`> 50`) is a loose floor, not an exact count.
- The tests depend on orval's generated naming suffixes (`PageSizeMax`, `PageMax`, `HardDeleteDefault`, `RegExp`). The canary test exists to flag a rename.
