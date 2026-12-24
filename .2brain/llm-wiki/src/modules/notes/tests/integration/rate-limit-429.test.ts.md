---
source: src/modules/notes/tests/integration/rate-limit-429.test.ts
source_sha256: 571c10c5effc4d818651e2e0f10bf8d83996aeeb771aae9ae784994303980886
context_sha256: 442e6adaebb01396964593ea9e1fb8f3069abf8652a7aceb4996dff550ab1045
generated_at: 2026-12-24T04:28:46.566286+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/integration/rate-limit-429.test.ts

## Purpose
Integration test showing that the note-creation rate limit (`createNoteLimiter`) refuses with a real HTTP 429 once a caller has used up its budget. It runs requests through the real `express-rate-limit` middleware. The unit test `src/modules/notes/tests/unit/routes.test.ts` mocks the limiter, so it can't show the refusal. The limiter is mounted on a trivial handler, not the real route. The real route's mount is covered by `routes.test.ts`.

## Key elements
- `asCallerOfHeaders`: an Express middleware standing in for `getAuth`. It sets request identity from headers:
  - `x-key` is an API key. It sets `credentialId`, `credentialKind = 'api_key'`, and a `caller` whose id comes from `x-owner`. It sets no `authContext`.
  - `x-token` is a personal token. It sets `credentialId`, `credentialKind = 'personal_token'`, and an `authContext` whose id comes from `x-account`.
  - With neither header, it acts as a session. It sets an `authContext` from `x-account` and `credentialKind = 'session'`.
  - The id falls back to `'nobody'` when the header is missing.
- Test 1, per-key counting: with `NODE_NOTE_RATE_LIMIT_MAX=2`, four requests from `key-a` return `[200, 200, 429, 429]`. A second key (`key-b`) of the same owner, and the owner's session, both still get 200. Each keeps its own bucket.
- Test 2, personal tokens: two different personal tokens (`pat_aaaaaaaa` and `pat_bbbbbbbb`) of `owner-1`, plus the owner's session, share one bucket. The statuses are `[200, 200, 429]`. A token for `owner-2` still gets 200.
- Each test builds its own Express app with `asCallerOfHeaders`, then `POST /route` with the limiter, which returns `200 {success: true}`. It sends requests with `supertest`.

## Relationships
- `tests/support/rate-limit-harness.ts`: provides `withReloadedRateLimits`. The tests use it to re-import `@modules/notes/rate-limits` with `NODE_NOTE_RATE_LIMIT_MAX` set, and to pick out `createNoteLimiter`.
- `tests/support/stub.ts`: provides `asStub`. It builds partial `Caller` and `AuthContext` objects.
- `src/types/auth-context.ts` and `src/types/index.ts`: source of the `AuthContext` and `Caller` types, imported via `@types`. The middleware also sets `credentialId` and `credentialKind` on `request`, so the Express `Request` type must already carry those fields.
- `@modules/notes/rate-limits`: the module under test. It is imported dynamically, and only `createNoteLimiter` is used.

## Notes
- The limit is set to 2 through an env var. The harness reloads the module so the new value takes effect.
- API keys are counted per key, not per owner. Personal tokens and sessions count against the owner's account, whichever token is used.
- The `getAuth` stub is hand-written. If the real auth middleware changes how it sets `caller`, `authContext`, or `credentialKind`, this stub will not follow.
