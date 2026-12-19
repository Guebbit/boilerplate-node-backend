---
source: tests/cross-cutting/contract-bundles.test.ts
source_sha256: cc47f895fa031db0bfe3fc90ff44319d91d165743cd6c6b3ae875c0323f34661
context_sha256: 18bdeea008f965958338d7ce2f44edee8da37a903a0c98d49073408a95c779fb
generated_at: 2026-12-19T04:42:02.416365+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-bundles.test.ts

## Purpose
A Jest suite that checks the repo's contract bundles (OpenAPI, AsyncAPI, API client collections) are structurally sound and consistent with the modules and shared-file lists that feed them. The header splits bundles into two kinds. COMPILED bundles are built from authored fragments, are `.gitignore`d, and are rebuilt by `postinstall`. Whether they match a fresh build is left to `npm run check:contracts`, so this file doesn't repeat that. GENERATED bundles (the Bruno client collection) are produced whole from `openapi.yaml` and the demo dataset. For those, the tests exercise the generator itself.

## Key elements
- `counted(groups)`: sums the requests in a collection's folders, whether the tool nests them under `items` or `children`.
- `bundleByName(name)`: looks a bundle up in `CONTRACT_BUNDLES` and throws if it is missing.
- `Operation` (interface): the part of a path-item member the tests read, namely `requestBody` and `responses[*].content`.
- `asyncDocument(name)`: parses the committed AsyncAPI bundle into a typed shape (servers, channels, operations, components).
- `describe('every contract bundle')`: every non-generated bundle's output path, relative to `REPO_ROOT`, is in the `SHARED_FILES` backend list exactly when `bundle.shared !== false`.
- `describe('MODULE_SECTIONS')`: the set must equal the `enabledModules` names that have `src/modules/<name>/openapi.yaml` on disk.
- `describe('the OpenAPI bundle')`:
  - Each module document has `openapi` and `paths` (which may be empty). It must have schemas unless every operation is bodiless.
  - Every path in the committed bundle belongs to exactly one module or to the root. The root paths must be exactly `/`, `/.well-known/security.txt`, `/config`, `/livez` and `/readyz`.
- `describe.each([['asyncapi']])`: for the full AsyncAPI bundle only, each channel must declare at least one message, and each message must exist in `components.messages`. Each operation must resolve to an existing channel and to one of that channel's own messages. The visible portion of the file ends partway through this check.

## Relationships
- `scripts/contracts/bundle-registry.ts`: supplies `CONTRACT_BUNDLES`, `isGenerated`, `readCommittedBundle`, `assembleBundle` and the `ContractBundle` type. `bundle-kinds.ts` is a neighbor of this file, but the visible portion doesn't show it being used.
- `scripts/contracts/openapi-bundle.ts`: supplies `MODULE_SECTIONS` and `moduleSpec(section)`, which gives the path to a module's OpenAPI document.
- `scripts/contracts/client-collections-bundle.ts`: `allProbes` is imported, but the visible portion doesn't show where it is used.
- `scripts/pairing/spec-identity.ts`: `SHARED_FILES` is the list of backend files compared with the frontend copy. It is the "guarded" set.
- `src/modules.ts`: `enabledModules` is the independent check on `MODULE_SECTIONS`.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`.

## Notes
- The shared-file test reads the `generated` and `shared` flags from the registry instead of keeping a hardcoded name list. A hardcoded list would go stale silently when a bundle is added.
- Two kinds of bundle are exempt from the cross-repo guard:
  - Client collections are exempt because their fragments derive from the guarded `openapi.yaml`.
  - The full AsyncAPI bundle is exempt because the frontend holds a separate public AsyncAPI bundle instead. The full one must be absent from `SHARED_FILES`, since listing it would force the queue channels onto the frontend.
- The test deliberately does not import `enabledModules` through `openapi-bundle.ts`. Doing so would load module code that imports the generated `@api/` client, which the bundler itself produces and which must exist before codegen.
- Compiled bundles carry no comments because they are parsed. The header says this is a placement convention and is not tested.
- The AsyncAPI describe runs only the full `asyncapi` bundle. The file's comment says the public bundle has no SSE channel and so has no channels to check.
