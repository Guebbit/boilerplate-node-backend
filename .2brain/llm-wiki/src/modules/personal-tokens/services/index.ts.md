---
source: src/modules/personal-tokens/services/index.ts
source_sha256: cd36658b991fc4f9f7386e8b76d307ba097a9c1eef81b5eb7ebba84682141ba7
context_sha256: e42e56c74870b13bcf81535c26c15f7c7fe316ef457e2bb6d3e4ad76cdf4191f
generated_at: 2026-12-25T00:28:49.602729+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/services/index.ts

## Purpose
Barrel for the personal-tokens module's `services/` folder. It exposes one object, `personalTokensService`, which gathers the CRUD functions from `personal-tokens.ts` and the bearer-token resolver from `resolver.ts`. Controllers and sibling code call the module through this object, not through the bare functions.

## Key elements
- `personalTokensService` is the only export. It is a plain object with these members:
  - `listOwn`, `listAll`, `getOwn`: read operations from `personal-tokens.ts`.
  - `create`: creates a token.
  - `revokeOwn`, `revokeAny`, `revokeAllMadeBy`: revocation operations.
  - `findOwnPersonalTokens`: another lookup helper from `personal-tokens.ts`.
  - `resolvePersonalTokenCredential`: an alias for `fromBearerToken` from `resolver.ts`.

## Relationships
- `./personal-tokens`: supplies every member except `resolvePersonalTokenCredential`.
- `./resolver`: supplies `fromBearerToken`. The header comment describes it as the `CredentialResolver` installed into the kernel.
- The controllers `delete-personal-token.ts`, `get-personal-token.ts`, `get-personal-tokens.ts` and `post-personal-token.ts` are the intended callers of this object.
- `src/modules/personal-tokens/index.ts` is a graph neighbor of this file.

## Notes
- The file only re-exposes functions. It adds no logic, and the exported names are the module's public service surface.
- The resolver is exposed under the name `resolvePersonalTokenCredential`, not `fromBearerToken`.
