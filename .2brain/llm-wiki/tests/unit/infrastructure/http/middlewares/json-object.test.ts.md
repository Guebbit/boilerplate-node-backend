---
source: tests/unit/infrastructure/http/middlewares/json-object.test.ts
source_sha256: f56d122dfe7fb054d968b4ad17f08c71e47c0559f4477cc8649972b5d20c5b85
context_sha256: 9e50b659f764e4c62a5226d5095c0e1f0059b426f17ae474a2df68026cad07b3
generated_at: 2026-12-14T09:05:13.756683+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/json-object.test.ts

## Purpose

Unit tests for the `requireJsonObjectBody` Express middleware. They check that a parsed JSON body which is not an object is refused with a 422, and that everything else is passed on to `next()`.

## Key elements

- `run(body, contentType)`: helper that builds a stub `Request` and `Response`, calls `requireJsonObjectBody`, and returns the `status` and `next` mocks.
  - The request stub has `body` and an `is` mock that returns `contentType`, which is either a MIME string or `false`.
  - The response stub has chainable `status` (`mockReturnThis`), `json`, and header methods (`setHeader`, `getHeader`, `hasHeader`, `removeHeader`).
- `describe('requireJsonObjectBody')` cases:
  - **Refusal**: `it.each` over `5`, `'x'`, `true`, `null`, `[]` and `[{a: 1}]`, all sent as `application/json`. Each expects `status(422)` and no `next` call.
  - **Objects pass**: `{}` (`application/json`) and `{a: [1]}` (`application/merge-patch+json`) each call `next` once.
  - **No parsed body**: `undefined` with content type `false` calls `next`.
  - **Non-JSON body**: `'plain text'` with content type `false` calls `next`. The middleware judges only JSON bodies.

## Relationships

- Tests `requireJsonObjectBody` from `src/infrastructure/http/middlewares/json-object.ts`, imported through the `@infrastructure` alias.
- Uses `asStub` from `tests/support/stub.ts`, imported as `@tests/stub`. It is used to cast the partial request and response objects to `Request` and `Response`.

## Notes

- Arrays and `null` count as non-objects and are refused.
- Whether a body is JSON is decided by the request's `is()` check. A `false` result means the body is not judged, whatever its value.
- The content-type argument is a mocked return value. The tests never parse a real body.
