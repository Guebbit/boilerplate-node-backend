---
source: src/modules/locales/tests/contract/support.ts
source_sha256: c53fc8248113d1655f53019a7a90b0714a0aabd8a25cd335966ed8cd9ccebe6c
context_sha256: d3d86cfc89636e7c77a9d8b90d5511095b2f631fddca49b02e301a9a0247801b
generated_at: 2026-12-14T11:55:17.843444+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/tests/contract/support.ts

## Purpose
Shared setup helper for the locales contract test suites. It registers a language through the real `POST /locales` route, so tests can start from an existing locale without duplicating request code.

## Key elements
- `PORTUGUESE`: default language payload (`tag: 'pt'`, `name: 'Portuguese'`, `nativeName: 'Português'`). Cases use it unless they specify another body.
- `createLanguage(bearer, body = PORTUGUESE)`: sends `POST /locales` with the given `Authorization` header value and body. It returns the created language's `tag` as a string. If the response status isn't `201`, it throws an error containing the status and the JSON response body.

## Relationships
- Imports `api` from `@tests/http`. This is presumably the `tests/support/http.ts` neighbor, though the alias mapping isn't visible in this file. `api()` supplies the HTTP client used for the request.
- The neighbors `api.contract.test.ts` and `translations-core.contract.test.ts` are the contract suites in the same directory. They are the presumed consumers of this helper, but this file doesn't show their usage.
- `tests/support/api.ts` is a graph neighbor, but this file has no visible interaction with it.

## Notes
- `bearer` is passed straight into the `Authorization` header, so callers must supply the full header value (for example, including any `Bearer ` prefix).
- Setup failures throw a descriptive "locale setup failed" error. A broken precondition therefore fails with a clear message instead of a confusing assertion later in the test.
