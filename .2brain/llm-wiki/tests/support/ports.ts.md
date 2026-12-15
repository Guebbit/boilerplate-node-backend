---
source: tests/support/ports.ts
source_sha256: 691f909c645c0cf6337096686b013b996ef303259b421198e9cc7fd96b2ba8a3
context_sha256: c7063749b457b400c0715a47c3461e70e0ee6fb330d619694343b29569950e96
generated_at: 2026-12-14T13:28:53.600646+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/ports.ts

## Purpose
Test helpers for observing observability ports (e.g. `emitAuditEvent`) without `jest.spyOn`. Because the ports are called through a CommonJS namespace import, whose exports are non-configurable getters, `spyOn` throws `TypeError: Cannot redefine property` under `@swc/jest` (`jest.config.mutation.js`) and in Stryker's sandbox. The file instead supports replacing the whole module with a `jest.fn()`-based mock and handing out that mock with its history cleared.

## Key elements
- **`observePort(port)`**: takes a function from a `jest.mock`-replaced module and returns it typed as `jest.MockedFunction<T>`. It calls `mockClear()` first, so recording starts from that line, as with a `spyOn` inside an `it()`. If the argument has no `mockClear` (a real function), it throws a `TypeError` that explains the test file must declare the module replacement itself.
- **`auditPortMock()`**: the factory for replacing `@infrastructure/observability/audit`. It returns the real module's exports with these changes:
  - `emitAuditEvent` is a plain `jest.fn()`.
  - `recordAudit` is rebuilt to call that mock with `actual.buildAuditEvent(context, fields)`. The real `recordAudit` closes over the real `emitAuditEvent`, so a spy would otherwise miss its calls.
  - `recordAudit` records nothing when `context` is falsy, like the real one.
  - The result sets `__esModule: true`.

## Relationships
- Depends on `src/infrastructure/observability/audit.ts`. The factory loads the real module and reuses its exports, including `buildAuditEvent` and the `recordAudit` signature.
- The access, account, locales and notes integration tests, and the account login-paths contract test, are the consumers of these helpers. Each test file declares its own replacement of the audit module using `auditPortMock()` (referenced through the `@tests/ports` alias), and then obtains the spy with `observePort`.

## Notes
- `jest.mock` is hoisted per module registry, so a helper cannot apply it. Each test file must declare the replacement itself, or `observePort` throws.
- `observePort` clears history on hand-out. This keeps `not.toHaveBeenCalledWith` assertions meaningful, because earlier emits from file load are not recorded.
- The module is referenced by the `@tests/ports` alias and lives at `tests/support/ports.ts`.
- The header mentions `emitAnalyticsEvent` as another port with the same problem, but only the audit mock factory is provided here.
