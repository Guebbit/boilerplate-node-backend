---
source: src/modules/personal-tokens/services/index.ts
source_sha256: eb7395eea134a13bc1a4f5d33b9a7c9575e36a32cba926017d7e21c95d00f52c
context_sha256: 0d69d52c964f12e0a4dfca1d14d59cafd47ee3dc3b54494bfc6d155439868f36
generated_at: 2026-12-29T06:33:29.543602+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/services/index.ts

## Purpose
Barrel file for the personal-tokens module's `services/` folder. It combines the CRUD functions from `personal-tokens.ts` and the bearer-token credential resolver from `resolver.ts` into one `personalTokensService` object. Controllers and sibling code are meant to call through this object instead of the bare functions.

## Key elements
- `personalTokensService`: the only export. It is a plain object that maps these names to functions:
  - `listOwn`, `listAll`, `getOwn`: read operations (from `personal-tokens.ts`).
  - `creationOptions`, `create`: token creation (from `personal-tokens.ts`).
  - `revokeOwn`, `revokeAny`, `revokeAllMadeBy`: revocation variants (from `personal-tokens.ts`).
  - `findOwnPersonalTokens`: lookup of the caller's own tokens (from `personal-tokens.ts`).
  - `resolvePersonalTokenCredential`: an alias for `fromBearerToken` from `resolver.ts`.

## Relationships
- `./personal-tokens`: supplies every CRUD-style entry, which the barrel imports as a namespace.
- `./resolver`: supplies `fromBearerToken`, which is exposed as `resolvePersonalTokenCredential`. The file's doc comment says `module.ts` installs this resolver into the kernel as the `CredentialResolver`.
- The controllers in `controllers/` (`delete-personal-token`, `get-personal-token-options`, `get-personal-token`, `get-personal-tokens`, `post-personal-token`) and the module's `index.ts` are the consumers. They use this object as the module's service entry point.

## Notes
- The file only re-wires functions and contains no logic of its own.
- Adding a new service function to the module means adding it to this object. Otherwise it is unreachable through the intended entry point.
