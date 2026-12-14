---
source: src/types/same-members.ts
source_sha256: 8d9559763e4a84c39f5746a0eca0d74cef97b50a3534e112d20573bec41cd822
context_sha256: dafcfb428ac5ebf95181e4feba7473c44c06f1af1b42ab5c89b9912643733189
generated_at: 2026-12-14T08:21:58.016767+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/same-members.ts

## Purpose
Provides a single, shared compile-time check that two union types name exactly the same members. It exists so that pairs that must not drift apart (for example, a list the app tier owns and the contract's enum of the same values) fail `tsc` when a member is added to only one side.

## Key elements
- `SameMembers<TA, TB>`: an exported type that resolves to `true` only when `TA` and `TB` are mutually assignable (`[TA] extends [TB]` and `[TB] extends [TA]`). Otherwise it resolves to `false`.

## Relationships
The source shows no imports or runtime code. The graph lists `src/types/index.ts` and `src/infrastructure/adapters/image-signatures.ts` as neighbors, but the file content does not show how they use this type. The intended usage is as an assertion at the point where two unions are paired: `const X: SameMembers<A, B> = true`.

## Notes
- The check is type-only and emits no runtime code. It works through an assignment: if the unions differ, the type becomes `false`, and assigning `true` to it is a compile error.
- Both operands are wrapped in tuples (`[TA]`, `[TB]`). This stops the conditional from distributing over union members, so the whole union is compared at once.
