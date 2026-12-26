---
source: src/infrastructure/adapters/antibot-verdict.ts
source_sha256: c984811e271c86bce512f3de6029e94349e3dbfe4c59942c58abebba4db64e29
context_sha256: 8a44446250586c59a89745e1e784aaa8883e74f9486e64ca658b32b51cd1c534
generated_at: 2026-12-24T23:29:51.399346+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot-verdict.ts

## Purpose
Defines the single verdict type that every anti-automation "rung" returns: either the caller may proceed or the request is refused. It is shared so that rung 2 (`checkEmailPolicy`) and rung 3 (`HumanChallengeProvider.verify`) use one vocabulary for the same yes/no question instead of drifting into two.

## Key elements
- `RungVerdict` — type alias, `'ok' | 'refused'`. `'ok'` lets the caller proceed. `'refused'` refuses the caller.

The file contains only this type. It has no runtime code.

## Relationships
The file's module doc names two consumers:
- `checkEmailPolicy` (rung 2) returns this verdict.
- `HumanChallengeProvider.verify` (rung 3) returns this verdict.

The graph neighbors are `src/infrastructure/adapters/antibot.ts`, `src/infrastructure/adapters/antibot-providers/index.ts`, `src/infrastructure/adapters/antibot-providers/altcha.ts` and `src/infrastructure/adapters/antibot-providers/turnstile.ts`. They are the likely places where those rungs and providers are defined or implemented. This file itself imports nothing, so the dependency runs from them to it.

## Notes
- The type is deliberately minimal, with two string literals and no payload such as a reason or score. Any extra detail has to travel outside this type.
- New rungs should reuse `RungVerdict` rather than introduce their own yes/no values.
