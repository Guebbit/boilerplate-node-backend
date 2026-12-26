---
source: src/modules/api-keys/audit.ts
source_sha256: a6b52f2784c610313bc62c38607b8e46a5b6118aa1792339cbeac7240df192ee
context_sha256: 64958f87e73d7a7fc84e04c3bfc7e407a52a3d20a227532b58066603f8665ee8
generated_at: 2026-12-25T00:14:40.525916+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/audit.ts

## Purpose
Declares the audit actions the API-keys module emits and registers them into the app-wide audit action type. Minting and revoking a credential are writes that data-protection or incident questions are likely to ask about later, so both are audited. The action vocabulary is added by declaration merging (augmentation) rather than a central list; the file points to `src/modules/account/audit.ts` for the reasoning.

## Key elements
- `apiKeysAuditActions` — a `const` object of action string constants:
  - `ADMIN_API_KEY_MINTED` → `'admin.api_key.minted'`
  - `ADMIN_API_KEY_REVOKED` → `'admin.api_key.revoked'`
  - `SYSTEM_API_KEYS_REVOKED_ON_COMPROMISE` → `'system.api_keys.revoked_on_compromise'`. Every credential a person minted was revoked because their account may be compromised. `metadata.reason` says how.
  - `SYSTEM_API_KEYS_REVOKED_ON_ERASURE` → `'system.api_keys.revoked_on_erasure'`. A banned account was erased, so the live keys it created were revoked with it.
- `declare module '@infrastructure/observability/audit'` — adds an `apiKeys` member to `AuditActionMap`. Its type is the union of the values of `apiKeysAuditActions`, so these strings become valid audit actions app-wide.

## Relationships
- `src/modules/api-keys/services/api-keys.ts` is a graph neighbor. This file only declares the actions, so the service is the likely emitter, but the file itself does not show that.
- `src/modules/api-keys/tests/integration/outcomes.test.ts` and `src/modules/api-keys/tests/integration/revoked-by-account.test.ts` are graph neighbors, likely checking the emitted audit outcomes. This file does not show how they use these constants.
- It augments `@infrastructure/observability/audit` (`AuditActionMap`).

## Notes
- The file has no runtime logic beyond the constants object. The module augmentation is type-level only.
- Action names use an `admin.` prefix for actions tied to an admin's mint or revoke, and a `system.` prefix for bulk revocations triggered by account events (compromise, erasure).
- `as const` keeps the values as literal types, which the `AuditActionMap` union depends on.
