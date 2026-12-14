---
source: tests/unit/infrastructure/http/middlewares/content-type.test.ts
source_sha256: 481c1c61c7cd173e958aa1e000aa24e477c089d4e762af68d0835cf051843dbf
context_sha256: 91280133201de0477ac31834f05391e287c429351d80790f7ab0626ef3e35eda
generated_at: 2026-12-14T09:04:28.663672+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/content-type.test.ts

## Purpose
Unit tests for the `requireDeclaredContentType` middleware, the guard that answers 415 when a request's `Content-Type` isn't declared for its operation. The tests use real express request objects (via `express.request` as the prototype), so media-type matching uses express's own `request.is`, as in production.

## Key elements
- `TABLE`: a small `RequestContentType[]` fixture covering:
  - a JSON-only `POST /things`;
  - a form-urlencoded `POST /things/search`, which is static and so competes with the parameterised routes;
  - a `PATCH /things/:id` that accepts JSON and merge-patch;
  - a `DELETE /things/:id` that declares no body types;
  - a JSON-only `PUT /things/:id`;
  - `POST /things/:id/restore`.
- `Sent` / `Outcome`: the input description (method, path, optional type, optional length) and the captured result (status, body, headers set, whether `next` was called).
- `run(sent)`: builds a request and a stubbed response, invokes `requireDeclaredContentType(TABLE)`, and returns an `Outcome`.
  - The request is `Object.create(express.request)` with `method`, `path` and `headers` defined on the instance.
  - `path` is redefined rather than assigned because it is a prototype getter.
  - `content-length` defaults to `5`.
  - The response is an `asStub<Response>` that records `setHeader`, `status` and `json`.
- `describe('requireDeclaredContentType')` covers:
  - A declared type passes.
  - An undeclared type gets 415 with an `UNSUPPORTED_MEDIA_TYPE` error and `details.accepted`.
  - A refused PATCH sets both `Accept` and `Accept-Patch`.
  - A refused PUT sets `Accept` only.
  - An operation with no declared body sets neither header and returns `accepted: []`.
  - Merge-patch is accepted only where declared.
  - A body with a type but no declared types, or with no content type at all, is refused.
  - A zero-length body passes, even when a mismatched type is named.
  - A static route matches before a parameterised one.
  - A trailing slash is ignored.
  - Unknown routes pass through.
- `describe('the generated operation table')`: asserts that the real `REQUEST_CONTENT_TYPES` is sorted by ascending `parameterCount`.

## Relationships
- `src/infrastructure/http/middlewares/content-type.ts`: the unit under test, `requireDeclaredContentType`.
- `tests/support/stub.ts`: supplies `asStub`, imported as `@tests/stub`, to build the partial `Response` mock.
- `@api/request-content-types`: supplies the `RequestContentType` type and the generated `REQUEST_CONTENT_TYPES`, which the last test checks.

## Notes
- The ordering test guards an assumption the middleware relies on: fewer path parameters come first, so static routes win over parameterised ones.
- `run`'s JSDoc says it returns a status, but it actually returns the full `Outcome`.
