---
source: src/modules/observability/tests/unit/figures.test.ts
source_sha256: d6319423df7f5d3a624adab856b62daa28aed2bb37a4fe7367b0aa1ec853701b
context_sha256: 1e6e981538dc4e205c23776b0efcf88dcf42e09c2050dd638a2e0cf893dc178b
generated_at: 2026-12-14T12:12:02.536107+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/tests/unit/figures.test.ts

## Purpose
Unit tests for `readFigures` in the observability module's figures service. The tests cover the totals that other modules register for the overview: what `readFigures` returns when none are registered, when a figure is zero, when it rejects, and when it throws synchronously. The keys and numbers belong to the registering modules and are tested there.

## Key elements
- **Logger mock**: `jest.mock` replaces `@infrastructure/adapters/logger` with a `logger` that has `info`, `warn` and `error` as `jest.fn()`.
- **`beforeEach` / `afterEach`**: `beforeEach` runs `jest.clearAllMocks()`. `afterEach` runs `setFigures({})` to reset the registry.
- **No figures registered**: the test asserts with `toBeUndefined` that `readFigures()` resolves to nothing rather than an empty list.
- **Zero value**: with figures `a.none` (0) and `b.some` (7), the result is `[{ key: 'a.none', value: 0 }, { key: 'b.some', value: 7 }]`. A zero is returned as a value, and results follow registration order.
- **Rejecting and throwing figures**:
  - With one figure that rejects, one that throws synchronously and one that succeeds, the result is `[{ key: 'a.rejects' }, { key: 'b.throws' }, { key: 'c.fine', value: 3 }]`.
  - The failed entries have no `value` property at all (`not.toHaveProperty('value')`), so absent is distinct from zero.
  - The mocked logger's `error` method is called exactly twice. One call includes `figure: 'a.rejects'` with an `Error`, and the other includes `figure: 'b.throws'`.
  - The remaining figures are still read.

## Relationships
- **`src/modules/observability/services/figures.ts`**: the system under test. It supplies `readFigures` and `setFigures`, and the tests use `setFigures` to register figures and to clear them.
- **`src/infrastructure/adapters/logger.ts`**: mocked in this file. The tests assert that `readFigures` reports failed figures through the mocked logger's `error` method.

## Notes
- `setFigures({})` in `afterEach` stops registrations leaking between tests.
- The synchronous-throw case shows that `readFigures` handles a throw "before any promise" the same way as a rejection.
