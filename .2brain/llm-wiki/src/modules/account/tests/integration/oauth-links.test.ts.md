---
source: src/modules/account/tests/integration/oauth-links.test.ts
source_sha256: 975ebe45ca2b220672b6bcf381963e4647ac9cf07bf780194b0fe30c08367063
context_sha256: c0eb6a644a13098b91757fbbc57e6f05429b9c4b0be47aaf9623c00bb6fd165d
generated_at: 2026-12-14T11:33:00.749894+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/oauth-links.test.ts

## Purpose
Integration tests for the connected-accounts (OAuth links) feature of the account module. They cover listing the providers linked to the caller, disconnecting a provider (which requires a fresh session), and the `account.reset-confirm` mail that names the providers still connected.

## Key elements
- `mockOutbox` and the `jest.mock` of `@infrastructure/adapters/mailer`: the real module is kept, but `enqueueEmail` is replaced with a stub that pushes `{ template, data }` into `mockOutbox`. `beforeEach` clears the outbox.
- `setupTestDb()` and `setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox' })`: the DB and environment setup. `afterEach` restores real timers.
- `linkedAccount()`: creates a verified user and links `google` and `github` through `userRepository.linkOAuthAccount`, with `connectedAt` of 2026-01-01. It then logs in through the real route. It returns `{ user, bearer, cookie }`, where `cookie` is the `__Host-session` cookie.
- `linksOf(userId)`: reads the stored provider names straight from the database via `findByIdWithCredentials`.
- `resetFor(token)`: calls `POST /account/password/reset/confirm` with the replacement password.
- `describe('GET /account/oauth/links')`:
  - Returns providers and `connectedAt` only, and the body never contains the provider subject IDs.
  - Returns an empty list for a password-only account.
  - Returns 401 when anonymous.
- `describe('DELETE /account/oauth/links/{provider}')`:
  - Disconnects one provider and leaves the other.
  - Returns 404 for a provider that isn't connected.
  - Allows removing the last link, because forgot-password can still recover the account.
  - Returns 401 `REAUTH_REQUIRED` when the session is stale.
  - Returns 404 when the caller has no such link, and the other account's links are untouched.
- `describe('the reset-confirm mail')`:
  - A reset on an account with links sends a mail whose `providers` field contains `Google, Github`.
  - With no links, the `providers` field matches `/No Google or GitHub sign-in/`.

## Relationships
- `@tests/http` (`api`), `@tests/setup-test-db`, `@tests/environment`, `@tests/clock` and `@tests/cookies` supply the HTTP client, DB lifecycle, env override, fake time and cookie extraction.
- `@modules/users/tests/factories` provides `createUser`, `userRepository`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD`. The repository is used directly to link accounts and to read them back.
- `../factories` (account) provides `plantToken`, which seeds a `password` reset token with a one-hour TTL.
- `@kernel/config` provides `reauthWindowSeconds('sensitive')`, which sets how far the clock is advanced to make the session stale.
- The mailer adapter is mocked so the tests can assert on queued mail.

## Notes
- The freshness test uses `freezeDate()`. It advances time past the `sensitive` re-auth window, then calls `/account/refresh` with the session cookie. The refreshed token has an old `auth_time`, so the delete is rejected.
- Provider order in the list and in the mail follows link order (google, then github).
- The test file imports from `@tests/http`, `@tests/environment` and similar aliases. The graph neighbors list these under `tests/support/`, and the tests use the aliases.
