---
source: src/modules/users/presenter.ts
source_sha256: 81066770642bd5a35232123b7c0875ba48cf4312fc42fd4954dd2c585641475e
context_sha256: d8e7f3dd3922cec85b81653e21c6538217f61f703c27be09e700bbd30bd413da
generated_at: 2026-12-14T12:20:00.768598+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/presenter.ts

## Purpose
Single place where a stored account (`UserWire`) is turned into the `Account`, `User`, or `UserListItem` API contract. It is pure mapping: lookups and the rules that produce `actions` live in `./services`. Controllers in `account` reach it via `accountUserService.toAccount` rather than importing `./model` directly (the persistence wall).

## Key elements
- `readablePhone(document)`: decrypts the stored phone with `decryptPii` and a per-user AAD (`phoneAad(id)`). It returns `undefined` if there is no phone or if decryption fails. On failure it increments `usersPhoneUnreadableTotal`, records the error on the active span, and logs a warning with the user id only (never the value).
- `optionalPhone` (private): returns `{ phone }` or `{}` so the key is omitted when the phone is missing or unreadable.
- `sharedFields` (private): builds the fields common to `Account` and `User`. Optional fields are only included when defined, and the date fields are ISO-stringified. The tenant `role` is passed in by the caller and omitted when `null`.
- `presentAccount(document, role)`: the account as its own holder sees it (`/account`, signup). It has no `actions`. It is wrapped in `carryVersion`.
- `presentUser(document, role, actions)`: the staff view for `/users` reads and writes. It adds the caller-built `actions` and `purgeAt` to the shared fields, and is wrapped in `carryVersion`.
- `presentUserListItem(document, role, actions)`: a slim staff-list row. It has no phone, website, or pending email, and no hold detail. It does not use `carryVersion`, and nothing is decrypted.

## Relationships
- `src/modules/users/model.ts`: supplies the `UserWire` type and `phoneAad`.
- `src/infrastructure/security/pii-encryption.ts`: `decryptPii` for the phone.
- `src/infrastructure/persistence/versioning.ts`: `carryVersion` copies version info from the document onto the presented `Account` or `User`.
- `src/modules/users/metrics.ts`: `usersPhoneUnreadableTotal` counter, for the `UserPhoneUnreadable` metric.
- `src/infrastructure/adapters/logger.ts` and `src/infrastructure/observability/tracer.ts`: the warning log and `recordErrorOnActiveSpan` on a phone read failure.
- `src/types/index.ts`: the `Account`, `User`, `UserActions`, and `UserListItem` contracts.
- `src/modules/users/services/export-profile.ts`: the strict counterpart. It fails when `readablePhone` leaves out a stored phone.
- `src/modules/users/services/update.ts`: writes the phone encrypted under `NODE_PII_ENCRYPTION_KEY`.
- `src/modules/users/services/read.ts` and `src/modules/users/services/index.ts`: the service layer. It exposes the presenter to other modules and supplies role and actions to these functions. The rules behind `actions` live in `./services/actions`, and the caller passes the result in.
- `src/modules/users/friends/account.ts`: the `account` side that reaches the presenter through the service layer.
- `src/modules/users/tests/unit/presenter.test.ts`: unit tests for these functions.
- `src/modules/users/tests/integration/service.test.ts`: integration tests for the service layer.

## Notes
- An unreadable phone is deliberately swallowed, so one bad value cannot turn account pages into 500s. The data export is the strict reader.
- `sharedFields` accepts `UserWire`, not a hydrated document. Hydrated documents satisfy it, and so do `search()`'s normalized rows, which carry no password, token, or 2FA credentials.
- `role` is the caller's current tenant role from the membership store, never read from the document.
- The phone is decrypted only here, for hydrated and lean documents alike.
