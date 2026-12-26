---
source: src/modules/personal-tokens/services/personal-tokens.ts
source_sha256: 398ff7e04fe612400a917bf2d86893ec9bae45d6b1cdefa2566b577e967bce63
context_sha256: 3a5fc268ee39ad66ca54a8f16e1e15e9873b305d1f8bbcf6a4e03fe49156069f
generated_at: 2026-12-25T00:29:01.385132+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/services/personal-tokens.ts

## Purpose
Service layer for personal tokens (long-lived credentials a user creates, holding a subset of their own permissions). It covers listing and reading tokens (a caller's own, or everyone's for staff), creating them with rule validation, auditing and mail, soft revocation, and what an owner's erasure does to their tokens. All operations are tenant-scoped.

## Key elements
- `MAX_LIVE_TOKENS` (50): the cap on live tokens per person.
- `labelOf`: formats `name (display id)` for use in mails.
- `mailOwner`: fire-and-forget mail to the token's owner. It loads the user, builds the mail in the owner's locale (falling back to the default locale) and enqueues it. Failures are only logged as warnings.
- `withStatus`: turns stored rows into wire `PersonalToken`s. It resolves owners, computes `status` (taking into account whether the owner's account is still authenticatable) and sets `actions.revoke` from the caller's `delete` permission (false once revoked). It adds `owner` only for the staff list.
- `listOwn`: the caller's own tokens. It filters by `userId` and returns `maxExpiresAt` (from `latestExpiry()`).
- `listAll`: every token in the tenant, with owner names, for staff.
- `ownTokenOf`: finds the caller's own token. It returns `null` when the caller has no id.
- `getOwn`: returns one of the caller's own tokens, or a 404 (`generic.error-item-gone`).
- `create`: the creation flow, in this order:
  - A 422 if `expiresAt` is in the past or beyond `latestExpiry`.
  - A 422 if any requested permission fails `mayHoldOnCredential(key, 'personal_token', caller)`. The error carries the refused list in `permissions`.
  - A 401 if the context has no `sessionEpoch`.
  - A 409 `PERSONAL_TOKEN_LIMIT_REACHED` at 50 live tokens.
  - Mint a token (`mintPersonalToken`) and insert it with the creating session's epoch.
  - Re-check `sessionIsCurrent`. If the session ended, the row is deleted and a 401 returned. Otherwise notify the owner, record an audit entry (`AUTH_PERSONAL_TOKEN_CREATED`) and return a 201 with the plaintext `secret`.
- `notifyCreated`: mails the owner that a token now exists. It resolves the address fresh from the owner's id.
- The imports show revoke, staff-revoke mail and erasure handling (`personalTokenRevokedByStaffEmail`, `personalTokensRevokedEmail`, `madeByEndedSession`, `systemCallerContext`, `MAX_CONFIGURED_PAGE_SIZE`, `readAll`, `ExportPersonalToken`). Their implementations are beyond the visible part of the file.

## Relationships
- `../repository` (`personalTokenRepository`): search, `findOwn`, `countLiveByOwner`, `create`, `deleteOne` and `ownersOf`.
- `../credentials`, `../presenter`, `../emails` and `../audit`: minting, row presentation and status, mail builders and audit action names.
- `@modules/users` (`userService`, `isAuthenticatable`): owner lookup for mail and status.
- `@modules/account/friends/personal-tokens` (`sessionIsCurrent`, `madeByEndedSession`): the session-epoch checks.
- `@kernel/ability` (`permitsOnRows`, `mayHoldOnCredential`): per-row `actions` and the creation permission check.
- `@kernel/permissions` (`systemCallerContext`): imported.
- `@infrastructure/http/response`: `generateReject`, `generateSuccess` and `fieldError` build the results.
- `@infrastructure/i18n`: `t`, `getDefaultLocale` and `longUtcDateTime` provide messages and locale.
- `@infrastructure/observability/audit` (`recordAudit`) writes the audit record.
- `@infrastructure/adapters/logger` and `@infrastructure/adapters/mailer` (`enqueueEmail`) handle logging and mail.
- `@infrastructure/security/opaque-credential` (`latestExpiry`) supplies the maximum token lifetime.
- `@infrastructure/persistence/search` provides `readAll` and `MAX_CONFIGURED_PAGE_SIZE`.

## Notes
- Own reads and revokes filter on `userId = caller.id` in the query itself, never through `accessibleFilterFor`. `readAll` and `deleteAll` also answer the plain verbs, so an administrator's filter would drop the owner condition and "my tokens" would list everyone's.
- Another person's token, an unknown id and another tenant's token all give the same 404, even for administrators.
- Permissions are checked once at creation. The token then holds those rules, capped at what its owner holds at each call.
- Ending every session also ends the tokens those sessions made. A plain logout does not. Each row stores the creating session's epoch, and the wholesale revoke takes every token made under an earlier one. The post-insert session re-check closes the race with a revoke that ran just before the insert.
- Mail is fire-and-forget. A failed queue never undoes the state change.
- `create` assumes `caller.id` is set, because account routes require a live session.
