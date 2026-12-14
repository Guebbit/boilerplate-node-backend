---
source: src/infrastructure/adapters/antibot-verdict.ts
generated_at: 2026-12-14T07:39:32.127401+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot-verdict.ts

## Purpose
Defines the single verdict type that every anti-automation "rung" returns: either the caller may proceed or is refused. It is shared so that rung 2 (`checkEmailPolicy`) and rung 3 (`HumanChallengeProvider.verify`) use one vocabulary for the same yes/no question instead of drifting apart.

## Key elements
- `RungVerdict` — type alias `'ok' | 'refused'`. `'ok'` lets the caller proceed; `'refused'` refuses it.

## Relationships
The file's own doc comment names `checkEmailPolicy` (rung 2) and `HumanChallengeProvider.verify` (rung 3) as the intended consumers of this shape. The file imports nothing. Of its graph neighbors, `src/infrastructure/adapters/antibot.ts` and the provider modules `src/infrastructure/adapters/antibot-providers/altcha.ts`, `src/infrastructure/adapters/antibot-providers/turnstile.ts` and `src/infrastructure/adapters/antibot-providers/index.ts` sit in the same anti-bot area and are the likely users of this type. The file itself does not show which of them use it.

## Notes
- The file is type-only, so it has no runtime code.
- The verdict is a plain two-value string union, not a boolean or an object, so it carries no reason or detail.
