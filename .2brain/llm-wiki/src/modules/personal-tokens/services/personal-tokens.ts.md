---
source: src/modules/personal-tokens/services/personal-tokens.ts
source_sha256: f5fff96ce88ce56318b88688740ad43af19ed6be0b03f53f56123a735c1cc091
context_sha256: a1eab52296f65c93ba8b48baefe2a42f50179242f31a7d5af6adef70d526ab01
generated_at: 2026-12-29T06:33:41.875594+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/services/personal-tokens.ts

## Purpose
Service layer for personal access tokens: listing and reading them (a caller's own, or everyone's for staff), validating and creating them, revoking them, and handling what an owner's erasure does to their tokens. All operations are tenant-scoped. Creation validates the rules, mints the token, audits and mails the owner. Revocation is soft, is audited, and mails the owner when staff did it.

## Key elements
- `MAX_LIVE_TOKENS` (50): the cap on live tokens per person.
- `labelOf`: formats a token as `name (display id)` for mails.
- `mailOwner`: fire-and-forget mail to the token's owner in their own locale (default locale as fallback). Failures are logged as warnings and never undo the state change.
- `withStatus`: turns stored rows into wire `PersonalToken`s. It looks up each owner to compute `status`, and sets `actions.revoke` from the caller's `delete` permission on the row. Revoked tokens get no revoke action. It adds `owner` (id and username) only for the staff list.
- `creationOptions`: returns the permission rules the caller holds that a token may carry (sorted), plus the latest allowed expiry.
- `listOwn`: the caller's own tokens, paged and sorted, filtered by `userId` in the query.
- `listAll`: the staff list across all owners in the tenant. It supports `credential` and `owner` filters. It strips a leading `pat_` from the credential filter, except for a bare `pat_`. It lower-cases the owner through `toStoredId`.
- `ownTokenOf` (internal): finds the caller's own token. It returns `null` when the caller has no id.
- `getOwn`: returns one of the caller's own tokens. Another person's token, an unknown id and another tenant's all give the same 404.
- `rejectLimitReached` (internal): the 409 `PERSONAL_TOKEN_LIMIT_REACHED` reject.
- `create`: validates `expiresAt` (it must be in the future and no later than `latestExpiry`) and checks `permissions` with `mayHoldOnCredential`. Failures return 422. It returns 401 when the context has no `sessionEpoch`. It then checks the live-token count (409 at 50 or more), mints the token with `mintPersonalToken`, and inserts it. After the insert it re-checks `sessionIsCurrent`. If the session ended, it deletes the row and returns 401. The file continues past this point in the provided content.

## Relationships
- `../repository` (`personalTokenRepository`): search, `findOwn`, `ownersOf`, `countLiveByOwner`, `create` and `deleteOne`.
- `../credentials`, `../presenter`, `../audit`, `../emails`, `../model`: token minting and display ids, row presentation and status, audit actions, mail templates, and the document type.
- `@modules/users` (`userService`, `isAuthenticatable`): owner lookup for status, locale, email and username.
- `@modules/account/friends/personal-tokens` (`sessionIsCurrent`, `madeByEndedSession`): session-epoch checks.
- `@kernel/ability` (`heldRules`, `permitsOnRows`, `mayHoldOnCredential`): decides which rules a token can hold and the per-row `actions`.
- `@kernel/authentication` (`PERSONAL_TOKEN_PREFIX`) and `@kernel/permissions` (`systemCallerContext`): the `pat_` prefix, and the system caller context.
- `@infrastructure/security/opaque-credential` (`latestExpiry`): the maximum token expiry.
- `@infrastructure/http/response`: `generateSuccess`, `generateReject` and `fieldError`.
- `@infrastructure/i18n`: `t`, `getDefaultLocale` and `longUtcDateTime`.
- `@infrastructure/observability/audit` (`recordAudit`), `@infrastructure/adapters/mailer` (`enqueueEmail`) and `@infrastructure/adapters/logger`: auditing, mail queueing and warnings.
- `@infrastructure/persistence/search` (`readAll`, `MAX_CONFIGURED_PAGE_SIZE`) and `create-repository` (`toStoredId`): paging helpers and id normalisation.
- `ERROR_CODES` from `@api/error-codes`, plus the shared request and response types from `@types`.

## Notes
- Own reads and revokes filter on `userId = caller.id` in the query itself, never through `accessibleFilterFor`. `readAll` and `deleteAll` also answer the plain verbs, so an administrator's filter would drop the owner condition and "my tokens" would show everyone's.
- A caller with no id owns nothing. It is not sent to the query, because an undefined `userId` would drop the condition.
- The permissions check in `create` is the only one. Each later call caps the token's rules at what the owner currently holds.
- Ending all of a user's sessions (not a plain logout) ends the tokens made under them, via the session epoch stored on each row.
- After the insert, `create` counts the tokens again so concurrent requests don't exceed 50. A burst may be refused while places are free, and retrying is enough.
