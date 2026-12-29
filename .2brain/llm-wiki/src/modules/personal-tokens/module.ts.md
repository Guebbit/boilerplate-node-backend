---
source: src/modules/personal-tokens/module.ts
source_sha256: 8adc1db26f5a3dbda113009eec7eb5f0c30dfe695997758aab3f8e1cd9b8e024
context_sha256: 713e1e4396b7ae573981b3054a6ea2ad764293cdfacf42bbd8b44dd7f5d430ce
generated_at: 2026-12-29T06:32:56.163881+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/module.ts

## Purpose
Manifest entry for the `personal-tokens` module. It lets a person create a `pat_…` personal access token for their own script. The token acts as that person, within the rules they gave it, and never beyond what they hold at that moment. The module sits outside the e-commerce standard and was built for the proof of concept, so it can be lifted into a project that isn't a shop. It owns the `personaltokens` collection outright.

## Key elements
- **Default export**: an `AppModule` (checked with `satisfies`) named `personal-tokens`. It declares:
  - `mounts`: `accountRouter` at `/account` and `staffRouter` at `/personal-tokens`.
  - `onRegistered`: the hook that installs the credential resolver.
  - `subscribe`: the domain-event listener (see Relationships).
  - `locales` and `templates`: directories next to the file.
  - `personalData`: one entry, section `personalTokens`.
  - `config`: `[personalTokensConfig.slice]`.
- **`credentialResolver`**: a single module-level object, `{ fromBearerToken }`, that lives for the module's lifetime.
- **`onRegistered`**: calls `registerCredentialResolver('personal_token', credentialResolver)`.
- **`personalData` entry**:
  - `collect` calls `findOwnPersonalTokens(userId)`.
  - `erase` calls `eraseOwnedTokens(userId, session)`, so tokens are deleted with the person inside the same transaction.

## Relationships
- `@kernel/registry`: supplies the `AppModule` type that the manifest must satisfy.
- `@kernel/authentication`: `registerCredentialResolver` registers the resolver for kind `personal_token`. This follows the same pattern as `api-keys`.
- `./services/resolver`: provides `fromBearerToken`, the resolver itself.
- `@kernel/events` and `@modules/account`: `subscribe` calls `onDomainEvent` for `ACCOUNT_SESSIONS_REVOKED`. The handler calls `revokeAllMadeBy(userId, reason, new Date(endedAt))`. Per the header, every live token whose `sessionEpoch` is older than `endedAt` is revoked and the owner is mailed, whatever the reason.
- `./services/personal-tokens`: provides `revokeAllMadeBy`, `findOwnPersonalTokens` and `eraseOwnedTokens`.
- `./routes`: provides `accountRouter` and `staffRouter`.
- `./config`: provides `personalTokensConfig.slice`.
- `tests/integration/erasure.test.ts` is a neighbor in the graph. This file's `personalData` erase hook is the part that relates to it.

## Notes
- The resolver is registered in `onRegistered`, not at import time. Otherwise anything that merely imported this file would enable `pat_…` authentication.
- `credentialResolver` is one stable object because registering the same object again is a no-op. A fresh object each time would trip the kernel's two-sign-in-modules throw.
- Documentation lives at `docs/modules/personal-tokens.md#the-token`.
