---
source: tests/contract/password-set-paths.test.ts
generated_at: 2026-12-14T12:50:19.673523+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/password-set-paths.test.ts

## Purpose
A system-scoped contract test that checks every place a password is written refuses a breached password. It runs the same check across all entry points: signup, authenticated change, and reset/setup link. It also has a canary that pins the list of password-setting routes against the bundled OpenAPI contract, so a new route that sets a password can't appear unnoticed.

## Key elements
- `BREACHED_PASSWORD` (`'Password1!'`): a listed entry in the breached-passwords fixture that meets the length bounds, so only the list can refuse it.
- `PasswordSetPath`: interface with a `name` and an `attempt()` that tries to set the breached password over HTTP. It returns the `response` and an `assertNoChange()` check.
- `signupPath`: `POST /account/signup`. It asserts no user row exists for the email afterwards.
- `changePath`: `POST /account/password`. It authenticates via `authenticateAs('user')` and asserts the old password still logs in (200).
- `resetPath`: `POST /account/password/reset/confirm`. It plants a one-time `password` token with `plantToken` and asserts the old password still logs in.
- `describe.each([...])('$name refuses a breached password')`: for each path, expects 422 and no change.
- `describe('signup and the length-only rule')`: signup with `12345678`, which satisfies the length bounds only, must return 422.
- `RawSpec`, `SPEC_FILE`, `bodySchemaNames`, `operationsThatSetAPassword()`: read the bundled `openapi.yaml` from `REPO_ROOT`. They find operations whose request-body schema has a property `$ref`-ing `PasswordNew`, and return sorted `"METHOD /route"` strings.
- The canary test asserts the list is exactly `POST /account/password`, `POST /account/password/reset/confirm` and `POST /account/signup`.

## Relationships
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module top to prepare the database.
- `tests/support/http.ts`: provides `api()` (supertest client) and `authenticateAs()`.
- `tests/support/contract.ts`: imported for side effects via `@tests/contract`. This is presumably the contract-validation setup, but the file doesn't show it.
- `tests/support/paths.ts`: supplies `REPO_ROOT`, used to locate `openapi.yaml`.
- `src/modules/users/tests/factories.ts`: supplies `createUser`, `PLAIN_PASSWORD` and `userRepository`. The repository is used to check that no signup row was created.
- `src/modules/account/tests/factories.ts`: supplies `plantToken` for the reset path.
- `src/modules/users/repository.ts`: the real repository behind `userRepository`; the test reaches it through the factories module.
- `tests/support/api.ts`: a neighbor in the graph, but the test doesn't import it directly. It is presumably reached via `http.ts`.

## Notes
- The change and reset paths share one write, `src/modules/account/services/password.ts#passwordWrite`. They are two entry points to one already-tested rule, not independent implementations. Signup runs its own check (`signup.ts#signup`).
- The canary reads `openapi.yaml` at the repo root, which `npm run contracts:bundle` writes. The bundle must exist and be current for the canary to be meaningful.
- A new password-setting route fails the canary until it is added deliberately and given a breach-check case above.
- Only owner-facing routes are expected to set passwords. No staff route should appear in the canary list.
