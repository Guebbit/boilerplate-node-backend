---
source: scripts/contracts/installed-schemes.ts
source_sha256: 66a7bd4faad57641a6b80122d6c7a57bd19ecda62bc6051a94b06f5f679af428
context_sha256: 0fdeab703920e3ac00607ffc4b355a3dba21baa9ae402b2ce92fad4863f3d4f3
generated_at: 2026-12-29T05:05:01.635902+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/installed-schemes.ts

## Purpose
A contract-build step that removes sign-in alternatives naming security schemes no installed module declares, so the published OpenAPI contract offers only the sign-ins the deployment accepts. A module declares the scheme of the credential it accepts, so an absent module leaves its alternatives behind. It cannot distinguish a misspelt scheme name from an absent module; both are dropped.

## Key elements
- `withInstalledSchemesOnly` (a `Step`): reads the declared schemes from `components.securitySchemes` and walks every operation via `operationsOf`. For each operation with `security`, it keeps only the alternatives whose scheme names are all declared.
  - The anonymous alternative `{}` names no scheme, so it is always kept.
  - It sets `operation.security` to the kept list, mutating the document in place.
  - It throws an `Error` if the operation listed scheme names but every remaining alternative is empty. The message is prefixed `[openapi]` and gives the method, route and the undeclared scheme names. Without the throw, the operation would publish as open.

## Relationships
- `scripts/contracts/openapi-document.ts`: supplies `operationsOf` and the `Step` type that this step conforms to.
- `scripts/contracts/openapi-bundle.ts`: a neighbor in the dependency graph. Nothing in this file shows how the bundle uses the step.
- `tests/unit/scripts/contracts/installed-schemes.test.ts`: the unit test for this step.
- Further background is in `docs/build/contract-fragmentation.md#what-a-fragment-contains`.

## Notes
- An alternative is kept only if every scheme it names is declared, so a combined alternative that mixes one declared and one undeclared scheme is dropped.
- An operation with no `security` field is skipped. An operation whose `security` is already empty, or contains only `{}`, does not throw.
- The throw happens mid-walk. Earlier operations will already have been modified.
