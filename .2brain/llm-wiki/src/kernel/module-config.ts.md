---
source: src/kernel/module-config.ts
source_sha256: 7e4ce0b66e14409b8b48616d97ee50fbb23e86378c0eb123eb7c35fa8dd6ba04
context_sha256: 9f92a42ccf98e35c9dac1c6712598798e0082aeec6d829730896c272f52eb8cf
generated_at: 2026-12-14T11:04:10.698420+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/module-config.ts

## Purpose
The boot-time configuration gate. It checks everything the application refuses to start without in a single pass, so a misconfigured deployment reports every mistake at once instead of one per restart. Modules declare their own config slices on their manifest. Config that belongs to no module, and that the kernel must not name because it must never name an adapter, is passed in by the caller as `appSlices`.

## Key elements
- `configSlicesOf(appModule)` returns one module's slices in declaration order. These are its declared `config` slices, plus one generated rate-limit budget slice named `<module name>-rate-limits` when the module declares `rateLimits`.
- `moduleConfigSlices(appModules)` returns `configSlicesOf` for each module, flattened in module order.
- `assertModuleConfig(appModules, appSlices)` is the entry point. It passes `appSlices` followed by all module slices to `assertConfig`, which throws a single `ConfigError` listing every problem.

## Relationships
- `src/kernel/registry.ts` supplies the `AppModule` type. This file reads its `config`, `rateLimits` and `name` fields.
- `src/infrastructure/config/define.ts` supplies `assertConfig` and the `ConfigSlice` type. This file delegates all validation to `assertConfig`.
- `src/infrastructure/http/config.ts` supplies `rateLimitBudgetConfig`, which builds the rate-limit slice for a module. Only its `.slice` is used.
- `src/app/config.ts` is the caller named in the file's docs. It supplies `appSlices`.
- Tests: `tests/unit/kernel/module-config.test.ts` covers this file directly. The other listed tests are related through the dependency graph: `tests/unit/app/config.test.ts`, `tests/unit/scripts/setup/first-run.test.ts`, `src/modules/site/tests/unit/operator-identity.test.ts` and `src/modules/webhooks/tests/unit/module.test.ts`.

## Notes
- Rate-limit slices are generated from data the module already declares. Removing a module therefore removes its gate too.
- Under `NODE_ENV=test`, presence and cross-field rules are skipped, but shape rules still apply.
- The demo profile gets no exemption. It must set every variable a slice requires, via `REQUIRED_DEFAULTS` in `scenarios/run-server.ts`.
- Slice order is `appSlices` first, then module slices in module order.
- Further background is in `docs/operate/configuration.md#two-kinds-of-rule`.
