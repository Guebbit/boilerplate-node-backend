---
source: src/infrastructure/adapters/antibot-verdict.ts
source_sha256: c984811e271c86bce512f3de6029e94349e3dbfe4c59942c58abebba4db64e29
context_sha256: 8a44446250586c59a89745e1e784aaa8883e74f9486e64ca658b32b51cd1c534
generated_at: 2026-12-24T23:41:12.075101+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot-verdict.ts

## Purpose
Defines the single verdict type that every anti-automation "rung" returns: `ok` lets the caller proceed, `refused` refuses. It is shared so rung 2 (`checkEmailPolicy`) and rung 3 (`HumanChallengeProvider.verify`) use one vocabulary for the same yes/no question instead of drifting into two.

## Key elements
- `RungVerdict` — type alias: `'ok' | 'refused'`. It states whether a rung allows the caller to proceed. This is the file's only export.

## Relationships
The file has no imports. It is a types-only module that other files can reference. The listed neighbors are:
- `src/infrastructure/adapters/antibot.ts` — the anti-automation adapter. The module doc says rung 2 (`checkEmailPolicy`) answers with this verdict.
- `src/infrastructure/adapters/antibot-providers/index.ts`, `altcha.ts` and `turnstile.ts` — the human-challenge providers. The module doc says rung 3 (`HumanChallengeProvider.verify`) answers with this verdict. The file doesn't show which of these defines or implements that interface.

## Notes
- The verdict is binary. There is no "challenge" or "unknown" state in this type.
