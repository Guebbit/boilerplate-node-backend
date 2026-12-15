---
source: tests/unit/infrastructure/runtime/provider-registry.test.ts
source_sha256: 1781b118dceb151e2e085a7fe11d451b2056d3153b38124bf3adfc710a810f37
context_sha256: 3e3fa04d7a047119ca20304e1d44e39d0320ac8406aaf6f6065f27ed91979718
generated_at: 2026-12-14T13:57:42.119932+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/provider-registry.test.ts

## Purpose
Unit tests for `requireProvider`, focused on the error message produced when a selector value (for example `NODE_MAIL_TRANSPORT`) names an unknown provider. The tests build their own registries with `createProviderRegistry`. They don't use the process-wide mail registry, because jest registers `log` and `outbox` there. The "development name that is not registered" branch can therefore only be reached through a registry the test controls.

## Key elements
- `DEVELOPMENT`: a constant `['log', 'outbox']`. It is the list of development-only names passed to `requireProvider`.
- Test cases in `describe('requireProvider')`:
  - **Development double missing:** the registry has only `smtp`, and `log` is requested with `DEVELOPMENT`. It throws `Unknown NODE_MAIL_TRANSPORT: "log" — \`log\` is a development double; it is loaded only when NODE_ENV=development.`
  - **Other unknown name:** `bogus` with `DEVELOPMENT` throws `Unknown NODE_MAIL_TRANSPORT: "bogus". Allowed: smtp.`
  - **No development names passed:** `log` requested without the fourth argument throws `Unknown NODE_MAIL_TRANSPORT: "log". Allowed: smtp.`
  - **Development name registered:** with `{ smtp: 'real', log: 'double' }`, `requireProvider(...)` returns `'double'`.

## Relationships
Imports `createProviderRegistry` and `requireProvider` from `@infrastructure/runtime/provider-registry` (`src/infrastructure/runtime/provider-registry.ts`). That module is the only unit under test.

## Notes
- Registries are plain name-to-value maps. The tests use the strings `'real'` and `'double'` as stand-in providers.
- The tests assert on the exact error text, so changing the wording in the source breaks them.
