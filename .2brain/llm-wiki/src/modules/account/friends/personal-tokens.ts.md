---
source: src/modules/account/friends/personal-tokens.ts
source_sha256: c459f52b9eff88f1f8d7981a24ef1d114f69d8cbcc147bd00ffb28eb9b33595b
context_sha256: 605ab1200c53b8071b0fe77db27ddfbf9ee0c3ab198a413e792bb57a0de0fbbc
generated_at: 2026-12-24T23:55:54.679319+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/friends/personal-tokens.ts

## Purpose
This is the `account` module's "friend" entry point for `personal-tokens`. It is the one place through which `personal-tokens` can reach account internals. It exposes three capabilities: finding a token owner's caller context, checking whether a session is still current, and applying the session-epoch rule. Per the header, a lint rule allows only `personal-tokens` to import it. The reason given is that the token resolver acts for the token's creator, and only `account` knows when an account may authenticate.

## Key elements
- `ownerContextOf`: an alias of `resolveOwner`. It returns the owner's caller context, or `undefined` if the account may not authenticate. It does no check of who is asking, because the token's resolver has already matched the secret. Marked `@internal`.
- `sessionIsCurrent`: an alias of `sessionIsCurrent` from `session/auth-context` (imported as `sessionCheck`). It reports whether a session proved under a given epoch still counts, meaning the account may authenticate and still holds that epoch. This is the check `getAuth` makes on every request. Marked `@internal`.
- `madeByEndedSession`: an alias of `madeByEndedSession` from `domain/epoch` (imported as `endedSessionRule`). It tells whether sessions that ended at `endedAt` include the one a credential was made under. It compares by order, so a redelivered event spares what a later login made. Marked `@internal`.

## Relationships
- `src/modules/account/domain/epoch.ts`: the source of the session epoch rule behind `madeByEndedSession`.
- `src/modules/account/session/auth-context.ts`: the source of `resolveOwner` (exported as `ownerContextOf`) and `sessionIsCurrent`.
- `src/modules/personal-tokens/services/personal-tokens.ts` and `src/modules/personal-tokens/services/resolver.ts`: the `personal-tokens` consumers this file is meant for. The header names the resolver as the reason the friend exists. The file itself does not show which of these calls each export.

## Notes
- The file contains no logic of its own. It only re-exports the three functions under friend-facing names.
- All three exports are marked `@internal` because they expose account-only knowledge: the session epoch and how to build a caller context.
- The header links to `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel`.
