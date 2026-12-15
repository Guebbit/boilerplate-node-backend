---
source: src/modules/account/asyncapi.domain-events.yaml
source_sha256: c089077d86fa6c6a7cc636be7cb6aa920ba904a5733147e7266cb08271bb7195
context_sha256: f039c63b8dff3ec45fce7d38ce2d7f514546c1bdfe7678ebbd9f14d1cfc63a06
generated_at: 2026-12-14T11:09:47.527046+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/asyncapi.domain-events.yaml

## Purpose
An AsyncAPI fragment (not a full document) declaring the domain events the `account` module emits. It is merged into the `domain-events` section of `shared/contracts/asyncapi.domain-events.yaml` and is backend-only. Every channel uses `x-transport: outbox`.

## Key elements
Each event has a channel (`domain.account.<name>`, address `account.<name>`), a `send` operation, a message, and a payload schema (`additionalProperties: false`).

- **`sessions_revoked`** (`AccountSessionsRevokedDomainEvent`): the owner may be compromised. It fires on logout-everywhere, password-reset recovery, or an email change reported as not theirs. Payload: `userId` and `reason` (enum `password-reset`, `logout-all`, `email-change-undo`; titled `SessionsRevokedReason`). `api-keys` subscribes and revokes the keys the person minted.
- **`authenticator_removed`** (`AccountAuthenticatorRemovedDomainEvent`): a staff member's last authenticator app was removed. Their role grants nothing from then on, and `api-keys` revokes what they minted under it. This is not a session revocation. Payload: `userId`.
- **`analytics_consent_withdrawn`** (`AccountAnalyticsConsentWithdrawnDomainEvent`): analytics consent was withdrawn or refused the first time. It is committed with the profile save. `account` subscribes to its own event to ask the analytics provider to forget the id (GDPR Art. 7(3), 17). Payload: `userId`.
- **`export_failed`** (`AccountExportFailedDomainEvent`): a data export could not be built. It is committed with the row's move to `failed`, and a subscriber may open work from it. Payload: `userId`, `exportId`.
- **`export_ready`** (`AccountExportReadyDomainEvent`): an export is ready, committed with the row's move to `ready`. A later ready export closes the work an earlier failure opened. Payload: `userId`, `exportId`.

Operations are named `domainAccountSessionsRevoked`, `domainAccountAuthenticatorRemoved`, `domainAccountAnalyticsConsentWithdrawn`, `domainAccountExportFailed` and `domainAccountExportReady`.

## Relationships
- `shared/contracts/asyncapi.domain-events.yaml`: the parent contract. This fragment is merged into its `domain-events` section, and the `$ref`s to `#/channels/...` and `#/components/...` resolve against the merged document.
- `shared/rules/outbox.yaml`: no reference appears in this file. The graph link is probably through the `x-transport: outbox` marker on every channel, but the file does not show how the rule applies.

## Notes
- Several `summary` fields are cut short or differ from the channel description. For example, `domainAccountExportFailed` ends at "(GDPR Art." because the text was truncated at the first full stop. They are not complete sentences.
- Two long `$ref` strings use a `\` line continuation inside double-quoted YAML. They are not typos.
- The `analytics_consent_withdrawn` description says "any answer but `false` → `false`". This means a first refusal counts as a withdrawal.
