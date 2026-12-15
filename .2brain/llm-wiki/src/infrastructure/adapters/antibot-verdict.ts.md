---
source: src/infrastructure/adapters/antibot-verdict.ts
generated_at: 2026-12-14T10:30:00.534486+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot-verdict.ts

## Purpose
Defines the single verdict type that every anti-automation "rung" returns: either the caller may proceed or is refused. It is shared so that rung 2 (`checkEmailPolicy`) and rung 3 (`HumanChallengeProvider.verify`) use one vocabulary for the same yes/no question instead of drifting apart.

## Key elements
- `RungVerdict`: a type alias, `'ok' | 'refused'`. `'ok'` means the caller may proceed and `'refused'` means the caller is refused.

## Relationships
The file lists these neighbors as related in the dependency graph, but its own content contains no imports or references to them. The module doc names only two consumers, `checkEmailPolicy` and `HumanChallengeProvider.verify`. Neither is a graph neighbor listed for this file.
- `src/infrastructure/adapters/antibot.ts`, `src/infrastructure/adapters/antibot-providers/index.ts`, `src/infrastructure/adapters/antibot-providers/altcha.ts` and `src/infrastructure/adapters/antibot-providers/turnstile.ts` are graph neighbors. Their use of `RungVerdict` is not visible in this file.

## Notes
- The file has no runtime code. It exports only a type.
