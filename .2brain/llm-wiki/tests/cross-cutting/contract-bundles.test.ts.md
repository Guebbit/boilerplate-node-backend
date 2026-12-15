---
source: tests/cross-cutting/contract-bundles.test.ts
source_sha256: 9fd7d3d560d8625cf2ed0803a5c46f75210f3d6fb80bfb32ccb5560c2d56e0a8
context_sha256: 18bdeea008f965958338d7ce2f44edee8da37a903a0c98d49073408a95c779fb
generated_at: 2026-12-14T12:54:50.331905+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-bundles.test.ts

## Purpose
A Jest suite that checks the repo's contract documents (the OpenAPI bundle, the two AsyncAPI bundles and the API client collections) against the sources they come from. The header splits them into two kinds. **Compiled** bundles are built from authored fragments and rebuilt by `postinstall`. Whether the file matches a fresh build is left to `npm run check`, so this file doesn't repeat that check. **Generated** client collections (Bruno only today) are built whole from `openapi.yaml` and the demo dataset. For those, the suite tests the generator by building a collection in memory.

## Key elements
- `counted(groups)`: sums the requests in a collection's folders, whether the tool nests them under `items` or `children`.
- `bundleByName(name)`: looks a bundle up in `CONTRACT_BUNDLES` and throws if none matches.
- `Operation` interface: the part of an OpenAPI path-item member the tests read (`requestBody`, `responses[*].content`).
- `asyncDocument(name)`: parses the committed AsyncAPI bundle with `readCommittedBundle` and gives it a typed shape (servers, channels, operations, components).
- Test blocks:
  - **"every contract bundle"**: for each non-generated bundle, checks that its output path is in the cross-repo `SHARED_FILES` guard list exactly when `bundle.shared !== false`. This is derived from the registry, not from a hand-kept list of names. The test comments also say the full `asyncapi` bundle must stay out of the list, because the frontend holds a public AsyncAPI bundle instead.
  - **`MODULE_SECTIONS`**: expects it to equal the set of `enabledModules` that have `src/modules/<name>/openapi.yaml` on disk.
  - **"the OpenAPI bundle"**:
    - Every module document must have `openapi` and `paths` (an empty `paths: {}` is allowed). It needs at least one schema if it has no operations or any operation has a body.
    - Every documented path must belong to exactly one module or to the root. The root paths must be exactly `/`, the well-known security route, `/config`, `/livez` and `/readyz`.
  - **`describe.each(['asyncapi', 'asyncapi-public'])`**: parses each bundle and requires at least one channel. Each channel must declare messages that exist in `components.messages`. Each operation must point to an existing channel and to messages under that channel's `messages/` path. The visible part of the file ends partway through these checks.

## Relationships
- `scripts/contracts/bundle-registry.ts`: supplies `CONTRACT_BUNDLES`, `assembleBundle`, `isGenerated`, `readCommittedBundle` and the `ContractBundle` type. Most tests iterate these.
- `scripts/contracts/openapi-bundle.ts`: supplies `MODULE_SECTIONS` and `moduleSpec(section)`, the path to each module's OpenAPI file.
- `scripts/contracts/client-collections-bundle.ts`: supplies `allProbes`. It is imported in the visible part, but the code shown does not use it.
- `scripts/pairing/spec-identity.ts`: supplies `SHARED_FILES`, the list of files guarded against the frontend copy.
- `src/modules.ts`: supplies `enabledModules`, the independent source for the `MODULE_SECTIONS` check.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, used to build paths.
- `scripts/contracts/bundle-kinds.ts`: not imported in the visible portion.

## Notes
- The tests read the committed bundles and the module source documents. They don't rebuild them and compare bytes.
- `openapi-bundle.ts` derives `MODULE_SECTIONS` from disk itself. The test compares it with `enabledModules` as a second, independent computation. `openapi-bundle.ts` can't do that comparison itself, because importing module code would need the generated `@api/` client that the bundler produces first.
- The `MODULE_SECTIONS` and shared-file tests read their lists from the registry and `SHARED_FILES`, not from hard-coded names, so a newly added bundle is checked automatically.
- Compiled bundles carry no comments because they are parsed. The file calls this a placement convention that isn't tested.
