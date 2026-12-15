---
source: src/modules/account/tests/contract/code-delivery.contract.test.ts
source_sha256: 595668b021d0e18ea7a5c3840e960f945840ed4f35a9cdd20e92cbaea620026c
context_sha256: ad3b1af2e0cd90ab2e4cf25b8c8c4517118fedb54976a2a64336b2312e5819e1
generated_at: 2026-12-14T11:26:43.999287+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/contract/code-delivery.contract.test.ts

## Purpose
Contract tests for the mailed-code endpoints, covering two deployment conditions that other suites hide. The first is mail that reaches no person (a `log` transport). Every other suite forces the `outbox` transport. The second is the single hourly send budget that 2FA email sends and step-up (reauth) email sends share.

## Key elements
- **`mockOutbox`**: an in-memory array of `{ template, data }`. It records every queued mail, newest last.
- **`jest.mock('@infrastructure/adapters/mailer')`**: keeps the real module but replaces `enqueueEmail` with a stub. The stub pushes `{ template, data }` to `mockOutbox` and resolves. Tests read the 2FA code from the outbox entry whose template is `account.two-factor-code`.
- **`setupTestDb()`** and a top-level `beforeEach` that clears `mockOutbox`.
- **Describe "a deployment whose mail reaches no person"** (`NODE_MAIL_TRANSPORT: 'log'`):
  - The email 2FA setup route returns 404 with the same status and body as an unknown method (`nonsense`). Bodies are compared with `withoutInstance`.
  - For an OAuth-only account (no password, session `amr: ['google']`), `GET /account/reauth` returns `{ methods: [] }`. `POST /account/reauth/methods/email/send` returns 422.
- **Describe "the send budget shared by 2FA and step-up"** (`outbox` transport, `NODE_MFA_ACCOUNT_SEND_MAX: '2'` via `withEnvironmentOverrides`):
  - The test first enables email 2FA through setup and confirm, using the code read from the outbox. It then mints a session with `amr: ['google', 'otp']`.
  - Then it calls the 2FA send, the reauth send, and the reauth send again. The statuses must be `[200, 200, 429]`.

## Relationships
- `@tests/contract`, `@tests/setup-test-db`, `@tests/environment`, `@tests/http`, `@tests/problem`: shared test support. This covers contract setup, DB lifecycle, environment overrides (`setEnvironment`, `withEnvironmentOverrides`), the `api()` and `loginBearer` HTTP helpers, and `withoutInstance`.
- `@modules/users/tests/factories`: supplies `createUser` and `userRepository`.
- `../factories` (`src/modules/account/tests/factories.ts`): supplies `mintSession`, which builds a session and bearer token with chosen `amr` values.
- `src/modules/users/repository.ts`: the repository behind `userRepository`, used to create the password-less users directly.

## Notes
- Setup does not spend the send budget. Only the two send routes do. The test's own comment says so.
- Both OAuth-only users use the same username and email. This is fine because each test has its own DB state through `setupTestDb`.
- The second test of the first describe has no 2FA arming. The 2FA email method is not available under `log`, so that describe covers only the refusal paths.
