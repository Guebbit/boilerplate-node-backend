---
source: src/modules/access/domain/index.ts
source_sha256: e3c8596de7ec85005f9c657c96d3d4f0ad1af48d78fbfa44761f0a7aa561aec6
context_sha256: af659e445d49e136ab9b998cd56abc75f9c42b689c119340bced135a519f371d
generated_at: 2026-12-14T11:06:01.687594+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/domain/index.ts

## Purpose
Barrel file for the Access module's domain layer. It re-exports the pure protection rules so other modules can import them from one place. Its header states that the layer contains only pure rules, enforced by lint to be free of Express, Mongoose and every tier. It also says `users` and the money modules use these rules without a lookup.

## Key elements
- `mayChangeAccount`: the only export, re-exported from `./protection`. This file does not define it, so its signature and behavior are not visible here.

## Relationships
- `src/modules/access/domain/protection.ts`: the source of the `mayChangeAccount` re-export.
- `src/modules/access/index.ts`, `src/modules/access/services/protection.ts` and `src/modules/access/tests/unit/protection.test.ts` are neighbors in the dependency graph. The file content does not show how they use this barrel, so don't assume they import it.

## Notes
- The domain layer must stay free of Express, Mongoose and any tier code. Anything added here must respect that lint rule.
- The module header points to `docs/understand/domain-layer.md#the-rule-enforced-by-lint` for the rule.
