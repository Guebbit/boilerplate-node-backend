---
source: src/modules/account/asyncapi.domain-events.yaml
source_sha256: d68ee6658c1d09a8a17c16e85edfe636c2ec7316975de3c7321463fd4166a343
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T06:15:46.050574+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/asyncapi.domain-events.yaml

## Purpose
An AsyncAPI fragment (not a full document) that declares the domain events the `account` module emits. Per its header comment, it is merged into the `domain-events` section (`shared/contracts/asyncapi.domain-events.yaml`) and is backend-only.

## Key elements
All five events use `x-transport: outbox`. Each has a channel (`domain.account.*`, with a matching `account.*` address), a `send` operation, a message and a payload schema.

- **`domain.account.sessions_revoked`** (operation `domainAccountSessionsRevoked`, payload `AccountSessionsRevokedDomainEventPayload`)
  - It fires when the owner ends every session (logout everywhere), changes or recovers the password, or reports an email change as not theirs.
  - The payload requires `userId`, `reason` and `endedAt`.
  - `reason` is one of `password-change`, `password-reset`, `logout-all` or `email-change-undo`.
  - `endedAt` is a date-time that carries the stored session epoch.
- **`domain.account.authenticator_removed`** (operation `domainAccountAuthenticatorRemoved`)
  - It fires when a staff member's last authenticator app is removed, so their role grants nothing from then on.
  - It is not a compromise, so it is not a session revocation.
  - Nothing on core subscribes to it.
  - The payload is `userId`.
- **`domain.account.analytics_consent_withdrawn`** (operation `domainAccountAnalyticsConsentWithdrawn`)
  - It fires when the owner withdraws analytics consent, or refuses it the first time (any answer but `false` → `false`). It is committed with the profile save.
  - The `account` module subscribes to its own event and asks the analytics provider to forget the id (GDPR Art. 7(3) and 17).
  - The payload is `userId`.
- **`domain.account.export_failed`** (operation `domainAccountExportFailed`)
  - It fires when a data export could not be built. It is committed with the move of the export row to `failed`, and a subscriber may open work from it.
  - The payload requires `userId` and `exportId`.
- **`domain.account.export_ready`** (operation `domainAccountExportReady`)
  - It fires when a data export is ready. It is committed with the move of the row to `ready`.
  - A later ready export closes the work an earlier failure opened.
  - The payload requires `userId` and `exportId`.

All payload schemas set `additionalProperties: false`. Message definitions live under `components.messages`, and payload definitions live under `components.schemas`.

## Relationships
The dependency graph shows no neighbors. By its own comments, the file is merged into `shared/contracts/asyncapi.domain-events.yaml`. Its descriptions name these subscribers:
- `api-keys` and `personal-tokens` subscribe to `sessions_revoked`. Each revokes what the person made under an older session epoch (or under none).
- `account` subscribes to `analytics_consent_withdrawn`.

## Notes
- **Password change and keys:** after a `password-change`, `api-keys` ignores the event because a key acts as itself. `personal-tokens` does not ignore it.
- **Redelivery:** `endedAt` lets a subscriber revoke only what was made under an earlier epoch. A redelivery therefore never reaches a credential made by a later login.
- **Truncated summary:** the `domainAccountExportFailed` summary reads "A data export could not be built (GDPR Art." and stops. The cause is probably a sentence split at the period in "Art.".
- **Wrapped `$ref` strings:** two operation `$ref` strings are split across lines with `\` continuations in double-quoted YAML. They need care when edited by hand.
