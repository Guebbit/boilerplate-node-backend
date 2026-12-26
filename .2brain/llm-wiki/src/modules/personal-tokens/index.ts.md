---
source: src/modules/personal-tokens/index.ts
source_sha256: 4194714b720e035a552e5e8a822e151ad801b4d7e396b1ae4605d1ebab21ccfb
context_sha256: 44b7088b426a7db4f65991071b8783dd827726c1ffd3ebfd8932e81b757669e1
generated_at: 2026-12-25T00:27:32.714051+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/index.ts

## Purpose
Public barrel for the personal-tokens module. It defines which parts of the module other code can import. Everything else stays internal. The header says `credentials.ts` is internal because making and verifying a token is the module's own concern.

## Key elements
- `export * from './services'`: re-exports the module's services.
- `export * from './emails'`: re-exports the email-related exports.
- `export type * from './model'`: re-exports the model's types only. No runtime values from `model` are exposed.

## Relationships
- `services/index.ts`: its exports are re-exported in full through `./services`.
- `emails.ts`: its exports are re-exported in full.
- `model.ts`: only its types are re-exported, through a type-only export.

## Notes
- To make something public, export it from one of the re-exported files. Don't import module internals from outside through a deep path.
- The header says `module.ts` wires the `CredentialResolver` from its `onRegistered` hook.
- The header links to `docs/modules/personal-tokens.md#its-neighbourhood` and `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel`.
