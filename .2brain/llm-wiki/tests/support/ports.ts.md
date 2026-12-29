---
source: tests/support/ports.ts
source_sha256: 691f909c645c0cf6337096686b013b996ef303259b421198e9cc7fd96b2ba8a3
context_sha256: 1161ced7b2d48a3e7ac4a7a3f78315e1e1bc7e4471882a3037a4bc40ead0da31
generated_at: 2026-12-29T06:44:25.554584+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/ports.ts

## Purpose
Test helpers for observing the audit observability port (`@infrastructure/observability/audit`) from Jest tests. `jest.spyOn` on a namespace import fails when the namespace is a CommonJS module. Its exports are non-configurable getters, so under swc/`jest.config.mutation.js` and in Stryker's sandbox it throws `TypeError: Cannot redefine property`. This file instead supports replacing the whole module with a `jest.fn()`-based mock.

## Key elements
- **`observePort(port)`**: takes a function from a `jest.mock`-replaced module and returns it typed as `jest.MockedFunction<T>`. It calls `mockClear()` first, so recording starts from that line, as `spyOn` inside an `it()` would. Call sites read `const auditSpy = observePort(auditPort.emitAuditEvent)`. It throws a `TypeError` if the function has no `mockClear`, meaning it is a real function and the test file did not declare the module replacement.
- **`auditPortMock()`**: factory for the replacement module. It spreads the real exports from `jest.requireActual` and sets `__esModule: true`. `emitAuditEvent` becomes a plain `jest.fn()`. `recordAudit` is rebuilt to call that mock with `actual.buildAuditEvent(context, fields)`, and it records nothing when `context` is falsy, like the real one.

## Relationships
- Mocks `src/infrastructure/observability/audit.ts`. The factory pulls in the real module with `requireActual` and uses its `buildAuditEvent` and `recordAudit` types.
- The integration and contract tests listed as neighbors (the `access`, `account` and `api-keys` modules) use these helpers. They declare the `jest.mock` themselves and then call `observePort` to get the spy.

## Notes
- `jest.mock` is hoisted per module registry, so a helper cannot apply it. Each test file must declare it:
  ```ts
  jest.mock('@infrastructure/observability/audit', () =>
      jest.requireActual<typeof import('@tests/ports')>('@tests/ports').auditPortMock()
  );
  ```
  The `@tests/ports` alias is the one used in the file's own example.
- `recordAudit` must be rebuilt because the real one closes over its own module's `emitAuditEvent`, which the override cannot reach. Without the rebuild, a spy would miss `recordAudit` calls.
- Clearing on hand-out matters. A module-level `jest.fn()` records from file load, which would break `not.toHaveBeenCalledWith` assertions that rely on earlier emits being invisible.
- The header comment also names `emitAnalyticsEvent` as affected by the `spyOn` problem, but only the audit port has a mock factory here.
