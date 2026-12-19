---
source: src/infrastructure/adapters/antibot-verdict.ts
generated_at: 2026-12-19T04:38:02.472460+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot-verdict.ts

## Purpose
Defines the single verdict type that every anti-automation "rung" returns: either the caller may proceed or is refused. It is shared so that rung 2 (`checkEmailPolicy`) and rung 3 (`HumanChallengeProvider.verify`) use one vocabulary for the same yes/no question instead of drifting apart.

## Key elements
- `RungVerdict` — type alias, `'ok' | 'refused'`. `'ok'` lets the caller proceed. `'refused'` refuses the caller.

## Relationships
The file's own content imports nothing and declares no dependencies. Its graph neighbors are `src/infrastructure/adapters/antibot.ts`, `src/infrastructure/adapters/antibot-providers/altcha.ts`, `src/infrastructure/adapters/antibot-providers/turnstile.ts` and `src/infrastructure/adapters/antibot-providers/index.ts`. The module doc says the type is meant for rung 2 (`checkEmailPolicy`) and rung 3 (`HumanChallengeProvider.verify`). The file doesn't show which neighbor implements which, so I can't say more about those links.

## Notes
- It is a type-only module with no runtime code.
- The verdict has only two values and carries no reason, score or metadata.
