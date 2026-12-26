---
source: src/modules/personal-tokens/module.ts
source_sha256: fcb28383766616c52a531dfafd15241d6b31914435ad7308bab8c7daf71c26de
context_sha256: 3a94bff6cf57ba00f9b7f00a57675423abbc49018fc2abec25e244b2ef83255a
generated_at: 2026-12-25T00:27:52.411381+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/module.ts

## Purpose
Manifest entry for the `personal-tokens` module. It lets a person create a `pat_…` token for their own script. The token acts as that person, within the rules they set and never beyond what they hold at that moment. The module owns the `personaltokens` collection. Its header describes it as outside the e-commerce standard (OWASP API2:2023), kept for the proof of concept and built to be lifted into a non-shop project.

## Key elements
- **Default export** is an `AppModule` (checked with `satisfies`) with these parts:
  - `name`: `'personal-tokens'`.
  - `mounts`: `accountRouter` at `/account` and `staffRouter` at `/personal-tokens`.
  - `onRegistered`: registers the credential resolver.
  - `subscribe`: listens for `ACCOUNT_SESSIONS_REVOKED`.
  - `locales` and `templates`: point to the `locales` and `templates` directories next to the file.
  - `personalData`: one entry, with section `personalTokens`.
- **`credentialResolver`** is a module-level object `{ fromBearerToken }`. It is a single instance for the module's lifetime.
- **`onRegistered`** calls `registerCredentialResolver('personal_token', credentialResolver)`.
- **Event subscription**: on `account.sessions_revoked` it calls `revokeAllMadeBy(userId, reason, new Date(endedAt))`. Per the header, this revokes every live token whose `sessionEpoch` is older than `endedAt` and mails the owner, whatever the reason.
- **Personal data hooks**: `collect` uses `findOwnPersonalTokens(subject.userId)`. `erase` uses `eraseOwnedTokens(subject.userId, session)`, which deletes the person's tokens with them inside the same transaction.

## Relationships
- `src/kernel/registry.ts`: provides the `AppModule` type that the manifest satisfies.
- `src/kernel/authentication.ts`: `registerCredentialResolver` is called from `onRegistered` for kind `personal_token`.
- `src/kernel/events.ts`: `onDomainEvent` is used to subscribe to the revocation event.
- `src/modules/account` (`index.ts`): supplies the `ACCOUNT_SESSIONS_REVOKED` event constant.
- `src/modules/personal-tokens/routes.ts`: supplies `accountRouter` and `staffRouter`.
- `src/modules/personal-tokens/services/resolver.ts`: supplies `fromBearerToken`.
- `src/modules/personal-tokens/services/personal-tokens.ts`: supplies `revokeAllMadeBy`, `findOwnPersonalTokens` and `eraseOwnedTokens`.
- `tests/integration/erasure.test.ts` is a graph neighbor. The file content does not show how it interacts with this module.

## Notes
- The resolver is registered in `onRegistered` and not at import time. Registering at import time would let anything that merely imports the file enable `pat_…` authentication.
- The resolver object must stay a single instance. Registering the same object again is a no-op, but a fresh object each time would trip the kernel's two-sign-in-modules throw.
- The header says `api-keys` uses the same registration shape.
- The file imports `ACCOUNT_SESSIONS_REVOKED` from `@modules/account`, so it depends on the account module's public index.
