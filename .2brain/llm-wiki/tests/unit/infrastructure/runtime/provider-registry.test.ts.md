---
source: tests/unit/infrastructure/runtime/provider-registry.test.ts
source_sha256: 1781b118dceb151e2e085a7fe11d451b2056d3153b38124bf3adfc710a810f37
context_sha256: 3e3fa04d7a047119ca20304e1d44e39d0320ac8406aaf6f6065f27ed91979718
generated_at: 2026-12-14T09:13:44.418732+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/provider-registry.test.ts

## Purpose
Unit tests for `requireProvider`, focusing on the error message produced when a selector value (e.g. `NODE_MAIL_TRANSPORT`) is not in a registry. Each test builds its own registry with `createProviderRegistry` rather than using the process-wide mail registry, because jest registers `log` and `outbox` there, which would make the "development name that is not registered" branch unreachable.

## Key elements
- `DEVELOPMENT` — constant `['log', 'outbox'] as const`, passed as the development-only names list.
- Test: development double missing from the registry → throws `Unknown NODE_MAIL_TRANSPORT: "log" — \`log\` is a development double; it is loaded only when NODE_ENV=development.`
- Test: unknown name that is not a development name (`bogus`) → throws `Unknown NODE_MAIL_TRANSPORT: "bogus". Allowed: smtp.`
- Test: no development names passed (the argument is omitted) → `log` gets the plain `Allowed: smtp.` message.
- Test: a development name that is registered (`{ smtp: 'real', log: 'double' }`) → `requireProvider` returns `'double'`.

## Relationships
- Imports `createProviderRegistry` and `requireProvider` from `@infrastructure/runtime/provider-registry` (`src/infrastructure/runtime/provider-registry.ts`), the only module under test.
- Calls are `createProviderRegistry({ smtp: 'real' })` for the registry and `requireProvider(registry, selectorName, value, developmentNames?)` for lookups.

## Notes
- Assertions match exact error strings, including the em dash, so wording changes in the source break these tests.
- The registries hold plain string values (`'real'`, `'double'`), not actual providers.
