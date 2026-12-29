---
source: scripts/contracts/installed-schemes.ts
source_sha256: 66a7bd4faad57641a6b80122d6c7a57bd19ecda62bc6051a94b06f5f679af428
context_sha256: 0fdeab703920e3ac00607ffc4b355a3dba21baa9ae402b2ce92fad4863f3d4f3
generated_at: 2026-12-29T05:51:38.089068+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/installed-schemes.ts

## Purpose
A contract-build step that removes every `security` alternative naming a scheme that no installed module declares. This way the generated OpenAPI contract offers only the sign-ins the deployment accepts. A module declares the scheme of the credential it accepts, so a module that is absent leaves its alternatives behind. The step cannot tell a misspelt scheme name from an absent module, so it drops both.

## Key elements
- `withInstalledSchemesOnly` is a `Step` (type imported from `openapi-document`) that edits the document in place. It does the following:
  - It builds the set of declared schemes from the keys of `components.securitySchemes`.
  - It iterates operations via `operationsOf`. It skips any operation with no `security`.
  - It keeps only the alternatives whose scheme names are all declared, and assigns them back to `operation.security`.
  - The anonymous alternative `{}` names no scheme, so it always survives.
  - It throws an `Error` if the operation listed at least one scheme name and every remaining alternative is empty (anonymous). Without the throw, the operation would publish as open. The message gives the method, route, and the missing scheme names, and it is prefixed with `[openapi]`.

## Relationships
- `openapi-document.ts` supplies the `Step` type and the `operationsOf` iterator that this step depends on.
- `openapi-bundle.ts` is a graph neighbor of this file. Its role is not visible from this file's contents.
- `tests/unit/scripts/contracts/installed-schemes.test.ts` is the unit test for this step.
- The module header points to `docs/build/contract-fragmentation.md#what-a-fragment-contains` for background.

## Notes
- The step is destructive and fails loudly on purpose. It throws rather than silently turning a fully-protected operation into an unauthenticated one.
- An operation whose `security` is an empty array, or one that already includes `{}`, does not throw, because `names` is empty or an anonymous alternative was already listed and kept.
- A multi-scheme alternative (several names in one object) is kept only if all of its schemes are declared.
