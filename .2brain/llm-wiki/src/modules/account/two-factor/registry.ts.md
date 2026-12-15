---
source: src/modules/account/two-factor/registry.ts
source_sha256: 62c26f7e755bb6bb8faa1a394cddfaba4a7216d673342a5044e9de6205441793
context_sha256: 9f6f1bca9f1066016bc290ead8b66c4e3060339f38d1d772aa75e7fc6e7cc8a2
generated_at: 2026-12-14T11:42:47.456095+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/two-factor/registry.ts

## Purpose
Defines the set of second-factor methods a deployment can run and the `TwoFactorMethodHandler` interface each one implements. Services, controllers and the contract work with a `method` string and look up a handler from it. Adding a new channel means adding a handler here, not a branch in the login flow.

## Key elements
- `MethodEligibility`: `{ enrollable, reason? }`. It says whether an account may enroll a method now, with a translated reason when it may not.
- `FactorCheck`: `'matched' | 'missed' | 'unread'`. `unread` means nothing was compared, for example an unreadable app secret or an emailed code that is gone or expired. Only `missed` counts as a wrong guess.
- `TwoFactorMethodHandler`: the per-method interface.
  - `name`: the wire name.
  - `delivers`: true if the server sends the code (cooldown, expiry and attempt ceiling). False if the caller reads it off a device (replay guard).
  - `available()`: whether the deployment can run the method at all.
  - `eligibility(user)`: whether this account may enroll it.
  - `target(user)`: masked destination for delivered methods, `undefined` for device methods.
  - `setup(user, entry, context)`: begins enrollment and returns a `TwoFactorSetup`.
  - `verify(user, entry, code)`: checks a typed code and returns a `FactorCheck`.
  - `send?(...)`: delivers a fresh code and returns a `TwoFactorDelivery`. It is present exactly when `delivers` is true.
- `HANDLERS` (private): `[totpMethod, emailMethod]`, in the order a client should offer them. The device method (TOTP) comes first.
- `availableTwoFactorMethods()`: the handlers whose `available()` returns true.
- `twoFactorMethod(name)`: looks up an available handler by wire name. It returns `undefined` for an unknown method and for an unavailable one.
- `orderedEntries(entries)`: pairs a user's stored `twoFactorMethods` entries with their handlers, in `HANDLERS` order. It drops unknown or unavailable methods.

## Relationships
- Imports `totpMethod` from `src/modules/account/two-factor/methods/totp.ts` and `emailMethod` from `src/modules/account/two-factor/methods/email.ts`, and registers both.
- Imports `authTwoFactorDisableTotal` from `src/modules/account/metrics.ts`.
- Uses types from `src/modules/users/index.ts` (`TwoFactorMethodRecord`, `UserDocument`) and from `src/types/auth-context.ts` or the `@types` alias (`CallerContext`, `TwoFactorSetup`, `TwoFactorDelivery`).
- Per the graph, the account services (`two-factor-enrollment.ts`, `two-factor-lockout.ts`, `two-factor-outcomes.ts`, `reauth.ts`), `src/modules/account/two-factor/index.ts` and the unit tests in `two-factor.test.ts` are the likely consumers of the registry. This file's content does not show how they use it.

## Notes
- At module load, `authTwoFactorDisableTotal` is incremented by 0 for every combination of `method` (`all` plus each handler name) and `status` (`success`, `failure`). This makes the series exist from startup, so the failure alert sees the first failure after a restart.
- Handlers mutate the entry they are given and persist nothing themselves, apart from their own conditional writes. Examples are TOTP's replay mark and a delivered code being spent or counted. The calling service persists the rest in a single write.
- `twoFactorMethod` treats "unknown" and "unavailable" the same on purpose, so a caller can't tell that a disabled channel exists.
- `defaultMethod` on a login challenge is the first handler in `HANDLERS` order that the account has armed.
