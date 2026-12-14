---
source: tests/support/ports.ts
source_sha256: 691f909c645c0cf6337096686b013b996ef303259b421198e9cc7fd96b2ba8a3
context_sha256: 39e7417e6f4e632a04c235eedf9045ea0112949b6ef9be74b4ade76fc2777c26
generated_at: 2026-12-14T08:49:22.298854+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/ports.ts

## Purpose
Test helpers for observing the observability ports (audit/analytics emitters) from Jest tests. `jest.spyOn` on a namespace import fails under swc and in Stryker's sandbox, because CommonJS namespace exports are non-configurable getters and throw `TypeError: Cannot redefine property`. So tests replace the whole module with a `jest.fn()`-based mock, and this file supplies the helpers that complete that pattern.

## Key elements
- **`observePort(port)`**: takes a function from a `jest.mock`-replaced module, calls `mockClear()` on it, and returns it typed as `jest.MockedFunction<T>`. Clearing on hand-out gives the same "records from this line onwards" behavior as `spyOn` inside an `it()`. This keeps `not.toHaveBeenCalledWith` assertions meaningful. It throws a `TypeError` if the argument has no `mockClear`, meaning it is a real function and the module was never mocked. (The JSDoc says `@throws {Error}`, but the code throws `TypeError`.)
- **`auditPortMock()`**: factory for the module replacement of `@infrastructure/observability/audit`. It returns `{ __esModule: true, ...actual, emitAuditEvent, recordAudit }`:
  - `emitAuditEvent` is a plain `jest.fn()`.
  - `recordAudit` is rebuilt to call `actual.buildAuditEvent(context, fields)` and pass the result to the mocked `emitAuditEvent`. It returns without recording when `context` is falsy, like the real one.

## Relationships
- **`src/infrastructure/observability/audit.ts`**: the module being replaced. `auditPortMock` loads the real module, spreads its real exports, and reuses its `buildAuditEvent` and the `recordAudit` parameter types.
- **`src/modules/notes/tests/integration/service.test.ts`** and **`capabilities.test.ts`**: consumers. They declare the module replacement for the audit module themselves and use `observePort` to get a cleared spy.

## Notes
- `jest.mock` is hoisted per module registry, so the helper cannot declare the replacement. Each test file must call `jest.mock('@infrastructure/observability/audit', () => jest.requireActual<typeof import('@tests/ports')>('@tests/ports').auditPortMock())`.
- The documented import path is `@tests/ports`, while the file lives at `tests/support/ports.ts`. This implies a path alias, but the alias config is not visible here.
- `recordAudit` must be rebuilt because the real one closes over its own module's `emitAuditEvent` and would bypass the override.
- Only the audit port has a mock factory here. The header also mentions `emitAnalyticsEvent`, but no factory for it exists in this file.
