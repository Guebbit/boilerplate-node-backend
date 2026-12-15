---
source: tests/unit/infrastructure/http/named-handler.test.ts
source_sha256: 17c0b8c03df588ef07f80506525646c4719606cfea242952de41cb10c3c26460
context_sha256: 245d05dd4c47f9a942a08e95900a5d966371a45333da76a1af93aa7f7ad5c982
generated_at: 2026-12-14T13:50:49.031515+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/named-handler.test.ts

## Purpose
Unit tests for `namedHandler` from the HTTP controller module. They check that the returned handler carries the operation name and still behaves exactly like the handler it wraps, because the name is only useful if the response is untouched.

## Key elements
- **`describe('namedHandler')`** has two tests:
  - **Naming:** `namedHandler('getThing', () => undefined).name` equals `'getThing'`.
  - **Pass-through:** the wrapped handler is called with the same `request` and `response` objects, and `namedHandler` returns whatever the handler returns (`'answer'` in the test).
- **`asStub<Request>({})` / `asStub<Response>({})`** build empty stand-ins for Express `Request` and `Response`.
- **`jest.fn().mockReturnValue('answer')`** is the inner handler spy. It is used to assert the call arguments and the return value.

## Relationships
- **`src/infrastructure/http/controller.ts`** exports `namedHandler`, the function under test. It is imported through the `@infrastructure/http/controller` alias.
- **`tests/support/stub.ts`** provides `asStub`, imported through the `@tests/stub` alias. It builds the typed request and response stubs.

## Notes
- The tests use only the signature `namedHandler(name, handler)` and the returned function's `name` and call behavior. They don't cover how the name is applied or whether the wrapper is sync or async.
- The request and response stubs are empty objects. The pass-through test only checks object identity, not any property access.
