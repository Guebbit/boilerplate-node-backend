---
source: src/modules/account/domain/epoch.ts
source_sha256: cf6c76f327bb8a2fcd5bb72a3a55c395dc6b0321030802ccf93cc62a2c1345e1
context_sha256: ec3fc1d5f95aeb34c8742aec24b5406f34f224d4e173030e06e4daa998f35e55
generated_at: 2026-12-24T23:55:09.518334+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/domain/epoch.ts

## Purpose
Holds the session epoch rule in one place. An account's `tokensValidAfter` (milliseconds, `0` if never set) acts as an epoch. A session carries the value it was proved under and stays alive only while the account holds that same value. Personal tokens and shop keys are judged by order instead. The functions are pure, so the resolver, refresh path, mint and credential writes all apply the same rule. The module docs point to `docs/modules/account-sessions.md#the-session-epoch`.

## Key elements
- `epochOf(user)`: returns `user.tokensValidAfter` as milliseconds, or `0` if it is absent.
- `sessionEnded(epoch, user)`: returns a boolean that is set when `epoch !== epochOf(user)`. A missing (`undefined`) epoch never equals the account's value, not even `0`, so a session with no mark counts as ended.
- `madeByEndedSession(mark, endedAt)`: returns a boolean that is set when a credential's `mark` is `undefined` or earlier than `endedAt`. This means a personal token or shop key was made by a session that the ending took with it.

## Relationships
The neighbors listed (login, 2FA, restore, OAuth callback, signup and password-change controllers; deletion sign-in, two-factor challenge and verification services; auth-context, jwt, listing and mint-guard in `session/`; `api-keys` and `personal-tokens` in `friends/`) are the files the dependency graph connects to this module. The file itself imports nothing. The only usages I can state from its own text are the consumers it names: the resolver, the refresh path, the mint and the credential writes.

## Notes
- Sessions are compared by equality, so any change to the account's epoch ends them. Personal tokens and shop keys are compared by order (`mark < endedAt`), so a credential made at or after the event survives. The code comment says this lets a redelivered announcement spare what a login made after the event.
- A missing mark is handled differently on each side. For sessions it means ended. For credentials, `madeByEndedSession` also treats it as made by an ended session.
- `0` means "never moved", which is different from `undefined`, meaning "no mark".
