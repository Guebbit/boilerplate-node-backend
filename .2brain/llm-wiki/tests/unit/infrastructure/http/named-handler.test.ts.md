---
source: tests/unit/infrastructure/http/named-handler.test.ts
source_sha256: 17c0b8c03df588ef07f80506525646c4719606cfea242952de41cb10c3c26460
context_sha256: 245d05dd4c47f9a942a08e95900a5d966371a45333da76a1af93aa7f7ad5c982
generated_at: 2026-12-14T09:07:40.139432+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/named-handler.test.ts

## Purpose
Unit tests for `namedHandler` from the HTTP controller module. They check that the wrapper returns a function named after the operation, and that it otherwise behaves exactly like the handler it wraps, so the name adds no side effects to the response.

## Key elements
- **`describe('namedHandler')`**: the only test suite in the file, with two cases.
- **Naming test**: `namedHandler('getThing', () => undefined).name` must equal `'getThing'`.
- **Pass-through test**: calls the wrapped handler with stub `Request` and `Response` objects. It asserts that the inner `jest.fn()` receives the same `request` and `response`, and that the wrapper returns the inner handler's return value (`'answer'`).

## Relationships
- **`src/infrastructure/http/controller.ts`**: the module under test. It is imported through the `@infrastructure/http/controller` alias, and the test uses its `namedHandler` export.
- **`tests/support/stub.ts`**: imported through the `@tests/stub` alias. The test uses its `asStub<T>()` helper to build empty `Request` and `Response` stand-ins, so no real Express objects are needed.

## Notes
- `Request` and `Response` are imported as types only from `express`, so Express is not used at runtime.
- The pass-through test asserts only the return value and the arguments forwarded to the inner handler. It does not test any other behavior of the wrapper.
