---
source: src/types/same-members.ts
source_sha256: 8d9559763e4a84c39f5746a0eca0d74cef97b50a3534e112d20573bec41cd822
context_sha256: 4a7067d675cc5d7ab7122c9766baadc7e5f18d571fd9329db3cbfb9f3027ba1a
generated_at: 2026-12-14T12:47:17.672526+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/same-members.ts

## Purpose
Provides a single, shared compile-time check that two union types name exactly the same members. It exists so that pairs that must not drift apart, such as a list owned by the app tier and the contract's enum of the same values, can assert this at the type level. Adding a member to only one side then fails `tsc`.

## Key elements
- `SameMembers<TA, TB>`: a type-only export. It resolves to `true` when `[TA] extends [TB]` and `[TB] extends [TA]`, and to `false` otherwise. The tuple wrapping stops the conditional type from distributing over union members.

## Relationships
The file has no imports and no runtime code. The neighbors listed below are in the same dependency graph. The file's own doc comment describes the usage pattern, but the file itself doesn't show which neighbors apply it:
- `src/types/index.ts`
- `src/infrastructure/adapters/image-signatures.ts`
- `src/modules/account/domain/revocation.ts`
- `src/modules/audit-logs/model.ts`
- `src/modules/locales/model.ts`

## Notes
- Usage pattern: `const X: SameMembers<A, B> = true`. If the unions differ, the type resolves to `false`, so assigning `true` is a compile error.
- The check runs only at compile time. It produces no runtime validation.
