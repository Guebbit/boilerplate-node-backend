---
source: src/kernel/module-config.ts
source_sha256: 7e4ce0b66e14409b8b48616d97ee50fbb23e86378c0eb123eb7c35fa8dd6ba04
context_sha256: 4dc4160dfa92e56f2d1bae61c6e7c18028f83818190f53be1ff42fe09fce7523
generated_at: 2026-12-14T08:08:49.675709+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/module-config.ts

## Purpose
The boot-time configuration gate: collects every config slice the application requires and validates them in a single pass, so a misconfigured deployment reports all of its problems at once rather than one per restart. Modules declare their own slices on the manifest; slices that belong to no module (and aren't the kernel's concern, since the kernel must not name an adapter) are passed in by the caller.

## Key elements
- `configSlicesOf(appModule)` — returns one module's slices, in declaration order: its `config` entries, plus (when `rateLimits` is non-empty) a generated rate-limit budget slice named `<module name>-rate-limits`, built via `rateLimitBudgetConfig(...).slice`.
- `moduleConfigSlices(appModules)` — flat-maps `configSlicesOf` over the module list, in module order.
- `assertModuleConfig(appModules, appSlices)` — calls `assertConfig` on `[...appSlices, ...moduleConfigSlices(appModules)]`. Throws a single `ConfigError` listing every problem (wrong shape, missing secret, failed cross-field check).

## Relationships
- `src/kernel/registry.ts` — supplies the `AppModule` type (uses its `name`, `config` and `rateLimits` fields).
- `src/infrastructure/config/define.ts` — supplies `assertConfig` and the `ConfigSlice` type.
- `src/infrastructure/http/config.ts` — supplies `rateLimitBudgetConfig`, used to turn a module's rate-limit declarations into a slice.
- `src/app/config.ts` — the caller that supplies `appSlices` (per the module doc).
- `tests/unit/kernel/module-config.test.ts` — unit tests for this file. `tests/unit/app/config.test.ts`, `src/modules/site/tests/unit/operator-identity.test.ts` and `tests/unit/scripts/setup/first-run.test.ts` are also graph neighbors.

## Notes
- Under `NODE_ENV=test`, presence and cross-field rules are skipped; shape rules still apply.
- The demo profile has no exemption: it must set every variable a slice requires (see `REQUIRED_DEFAULTS` in `scenarios/run-server.ts`).
- Because rate-limit slices are generated from data the module already declares, removing a module also removes its config gate.
- Further background: `docs/operate/configuration.md#two-kinds-of-rule`.
