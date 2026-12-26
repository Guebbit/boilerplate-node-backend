---
source: src/modules/account/friends/api-keys.ts
source_sha256: 733f2449371560098c5afc5abbfb672e7c21997c0e313cc231d54374903269ec
context_sha256: 66596234b25ecaa68463fb31c50ced315a5b6e1edbe4958225b75cbeba5ddb0b
generated_at: 2026-12-24T23:55:48.899313+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/friends/api-keys.ts

## Purpose
A "friend" module that exposes two `account`-owned session-epoch checks to the `api-keys` module. A shop key records the account session epoch it was created under, and only `account` knows how to interpret that value. This file lets `api-keys` ask the two questions it needs without learning the epoch rules. Per the header, it may be imported by `api-keys` only, and a lint rule enforces this.

## Key elements
- `sessionIsCurrent`: re-export of `sessionIsCurrent` from `../session/auth-context`. It reports whether a session proved under a given `epoch` still counts, meaning its account may authenticate and still holds that epoch. `api-keys` asks it again after a key's insert, to catch a session that ended while the insert ran.
- `madeByEndedSession`: re-export of `madeByEndedSession` from `../domain/epoch`. It reports whether sessions that ended at `endedAt` include the one a key was made under. It compares by order, so a redelivered event spares keys that a later login made. A key with no epoch counts as taken.

Both are tagged `@internal`.

## Relationships
- `src/modules/account/session/auth-context.ts`: the source of `sessionIsCurrent`.
- `src/modules/account/domain/epoch.ts`: the source of the epoch rule behind `madeByEndedSession`.
- `src/modules/api-keys/services/api-keys.ts`: the consumer on the `api-keys` side. It is the module this file is written for.

## Notes
- The file has no logic of its own. It aliases the imports (`sessionCheck`, `endedSessionRule`) and re-exports them as constants.
- It is the only route by which `api-keys` reaches the epoch rules. The epoch value stays opaque to `api-keys`.
- The header links to `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel`.
