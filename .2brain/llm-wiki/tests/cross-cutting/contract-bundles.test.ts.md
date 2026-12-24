---
source: tests/cross-cutting/contract-bundles.test.ts
source_sha256: 2bb3642d8949294f3251db89ccd0e14057596758e88c0d9f2d31e206d766bdf8
context_sha256: 18bdeea008f965958338d7ce2f44edee8da37a903a0c98d49073408a95c779fb
generated_at: 2026-12-24T23:36:05.510577+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-bundles.test.ts

## Purpose
A Jest suite that checks the repo's contract bundles (OpenAPI, AsyncAPI and the API client collections) are structurally sound and consistent with the modules that feed them. The header splits bundles into two kinds. **Compiled** bundles are built from authored fragments and `.gitignore`d. They are rebuilt by `postinstall`, and "does the file equal a fresh build" is left to `npm run check:contracts`. **Generated** bundles (the client collections, Bruno only today) are built whole from `openapi.yaml` and the demo dataset, so the tests target the generator.

## Key elements
- `counted(groups)`: counts the requests in a collection's folders, whether the tool nests them under `items` or `children`.
- `bundleByName(name)`: looks up a bundle in `CONTRACT_BUNDLES` and throws if none matches.
- `Operation` interface: the slice of an OpenAPI path-item member the tests read (`requestBody`, `responses[*].content`).
- `asyncDocument(name)`: parses the committed AsyncAPI bundle into a typed shape (servers, channels, operations, components).
- `describe('every contract bundle')`: for every non-generated bundle, the output file's presence in the cross-repo guard (`SHARED_FILES` backend paths) must equal `bundle.shared !== false`. The exemptions are derived from bundle metadata rather than a hardcoded name list.
- `describe('MODULE_SECTIONS')`: the set must equal the enabled modules that have `src/modules/<name>/openapi.yaml` on disk.
- `describe('the OpenAPI bundle')`:
  - Each module document is standalone: it has `openapi` and `paths`, and non-empty `components.schemas` whenever an operation has a body or the module has no operations.
  - Every documented path in the committed bundle belongs to exactly one module or to the root. The root paths must be exactly `/`, `/.well-known/security.txt`, `/config`, `/livez` and `/readyz`.
- `describe.each([['asyncapi']])`: only the full AsyncAPI bundle is checked. Every channel must declare at least one message, and each message must exist in `components.messages`. Each operation must resolve to an existing channel. The visible part of the file ends mid-check, while verifying that an operation's messages belong to its channel.

## Relationships
- `scripts/contracts/bundle-registry.ts`: supplies `CONTRACT_BUNDLES`, `isGenerated`, `readCommittedBundle`, `assembleBundle` and the `ContractBundle` type.
- `scripts/contracts/openapi-bundle.ts`: supplies `MODULE_SECTIONS` and `moduleSpec(section)`, which gives the path of each module's OpenAPI document.
- `scripts/contracts/client-collections-bundle.ts`: supplies `allProbes`, used for the client-collection generator checks.
- `scripts/pairing/spec-identity.ts`: supplies `SHARED_FILES`, the list of files guarded against the frontend copy.
- `src/modules.ts`: supplies `enabledModules`, the independent source for the `MODULE_SECTIONS` check.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, used to resolve file paths.
- `scripts/contracts/bundle-kinds.ts`: a graph neighbor, but nothing in the visible content references it.

## Notes
- `openapi-bundle.ts` derives `MODULE_SECTIONS` from disk itself. This test is the independent second computation against `enabledModules`. The bundler can't check against `enabledModules` directly, because importing module code would pull in the generated `@api/` client that the bundler itself produces.
- The AsyncAPI bundle that the frontend receives is a separate, public variant. The full bundle is deliberately absent from the shared-file guard, since a guard entry would force the frontend to carry the queue channels.
- The AsyncAPI check covers only the full bundle, because the public bundle has no SSE channel to check in this tier.
- Compiled bundles carry no comments, since they are parsed. That is a placement convention and is not asserted.
