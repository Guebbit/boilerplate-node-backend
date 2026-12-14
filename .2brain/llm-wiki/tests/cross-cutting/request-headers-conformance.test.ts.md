---
source: tests/cross-cutting/request-headers-conformance.test.ts
source_sha256: 38089f7e2a57e3bc86ad80434fe33d83d1cb3670981d5cfb308d4cdddd630ab4
context_sha256: 42f304d72fef99d5ec699f0dbe80338c5dab37979ec1ca3d7b2d4a414bf08439
generated_at: 2026-12-14T08:32:23.300187+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/request-headers-conformance.test.ts

## Purpose
A conformance test that runs the shared case file `shared/cases/request-headers.cases.yaml` against the TypeScript header readers (`preconditionOf` and `requestIdMiddleware`). The PHP twin must answer the same cases identically, so both implementations stay behaviorally aligned.

## Key elements
- `headerCase`: a zod discriminated union on `kind`, extending `caseBase`.
  - `if-match`: optional `header`, `expect` (`unconditional` | `any` | `tags`), and optional `tags`.
  - `request-id`: optional `header`, `trustedIngress` (boolean), `clientRequestId` (`kept` | `dropped`), and `requestId` (`client` | `generated`).
- `requestWith(name, value)`: builds a stub `Request` whose `get()` returns `value` only for the matching header name, compared case-insensitively. Every other header reads as `undefined`.
- `describeCases('request-headers', headerCase, ...)`: runs the callback once per case.
  - **`if-match` branch**
    - Calls `preconditionOf(requestWith('If-Match', header), 'row-1')`.
    - Maps the result to `unconditional` (undefined), `any` (`etags === 'any'`), or `tags`.
    - For `tags`, also asserts that `etags` equals `one.tags`.
  - **`request-id` branch**
    - Sets `NODE_TRUSTED_INGRESS` from `trustedIngress` via `setEnvironment`.
    - Runs `requestIdMiddleware` with a stub request (`x-request-id` header) and a stub response that records `setHeader` calls.
    - Asserts `clientRequestId` is kept or dropped, and `requestId` is the client's value or a generated one.
    - Asserts the `x-request-id` response header equals `request.requestId`.

## Relationships
- `src/infrastructure/http/preconditions.ts`: provides `preconditionOf`, the If-Match reader under test.
- `src/app/request-context.ts`: provides `requestIdMiddleware`, the request-ID reader under test. It is expected to set `requestId` and `clientRequestId` on the request and `x-request-id` on the response.
- `tests/support/cases.ts`: supplies `caseBase` and `describeCases`, which load and drive the YAML cases.
- `tests/support/environment.ts`: `setEnvironment` sets the trusted-ingress env var for request-id cases.
- `tests/support/stub.ts`: `asStub` casts the partial `Request` and `Response` objects.

## Notes
- The `request-id` case is judged "client" when `request.requestId === one.header`. Any other value counts as generated.
- The `if-match` branch does not call `setEnvironment`. Only the request-id branch changes the environment.
- Changing the case shape or expected outcomes here means updating the shared YAML and the PHP twin as well.
