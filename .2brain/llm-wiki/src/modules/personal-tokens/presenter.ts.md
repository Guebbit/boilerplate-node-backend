---
source: src/modules/personal-tokens/presenter.ts
source_sha256: c741ce45a8ca5862a38bcaa252f11adc728852e99c93dffaa433e9c109ca6eec
context_sha256: 62edfeebaf8608da046d40f1504bc8a1ea7c4cb9c7db6def0ba4699c86fcd3a1
generated_at: 2026-12-25T00:28:21.629174+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/presenter.ts

## Purpose
Converts a stored personal token into the wire shape that `openapi.yaml` declares, and derives a token's current status. The module doc calls it "the one place" this conversion happens. The plaintext `secret` is not handled here. `create()` in `scenarios/personal-tokens.ts` adds it on top of this shape, because a secret is generated and never stored.

## Key elements
- **`personalTokenStatus(token, ownerSuspended)`** returns a `PersonalToken['status']`. It takes `revokedAt` and `expiresAt` from the stored row, plus a flag saying whether the owner is suspended. It checks in this order:
  1. `revokedAt` set: `'revoked'`.
  2. `expiresAt` is at or before now: `'expired'`.
  3. Otherwise `'suspended'` if `ownerSuspended`, else `'active'`.
- **`presentPersonalToken(document)`** calls `document.toJSON()` and casts the result to `StoredPersonalToken`.

## Relationships
- **`./model`**: supplies the `PersonalTokenDocument` type. The schema's `toJSON` transform in `model.ts` already maps `_id` to `id` and drops `hash`, so the presenter does not repeat that work.
- **`./repository`**: supplies the `StoredPersonalToken` type. It is the return type of `presentPersonalToken` and the source of the `revokedAt` and `expiresAt` fields that `personalTokenStatus` reads.
- **`scenarios/personal-tokens.ts`**: its `create()` builds on the shape this file produces and adds the plaintext `secret`.
- **`@types` (`src/types/index.ts`)**: supplies the `PersonalToken` contract type, used for the `status` union.

## Notes
- The cast in `presentPersonalToken` only narrows `toJSON()`'s return type. The schema's own overload does not match this module's wire type, so the cast does not convert anything at runtime.
- The code comment says `toJSON` leaves no date or id objects (see `serialize.ts`). That is why `personalTokenStatus` can pass `expiresAt` straight to `new Date(...)`.
- The comment says an unban or a restore brings a suspended token back. Suspension is therefore not final, but `revoked` and `expired` are.
- `ownerSuspended` is supplied by the caller. It means the owner is banned, removed, or waiting for deletion. This file does not work it out.
