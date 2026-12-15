---
source: src/modules/api-keys/services/api-keys.ts
source_sha256: 38a22153fa73584486c9f4553933c8ce82a5be75a45b2909b59d4fe675f8ef2d
context_sha256: 826c453c7ec7b9c543cdca238e3c2eb0b0881c45d195071380a431a12e97a155
generated_at: 2026-12-14T11:46:32.637166+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/services/api-keys.ts

## Purpose
Service layer for API key (machine-to-machine credential) CRUD: list, get, mint, and revoke. Everything is tenant-scoped to `context.caller.tenantId`. Minting validates the requested permission subset and expiry, stores the key, notifies the minter, and audits. Revocation is soft and audited.

## Key elements
- `isMintable(id, caller)` (private): a rule may be put on a credential only if it is declared, tenant-scoped, has no step-up tier, is not marked `credential: false`, and is currently held by the minter (checked via `heldRules`).
- `latestExpiry(now?)`: one calendar year after `now`. Exported, with an injectable clock.
- `notifyMinted(minterId, apiKey)` (private): fire-and-forget email to the minter. It looks the user up fresh, formats the expiry with `Intl.DateTimeFormat` in the minter's locale and UTC, and calls `enqueueEmail`. Failures are only logged as warnings.
- `findOwnApiKeys(userId)`: every key the account minted, newest first. It is unpaginated (uses `readAll`) and is meant for the account data export. Each row gets a `status`, and no secret is included.
- `apiKeysDeleteByUserId(userId, session)`: the `personalData.erase` hook. It deletes the user's keys inside the caller's hard-delete transaction.
- `withStatus(rows, context)` (private): adds `status` and per-row `actions`. It does one `userService.findAuthenticatableById` lookup per distinct minter, not per row. A key whose minter can no longer sign in is suspended.
- `list(context, filters)`: a paginated search scoped to the tenant. It returns `items`, `meta` and `maxExpiresAt`.
- `get(id, context)`: returns one key with status. A missing key and another tenant's key both give the same 404 (`generic.error-item-gone`).
- `mint(body, context)`: validates, then creates the key. It returns a 422 with a field error on `expiresAt` if the expiry is in the past or more than a year ahead. It returns a 422 on `permissions` (with the offending keys in metadata) if any key is not mintable. It then calls `mintApiKey()` for `plaintext`, `publicPrefix` and `hash`, and creates the record through `apiKeyRepository`. On success it calls `notifyMinted` and `recordAudit` with `ADMIN_API_KEY_MINTED`. The rest of `mint`, and the revoke function, are not shown here.

## Relationships
- `../credentials`: `mintApiKey` generates the secret and its parts, and `displayIdOf` formats the public prefix for emails.
- `../repository`, `../presenter` and `./actions`: the repository does search, find, create and delete. `apiKeyStatus` and `presentApiKey` shape rows, and `actionsForRows` computes the actions.
- `../model`: supplies the `ApiKeyDocument` type. Its transform strips `hash` from output.
- `../audit`: supplies `apiKeysAuditActions`, used with `recordAudit` from `infrastructure/observability/audit`.
- `../emails`: `apiKeyMintedEmail`, `apiKeysRevokedEmail` and `KeysRevokedReason` build the mail content. `infrastructure/adapters/mailer` (`enqueueEmail`) sends it.
- `@kernel/ability` (`heldRules`) and `@kernel/permissions` (`findRule`, `systemCallerContext`): the permission checks used in minting.
- `infrastructure/http/response`: `generateSuccess`, `generateReject` and `fieldError` build the responses.
- `infrastructure/i18n` (`t`, `getDefaultLocale`): localized error messages and the email locale. Neighbors `catalog.ts` and `context.ts` sit behind this barrel.
- `infrastructure/persistence/search`: `readAll` and `MAX_CONFIGURED_PAGE_SIZE` for the unpaginated export.
- `infrastructure/adapters/logger`: warning logs when the mint email fails.
- `@modules/users` (`userService`): used to look up the minter for email and sign-in status.

## Notes
- The permission subset is enforced only at mint time. The file's comments say the key is re-checked on every later request in `src/modules/api-keys/services/resolver.ts`, so a demoted minter cannot leave behind a key that reaches further than they now can.
- The email is best-effort: a down queue never turns a mint into an error.
- `context.caller.id!` is asserted non-null. The comment says the auth middleware guarantees a live session.
- Several imports (`systemCallerContext`, `apiKeysRevokedEmail`, `KeysRevokedReason`, `Caller`) are not used in the visible code. They are presumably for the revoke path.
