---
source: tests/cross-cutting/contract-bundles.test.ts
generated_at: 2026-12-19T06:29:02.113263+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-bundles.test.ts

## Purpose
Jest cross-cutting suite that checks the repo's contract documents (OpenAPI, AsyncAPI, API client collections) are structurally sound and consistent with the modules, registry and cross-repo sharing list. It separates two kinds of bundle. COMPILED bundles are built from authored fragments and are `.gitignore`d. Rebuilding them and comparing to a fresh build is left to `npm run check:contracts`, so this file doesn't repeat that check. GENERATED bundles (Bruno client collections) are checked by running the generator in memory, since a generator that stops covering the contract is the real failure.

## Key elements
- `counted(groups)`: counts requests across a collection's folders, whether the tool nests them under `items` or `children`.
- `bundleByName(name)`: looks a bundle up in `CONTRACT_BUNDLES` and throws if it is missing.
- `Operation` interface: the slice of an OpenAPI path-item member the tests read (`requestBody`, `responses[*].content`).
- `asyncDocument(name)`: parses the committed AsyncAPI bundle into a typed shape (servers, channels, operations, components).
- `describe('every contract bundle')`: each non-generated bundle's output path is in the cross-repo `SHARED_FILES` backend list exactly when `bundle.shared !== false`.
- `describe('MODULE_SECTIONS')`: the set equals the enabled modules that have `src/modules/<name>/openapi.yaml` on disk.
- `describe('the OpenAPI bundle')`:
  - Every module document has `openapi` and `paths`. It also has `components.schemas` whenever it has no operations or any operation declares a body.
  - Every documented path in the committed bundle belongs to exactly one module or to the root. The root paths must be exactly `/`, `/config`, `/livez`, `/readyz` and one further root path under `/.well-known/`.
- `describe.each(['asyncapi', 'asyncapi-public'])`: each channel declares at least one message, and every message resolves in `components.messages`. Every operation points at an existing channel and at that channel's own messages (the `$ref` must start with `#/channels/<channel>/messages/`).

The file continues past this point. The remaining cases, including the generated-types and client-collection checks, are not covered here.

## Relationships
- `scripts/contracts/bundle-registry.ts`: supplies `CONTRACT_BUNDLES`, `isGenerated`, `readCommittedBundle`, `assembleBundle` and the `ContractBundle` type. This is the main driver of the tests.
- `scripts/contracts/openapi-bundle.ts`: supplies `MODULE_SECTIONS` and `moduleSpec(section)`, which gives each module document's path.
- `scripts/contracts/client-collections-bundle.ts`: supplies `allProbes`, used for the generated client collections.
- `scripts/pairing/spec-identity.ts`: supplies `SHARED_FILES`, the cross-repo guard list that the shared-bundle test compares against.
- `src/modules.ts`: supplies `enabledModules`, the independent source for the `MODULE_SECTIONS` check.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, used to build and relativize paths.
- `scripts/contracts/bundle-kinds.ts`: a graph neighbor, but nothing in the visible part of the file uses it directly.

## Notes
- The shared-bundle test reads `generated` and `shared` from the registry instead of listing names, so a new bundle can't silently escape the check.
- The full `asyncapi` bundle must stay out of `SHARED_FILES`. The frontend holds a separate public AsyncAPI document instead, and listing the full one would force the queue channels back onto the frontend.
- `MODULE_SECTIONS` is checked against `enabledModules` here rather than in `openapi-bundle.ts`. Importing module code there would pull in the generated `@api/` client that the bundler itself produces.
- Compiled bundles are parsed, so none keeps comments. The header says that is a placement convention and is not asserted.
