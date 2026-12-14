---
source: tests/support/stub.ts
source_sha256: b1ce61d368e410e5b9925e56a92bc7b098fa7901dedd5dac874872a790080ea2
context_sha256: 6e831e0e2efc75d5af15cbbed83e5102d69a5d8f921862167271b29fa69539b3
generated_at: 2026-12-14T08:52:56.060050+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/stub.ts

## Purpose
Provides a single, sanctioned cast helper for hand-built test stubs. A stub can't structurally satisfy large framework types such as `Request`, `Response`, or Mongoose's `CastError`, so some cast is unavoidable. Centralizing it here replaces scattered `as unknown as T` double casts with one searchable, named function.

## Key elements
- `asStub<T extends object>(value: unknown): T`: casts any value to `T`. The caller supplies the type explicitly, e.g. `asStub<Request>(stub)`.

## Relationships
The file's own imports aren't shown. Its graph neighbors are the test suites and support helpers that use it to type their stubs:
- Integration and unit tests: the notes module tests (`capabilities`, `service`, `manifest`) and `tests/integration/*` (`app-without-modules`, `bad-bodies`, `ephemeral-mongod`, `kernel/outbox`, `language-neutral-routes`, `span-client-address`).
- Cross-cutting conformance tests: `contract-error-declarations`, `rate-limit-keys-conformance`, `request-headers-conformance`.
- Sibling support modules: `tests/support/contract.ts`, `contract-data.ts`, and `express.ts`.

## Notes
- The `no-restricted-syntax` lint rule bans the inline double cast everywhere. This file is the only place the conversion happens.
- The `@typescript-eslint/no-unnecessary-type-parameters` rule is disabled on this line on purpose. The type parameter is the call site's declaration and appears only in the return type.
- `T` is constrained to `object`, so primitives can't be passed as the target type.
- The cast is unchecked. A stub that doesn't match `T` is not caught at compile time.
