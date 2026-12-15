---
source: tests/unit/infrastructure/http/middlewares/content-type.test.ts
source_sha256: 481c1c61c7cd173e958aa1e000aa24e477c089d4e762af68d0835cf051843dbf
context_sha256: 91280133201de0477ac31834f05391e287c429351d80790f7ab0626ef3e35eda
generated_at: 2026-12-14T13:47:01.097098+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/content-type.test.ts

## Purpose
Unit tests for the `requireDeclaredContentType` middleware, which answers 415 when a request's `Content-Type` isn't one its operation declares. The tests use real express request objects, so `request.is` and its media-type matching are the same as in production.

## Key elements
- `TABLE` is a small hand-built `RequestContentType[]` fixture. It has:
  - a JSON-only `POST /things`;
  - a form-encoded static `POST /things/search`;
  - a `PATCH /things/:id` that takes JSON or merge-patch;
  - a `DELETE /things/:id` with no declared types;
  - a JSON-only `PUT /things/:id`;
  - `POST /things/:id/restore`.
- `Sent` and `Outcome` are interfaces. `Sent` describes the stand-in request (method, path, optional content type, optional content length). `Outcome` records the status, body, headers set, and whether `next` was called.
- `run(sent)` builds a request from `Object.create(express.request)`. It defines `method`, `path` and `headers` on the instance, and `content-length` defaults to `5`. It builds a stub `Response` that captures `setHeader`, `status` and `json`. It then calls `requireDeclaredContentType(TABLE)` and returns the `Outcome`.
- `describe('requireDeclaredContentType')` covers these cases:
  - A declared type passes.
  - An undeclared type gets 415 with an `UNSUPPORTED_MEDIA_TYPE` error and `details.accepted`.
  - A refused PATCH sets both `Accept` and `Accept-Patch`.
  - A refused PUT sets `Accept` only.
  - A DELETE that declares no body gets 415 with `accepted: []` and no `Accept` headers. This holds whether the body has a content type or none.
  - Merge-patch is accepted only where declared.
  - Requests with `content-length: 0` pass, even with a mismatched type.
  - The static path `/things/search` wins over the parameterised one.
  - A trailing slash is ignored.
  - Routes missing from the table pass through.
- `describe('the generated operation table')` checks that `REQUEST_CONTENT_TYPES` is sorted by ascending `parameterCount`.

## Relationships
- Imports `requireDeclaredContentType` from `src/infrastructure/http/middlewares/content-type.ts`, the module under test.
- Imports `asStub` from `tests/support/stub.ts` (via the `@tests/stub` alias) to build the partial `Response` mock.
- Imports `REQUEST_CONTENT_TYPES` and the `RequestContentType` type from `@api/request-content-types`. The generated table is checked only by the ordering test. The other tests use `TABLE`.

## Notes
- `path` is a getter on express's request prototype, so `run` uses `Object.defineProperties` instead of assignment.
- The ordering test documents an assumption the guard depends on: fewer path parameters come first, so static routes match before parameterised ones.
- The stub `Response` also provides `getHeader` and `removeHeader` as `jest.fn()`, which the middleware may call. Their use isn't visible in this file.
