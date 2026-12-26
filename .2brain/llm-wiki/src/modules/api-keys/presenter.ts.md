---
source: src/modules/api-keys/presenter.ts
source_sha256: e7429fe7acf8ee01bace4f4fbc1a4f263e48eb90a972128641eb99535ea15b31
context_sha256: 8cc769cbbe8347f037e85c443eb0237fd20e97ed79bb46a0787b3526d76fb140
generated_at: 2026-12-25T00:16:06.285941+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/presenter.ts

## Purpose
Converts a stored API-key credential into the wire shape declared in `openapi.yaml` (the contract's `ApiKey` type). It is the single place this mapping happens. The plaintext `secret` is not part of it: `mint()` layers the secret on top of this shape, because secrets are minted and never stored.

## Key elements
- **`apiKeyStatus(key, ownerBanned)`** returns the `ApiKey['status']` for a credential. It checks in this order:
  1. `revokedAt` set: `'revoked'`.
  2. `expiresAt` not after now: `'expired'`.
  3. Otherwise `'suspended'` if `ownerBanned`, else `'active'`.

  It only needs `revokedAt` and `expiresAt` from the stored row (`Pick<StoredApiKey, ...>`).
- **`presentApiKey(document)`** takes an `ApiKeyDocument` and returns `document.toJSON() as StoredApiKey`.

## Relationships
- **`model.ts`**: supplies the `ApiKeyDocument` type. The schema transform in `model.ts` already renames `_id` to `id` and drops `hash`, so `presentApiKey` relies on `toJSON()` for that.
- **`repository.ts`**: supplies the `StoredApiKey` type. It is the parameter type for `apiKeyStatus` and the return type of `presentApiKey`.
- **`src/types/index.ts`** (imported as `@types`): supplies the `ApiKey` contract type, used here for `ApiKey['status']`.

## Notes
- The `as StoredApiKey` cast only narrows `toJSON()`'s return type, which is the schema's own overload and not this module's wire type. The cast does no conversion.
- Per the doc comment, `toJSON` leaves no date or id objects (see `serialize.ts`). The contract tests check the remaining fields.
- "Suspended" is reversible: a banned owner suspends the key, and an unban brings it back. Revoked and expired are final.
- `apiKeyStatus` compares `expiresAt` to the current time on each call, so its result depends on when it is called.
- The module doc names `mint()` in `./services/api-keys.ts` as the code that adds the plaintext `secret`. That file is not among this file's graph neighbors.
