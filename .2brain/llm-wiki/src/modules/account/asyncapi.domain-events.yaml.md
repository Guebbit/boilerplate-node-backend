---
source: src/modules/account/asyncapi.domain-events.yaml
source_sha256: d68ee6658c1d09a8a17c16e85edfe636c2ec7316975de3c7321463fd4166a343
context_sha256: 3ab33a7ec160071b8339eec58e9cd42d53fe75d9d445717e50d1a8a90a4bcc64
generated_at: 2026-12-24T23:51:36.712351+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/asyncapi.domain-events.yaml

## Purpose
AsyncAPI fragment declaring the domain events the `account` module emits. Per its header comment, it is merged into the `domain-events` section (`shared/contracts/asyncapi.domain-events.yaml`), is backend-only, and is a fragment rather than a standalone document.

## Key elements
All five channels use `x-transport: outbox`. Each has a matching `send` operation and a message whose payload schema has `additionalProperties: false`.

- **`domain.account.sessions_revoked`** (`AccountSessionsRevokedDomainEvent`)
  - Emitted when the owner ends every session (logout everywhere), changes or recovers the password, or reports an email change as not theirs.
  - Payload: `userId`, `reason`, `endedAt`.
  - `reason` is one of `password-change`, `password-reset`, `logout-all`, `email-change-undo`.
  - `endedAt` is a date-time: the session epoch the move stored. Subscribers revoke only credentials made under an earlier epoch, so a redelivery never reaches a credential from a later login.
- **`domain.account.authenticator_removed`** (`AccountAuthenticatorRemovedDomainEvent`)
  - Emitted when a staff member's last authenticator app is removed, after which their role grants nothing.
  - It is not a compromise and not a session revocation. Nothing on core subscribes to it.
  - Payload: `userId`.
- **`domain.account.analytics_consent_withdrawn`** (`AccountAnalyticsConsentWithdrawnDomainEvent`)
  - Emitted when analytics consent is withdrawn, or refused the first time (any answer but `false` → `false`). It is committed with the profile save.
  - `account` subscribes to its own event and asks the analytics provider to forget the id (GDPR Art. 7(3), 17).
  - Payload: `userId`.
- **`domain.account.export_failed`** (`AccountExportFailedDomainEvent`)
  - Emitted when a data export could not be built (GDPR Art. 12(3)). It is committed with the move of the export row to `failed`, and a subscriber may open work from it.
  - Payload: `userId`, `exportId`.
- **`domain.account.export_ready`** (`AccountExportReadyDomainEvent`)
  - Emitted when a data export is ready, committed with the move of its row to `ready`. A later ready export closes the work an earlier failure opened.
  - Payload: `userId`, `exportId`.

## Relationships
- **`src/modules/api-keys/module.ts`** and **`src/modules/api-keys/openapi.yaml`**: `api-keys` is a named subscriber of `sessions_revoked`. It revokes keys made under an older session epoch (or none). It ignores the `password-change` reason, because a key acts as itself.
- **`personal-tokens`** is the other subscriber of `sessions_revoked`. Unlike `api-keys`, it does act on `password-change`.
- **`docs/understand/defences/authentication.md`** is a graph neighbor. This file does not reference it directly, and the credential-revocation behavior above is the related subject.

## Notes
- The long `$ref` values in `operations` are split across lines with a trailing `\` inside double-quoted strings, which is YAML line continuation. They are single references.
- The `summary` of `domainAccountExportFailed` is truncated to "A data export could not be built (GDPR Art." The full wording is in the channel `description`.
- `authenticator_removed` has no subscriber on core, and its description says so.
