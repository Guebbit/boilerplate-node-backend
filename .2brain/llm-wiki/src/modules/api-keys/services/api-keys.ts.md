---
source: src/modules/api-keys/services/api-keys.ts
source_sha256: 2d9f1585b144f8d0f1cccb1dd51ca8a2a22b09381cd7556ba9810a368fa96d83
context_sha256: 97c7b063d68e3e910e998f571a28edde3c587b80f8c8089390c68795c9273a0d
generated_at: 2026-12-25T00:16:35.624256+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/services/api-keys.ts

## Purpose
Service layer for API-key credential CRUD: list, get, mint, and revoke, plus what an owner's account erasure does to their keys. Everything is tenant-scoped: reads and writes narrow to `context.caller.tenantId`, which any `<action>:ApiKey` caller always carries.

## Key elements
- **`list(context, filters)`**: Searches this tenant's keys through `apiKeyRepository.search` and decorates each row with `status`, `owner` and `actions`. It also returns `maxExpiresAt`, the latest expiry a mint accepts now. It never returns a secret.
- **`get(id, context)`**: Returns one key with the same decoration as the list. A key from another tenant gets the same 404 (`generic.error-item-gone`) as a missing one.
- **`mint(body, context)`**: Creates a credential. It validates `expiresAt` and `permissions`, then requires a session epoch.
  - `expiresAt` must be in the future and no later than `latestExpiry`. Otherwise it returns a 422 on that field.
  - Each requested permission must pass `mayHoldOnCredential(key, 'api_key', caller)`. Otherwise it returns a 422 on `permissions`, listing the offending keys.
  - A missing `sessionEpoch` returns 401.
  - It generates the secret with `mintApiKey()` and inserts through `apiKeyRepository.create`.
  - It stores the minting session's epoch on the key. After the insert it re-reads the session. If the epoch moved, it deletes the row and returns 401, so no live key is left behind.
  - Nothing reads that epoch mark when a key is used.
  - The visible part of the file doesn't show the rest of the flow (audit and mail on mint).
- **`findOwnApiKeys(userId)`**: Returns every key the account created, newest first and unpaginated, for the account's data export. It is metadata only, and each row gets a `status` computed with `banned = false`.
- **`eraseOwnedKeys(subject, session)`**: The `personalData.erase` hook, which runs inside the hard-delete transaction.
  - It clears the owner on the user's live keys, so keys outlive an erased owner and keep working.
  - Only for a banned owner (`!subject.active`) does it revoke their live keys in the same transaction.
  - It returns an `AfterErase` callback that runs after the commit. For a banned owner it records a `SYSTEM_API_KEYS_REVOKED_ON_ERASURE` audit entry under `systemCallerContext('ApiKey')`. It then calls `notifyReplace` for each live key, with reason `owner-erased-banned` or `owner-erased`.
- **`withStatus` (internal)**: Looks up each distinct owner once through `userService.getById`. It adds `owner {id, username}`, `status` (via `apiKeyStatus`, with banned meaning `owner.active === false`) and per-row `actions`.
- **`notifyMinted` (internal)**: A fire-and-forget email to the minter. It resolves the address fresh from the user id, formats the expiry in the minter's locale, and logs a warning on failure instead of failing the mint.

## Relationships
- **Persistence:** it depends on `../repository` (`apiKeyRepository`, `StoredApiKey`) and on `infrastructure/persistence/search` (`readAll`, `MAX_CONFIGURED_PAGE_SIZE`) for the unpaginated export.
- **Credentials and presentation:** `../credentials` supplies `mintApiKey` and `displayIdOf`. `../presenter` supplies `apiKeyStatus` and `presentApiKey`. `./actions` supplies `actionsForRows`.
- **Notices and mail:** `./notices` supplies `notifyReplace` and `notifyRevokedByManager`. `../emails` supplies the email builders. `infrastructure/adapters/mailer` (`enqueueEmail`) sends them, and `infrastructure/adapters/logger` records failures.
- **Authorization:** `kernel/ability` (`mayHoldOnCredential`) checks the permission subset. `kernel/permissions` (`systemCallerContext`) supplies the system context for audit entries. `kernel/registry` supplies the `AfterErase` and `PersonalDataSubject` types.
- **Expiry:** `infrastructure/security/opaque-credential` (`latestExpiry`) bounds the expiry.
- **Responses and i18n:** `infrastructure/http/response` supplies `generateReject`, `generateSuccess` and `fieldError`. `infrastructure/i18n` supplies `t`, `getDefaultLocale` and `longUtcDateTime`.
- **Audit:** `infrastructure/observability/audit` (`recordAudit`) and `../audit` (`apiKeysAuditActions`).
- **Users and sessions:** `@modules/users` (`userService`) resolves owners and minters. `@modules/account/friends/api-keys` supplies `sessionIsCurrent` and `madeByEndedSession`.

## Notes
- Permissions are checked once at mint time. The key then holds those rules fixed. If the minter is later demoted, the key keeps working and the key managers are mailed to replace it (`./owner-changes.ts`).
- A key survives its owner's departure. An erased or ex-owner's keys lose their owner but are not revoked, unless the owner was banned.
- The email notices on erasure name keys only, never the person.
- `list` and `get` rely on `model.ts`'s transform to omit `hash`, so secrets never reach the response.
