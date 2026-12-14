---
source: src/modules/site/services/index.ts
source_sha256: 5d8777735f39737fbf0697486cdc5b13d464d92124071744bcbfca247ff349d7
context_sha256: 025a1567e74a1a86e1a89585fbed540d2328bdf01c1d84c1c6383f8c9685689d
generated_at: 2026-12-14T08:20:24.636833+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/services/index.ts

## Purpose
Barrel file for the `site` module's services. It exposes the reads other modules make of the operator's identity, and the check that requires it. The implementation lives in `./operator-identity`. The file's doc comment points to `docs/modules/site.md#operator-identity`.

## Key elements
- `operatorIdentity`: re-exported from `./operator-identity`.
- `operatorIdentityIfSet`: re-exported from `./operator-identity`.
- `requireOperator`: re-exported from `./operator-identity`, described as the check that requires the operator's identity.

This file defines no logic of its own.

## Relationships
- `src/modules/site/services/operator-identity.ts`: the sole source of the three re-exported symbols.
- `src/modules/site/index.ts`: a graph neighbor of this file, so likely the module's public entry point that consumes these services. The file content doesn't show how.
- `src/modules/site/tests/unit/operator-identity.test.ts`: a unit test for the operator-identity functionality, listed as a neighbor.

## Notes
- Add any new operator-identity export to this barrel as well, or consumers importing from `services` won't see it.
- Semantics, such as what `IfSet` returns when no identity is set, are defined in `operator-identity.ts`, not here.
