---
source: tests/cross-cutting/contract-bundles.test.ts
generated_at: 2026-12-25T00:44:00.067731+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/contract-bundles.test.ts

## Purpose
Jest suite that checks the repository's contract bundles (OpenAPI, the two AsyncAPI bundles, and generated API client collections). The header splits them into two kinds. COMPILED bundles are built from authored fragments and are `.gitignore`d. Their equality with a fresh build is left to `npm run check:contracts`, so this file doesn't repeat it. GENERATED bundles (client collections, Bruno only today) are checked by running the generator in memory, because a generator that stops covering the contract is the real failure.

## Key elements
- `counted(groups)`: totals the requests in a collection's folders, whether the tool nests them under `items` or `children`.
- `bundleByName(name)`: looks a bundle up in `CONTRACT_BUNDLES` and throws if none matches.
- `Operation` interface: the slice of an OpenAPI path-item member the tests read (`requestBody`, `responses[*].content`).
- `asyncDocument(name)`: parses the committed AsyncAPI bundle via `readCommittedBundle` and returns it with channel, operation and component types.
- `describe('every contract bundle')`: for each non-generated bundle, checks that its output path is in the `SHARED_FILES` backend list exactly when `bundle.shared !== false`. Which bundles are exempt is derived from `generated`/`shared`, not from a hard-coded name list.
- `describe('MODULE_SECTIONS')`: checks that `MODULE_SECTIONS` equals the enabled modules that have `src/modules/<name>/openapi.yaml` on disk.
- `describe('the OpenAPI bundle')`:
  - Every module document has `openapi` and `paths` keys. It must have schemas if it has no operations or any operation has a request body or a response with content.
  - Every path in the committed `openapi` bundle belongs to exactly one module, or to the root. The root paths must be exactly `/`, the `security.txt` route under `/.well-known/`, `/config`, `/livez` and `/readyz`.
- `describe.each(['asyncapi', 'asyncapi-public'])`: for each committed bundle:
  - It must have at least one channel.
  - Every channel must declare messages, and each message must exist in `components.messages`.
  - Every operation must point to an existing channel, and each of its messages must be bound under that channel's `messages`.
- The file also imports `allProbes` and `generatedTypes` (`src/types/asyncapi.generated`). The visible part of the file doesn't show their use, which would be in the part beyond the excerpt.

## Relationships
- `scripts/contracts/bundle-registry.ts`: supplies `CONTRACT_BUNDLES`, `isGenerated`, `readCommittedBundle`, `assembleBundle` and the `ContractBundle` type.
- `scripts/contracts/openapi-bundle.ts`: supplies `MODULE_SECTIONS` and `moduleSpec`, the path to a module's OpenAPI document.
- `scripts/contracts/client-collections-bundle.ts`: supplies `allProbes`.
- `scripts/contracts/bundle-kinds.ts`: a graph neighbor. The visible code doesn't import it directly.
- `scripts/pairing/spec-identity.ts`: supplies `SHARED_FILES`, the list of files guarded against the frontend copy.
- `src/modules.ts`: supplies `enabledModules`, used as an independent cross-check of `MODULE_SECTIONS`.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`.

## Notes
- Comments are stripped when a bundle is parsed, so no compiled bundle carries any. The header says this is a placement convention and isn't tested.
- The full `asyncapi` bundle is deliberately absent from the shared list. The frontend holds the public AsyncAPI bundle instead, and listing the full one would require the frontend to carry the queue channels.
- The `MODULE_SECTIONS` cross-check lives here because `openapi-bundle.ts` can't import `enabledModules` itself. That would pull in module code that imports the generated `@api/` client, which the bundler produces before codegen.
- Many assertions wrap values in objects, for example `{ channel, message, known }`, so a failure names the offending channel or operation.
