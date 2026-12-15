---
source: tests/cross-cutting/request-headers-conformance.test.ts
source_sha256: 38089f7e2a57e3bc86ad80434fe33d83d1cb3670981d5cfb308d4cdddd630ab4
context_sha256: 42f304d72fef99d5ec699f0dbe80338c5dab37979ec1ca3d7b2d4a414bf08439
generated_at: 2026-12-14T13:00:23.826302+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/request-headers-conformance.test.ts

## Purpose
A conformance test that runs the shared case file `shared/cases/request-headers.cases.yaml` against the TypeScript header readers `preconditionOf` and `requestIdMiddleware`. The PHP twin must answer the same cases identically, so both implementations are checked against one source of truth.

## Key elements
- `headerCase`: a zod discriminated union on `kind`. Both variants extend `caseBase`.
  - `if-match`: optional `header`, `expect` (`unconditional` | `any` | `tags`), and optional `tags`.
  - `request-id`: optional `header`, `trustedIngress`, `clientRequestId` (`kept` | `dropped`), and `requestId` (`client` | `generated`).
- `requestWith(name, value)`: builds a stub `Request` whose `get()` returns `value` only for a case-insensitive match on `name`. Every other header reads as `undefined`.
- `describeCases('request-headers', headerCase, ...)`: runs the per-case assertions.
  - **`if-match` cases**: call `preconditionOf(requestWith('If-Match', header), 'row-1')`.
    - An `undefined` result maps to `unconditional`.
    - `etags === 'any'` maps to `any`.
    - Anything else maps to `tags`.
    - For `tags`, `precondition.etags` must equal `one.tags`.
  - **`request-id` cases**:
    - Set `NODE_TRUSTED_INGRESS` from `trustedIngress`.
    - Run `requestIdMiddleware` with a stub request (`x-request-id` header) and a stub response that records `setHeader` calls.
    - Assert that `clientRequestId` is set (`kept`) or unset (`dropped`).
    - Assert that `requestId` equals the incoming header (`client`) or not (`generated`).
    - Assert that the `x-request-id` response header equals `request.requestId`.

## Relationships
- `src/infrastructure/http/preconditions.ts`: provides `preconditionOf`, the If-Match reader under test.
- `src/app/request-context.ts`: provides `requestIdMiddleware`, the request-id reader under test.
- `tests/support/cases.ts`: provides `caseBase` and `describeCases`, which load and drive the shared YAML cases.
- `tests/support/environment.ts`: provides `setEnvironment`, used to set `NODE_TRUSTED_INGRESS`.
- `tests/support/stub.ts`: provides `asStub`, used to fake the Express `Request` and `Response`.

## Notes
- The expected values live in the shared YAML, not in this file. Change behavior there so the PHP twin stays in sync.
- Only `NODE_TRUSTED_INGRESS` is set, and only for `request-id` cases. `if-match` cases touch no environment.
- Tests use `request.requestId === one.header` to distinguish a client-supplied ID from a generated one. A case with no header always expects `generated`.
