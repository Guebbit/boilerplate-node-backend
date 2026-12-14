---
source: tests/cross-cutting/contract-bundles.test.ts
source_sha256: 1407a18d474631f158013b52bc4db62796cf453e133c6696edd81efe9f55a228
context_sha256: 18bdeea008f965958338d7ce2f44edee8da37a903a0c98d49073408a95c779fb
generated_at: 2026-12-14T08:27:44.007017+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-bundles.test.ts

## Purpose
Jest suite that checks the contract bundles (OpenAPI, AsyncAPI, API client collections) are what they claim to be. Compiled bundles are `.gitignore`d and rebuilt by `postinstall`, so freshness is left to `npm run check` rather than tested here. This file asserts structural invariants of the authored sources and the committed bundles. For the generated client collections (Bruno only today), it asserts on the generator, which builds a collection in memory for each case.

## Key elements
- `counted(groups)`: counts the requests in a collection's folders, whether the tool nests them under `items` or `children`.
- `bundleByName(name)`: looks up a bundle in `CONTRACT_BUNDLES` and throws if none matches.
- `Operation` interface: the slice of a path-item member the tests read (`requestBody`, `responses[*].content`).
- `asyncDocument(name)`: parses the committed AsyncAPI bundle into a typed shape (servers, channels, operations, components).
- `describe('every contract bundle')`: every non-generated bundle's output, relative to `REPO_ROOT`, must be in the cross-repo `SHARED_FILES` backend list exactly when `bundle.shared !== false`. Exempt cases are:
  - Client collections, which are skipped as generated.
  - The full AsyncAPI bundle, which the frontend replaces with a public variant. It must stay out of the shared list.
- `describe('MODULE_SECTIONS')`: the set must equal the `enabledModules` that have a `src/modules/<name>/openapi.yaml`.
- `describe('the OpenAPI bundle')`:
  - Each module document must have `openapi` and `paths` (which may be `{}`). It must also have schemas, unless every operation is bodiless.
  - Every documented path in the committed bundle belongs to exactly one module or to the root. The root paths must be exactly `/`, `/.well-known/security.txt`, `/config`, `/livez` and `/readyz`.
- `describe.each([['asyncapi']])`: only the full AsyncAPI bundle is checked, because the tier has no SSE channel for the public bundle. Every channel must declare at least one message that exists in `components.messages`. Every operation must resolve to an existing channel and to one of that channel's own messages.

## Relationships
- `scripts/contracts/bundle-registry.ts`: provides `CONTRACT_BUNDLES`, `ContractBundle`, `isGenerated`, `readCommittedBundle` and `assembleBundle`.
- `scripts/contracts/openapi-bundle.ts`: provides `MODULE_SECTIONS` and `moduleSpec(section)`, the path to a module's OpenAPI file.
- `scripts/contracts/client-collections-bundle.ts`: provides `allProbes`.
- `scripts/pairing/spec-identity.ts`: provides `SHARED_FILES`, the list of files guarded against the frontend repo.
- `scripts/modules-on-disk.ts`: provides `REPO_ROOT`.
- `src/modules.ts`: provides `enabledModules`, the independent source for the `MODULE_SECTIONS` check.
- `scripts/contracts/bundle-kinds.ts` is a graph neighbor. The visible part of the file does not use it directly.

## Notes
- `MODULE_SECTIONS` is read from disk by `openapi-bundle.ts`. It is deliberately not checked against `enabledModules` there, because importing module code would need the generated `@api/` client that the bundler produces first. This test is the second, independent computation.
- Exemptions are derived from each bundle's `generated` and `shared` properties rather than a hardcoded name list, so a new bundle cannot silently go stale.
- Compiled bundles are parsed, which drops comments, so none carries one. The explanations live in the module files. This is a placement convention that is not asserted.
