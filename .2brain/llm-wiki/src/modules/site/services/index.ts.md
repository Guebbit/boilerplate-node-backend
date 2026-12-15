---
source: src/modules/site/services/index.ts
source_sha256: 5d8777735f39737fbf0697486cdc5b13d464d92124071744bcbfca247ff349d7
context_sha256: 025a1567e74a1a86e1a89585fbed540d2328bdf01c1d84c1c6383f8c9685689d
generated_at: 2026-12-14T12:13:40.502616+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/services/index.ts

## Purpose
Barrel file for the `site` module's services. Its doc comment describes them as the reads other modules make of the operator's identity, plus the check that requires it. It re-exports these from `./operator-identity` and contains no logic of its own.

## Key elements
- `operatorIdentity`: re-exported from `./operator-identity`.
- `operatorIdentityIfSet`: re-exported from `./operator-identity`.
- `requireOperator`: re-exported from `./operator-identity`.

The file doesn't show signatures or behavior for these. Judging by their names and the module doc comment, the first two read the operator's identity and `requireOperator` is the check that requires it. See `operator-identity.ts` for details.

## Relationships
- `src/modules/site/services/operator-identity.ts`: the only source of the re-exports. This is where the implementations live.
- `src/modules/site/index.ts`: a graph neighbor and likely the module's public entry point. This file doesn't show how it uses the barrel.
- `src/modules/site/tests/unit/operator-identity.test.ts`: the unit test for the operator-identity code.

## Notes
- The doc comment points to `docs/modules/site.md#operator-identity` for the module's documentation.
- Add new service exports here so they are part of the `site` services surface.
