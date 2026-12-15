---
source: src/modules/account/services/profile.ts
source_sha256: dc0e3917e0933cbf48ccb892bb46b9b613564cd41c6280097baeea01f41e7b29
context_sha256: 9f30491479c0a4b8709c194feb620abab0b7ba5623982bb6d2085607bfb515eb
generated_at: 2026-12-14T11:22:25.426980+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/profile.ts

## Purpose
Service functions for the profile a person edits about themselves (`PUT`/`PATCH /account`). It reads the caller's own profile and applies validated profile changes, with analytics, audit and outbox side effects. Email changes (`./email-change`) and password changes (`./password`) start elsewhere.

## Key elements
- **`getOwnProfile(userId, context)`**: emits a `USER_PROFILE_VIEWED` analytics event, then returns `accountUserService.findByIdWithPendingEmail(userId)`, mapping `null` to `undefined`. It uses that finder rather than `getById` because `pendingEmail` is `select: false`, and the caller's client needs it to show a pending verification. `getById` is also shared with the admin lookup, and an emit there would miscount admin views as the user's own.
- **`updateProfile(userId, changes, context)`**: the exported update entry point.
  - It loads the caller's account through `withOwnAccount` (credentials included by default).
  - It captures audit metadata with `accountUserService.userAuditChanges` before the write assigns onto the document.
  - It calls `writeProfile`. On success it records an `AUTH_PROFILE_UPDATED` audit entry.
  - It maps thrown errors through `rejectDatabaseEnvelope('auth', error)`. A successful result is wrapped with `generateSuccess(data, 200)`.
- **`writeProfile` (internal)**: persists the fields through `accountUserService.updateOwnProfile`. If the call withdraws analytics consent, it passes a callback that enqueues an `ACCOUNT_ANALYTICS_CONSENT_WITHDRAWN` outbox event in the same session. After a successful save it calls `nudgeOutbox()`.
- **`ProfileFields` (internal type)**: a partial pick of `UpdateAccountRequest` (`username`, `locale`, `phone`, `website`, `analyticsConsent`). It adds the server-produced `imageUrl` (`string | null`, where `null` removes the image), `thumbnailUrl` and `pendingImageKey`.

## Relationships
- **`@modules/users/friends/account`** (`accountUserService`): the data layer. It supplies `findByIdWithPendingEmail`, `updateOwnProfile` and `userAuditChanges`. `UserDocument` comes from `@modules/users`.
- **`./caller`** (`withOwnAccount`): resolves the caller's own document for `updateProfile`.
- **`@infrastructure/observability/analytics`**, **`../analytics`**: `emitAnalyticsEvent` and `buildAnalyticsBase` send events, using the `accountAnalyticsEvents` names.
- **`@infrastructure/observability/audit`**, **`../audit`**: `recordAudit` writes the entry, using the `accountAuditActions` names.
- **`@kernel/outbox`**, **`../events`**: `enqueueOutboxEvent` and `nudgeOutbox` handle the consent-withdrawal event, whose name comes from `ACCOUNT_ANALYTICS_CONSENT_WITHDRAWN`.
- **`@infrastructure/http/response`** and **`@infrastructure/http/errors`**: `generateSuccess`, the `ResponseSuccess`/`ResponseReject` types, and `rejectDatabaseEnvelope`.
- **`@types`**: `CallerContext` and `UpdateAccountRequest`.

## Notes
- **Validation:** `changes` is validated once at the edge (`update-account.ts`'s factory) and is not re-parsed here. On the PUT path, omitted fields have already been filled with `null`. Absent fields otherwise mean "leave alone".
- **Image fields:** they are decided by the server (`readUploadedImage` in the controller), never taken from the client.
- **Consent withdrawal:** it is judged before the document is assigned. It counts when `analyticsConsent === false` and the stored value is not already `false`, so a first "no" counts and `false → false` does not. The outbox row commits with the save, so it exists only if the withdrawal does.
- **Scope:** this is narrower than the admin `userService.updateById`. It excludes `admin`, `active`, `password` and `email`.
- **Analytics:** `getOwnProfile` emits the view event unconditionally, before the lookup.
