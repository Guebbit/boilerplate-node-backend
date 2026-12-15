---
source: src/modules/api-keys/audit.ts
source_sha256: 5335ca448a21758ad08756a47bdd9add5c5b951d1711c786d1f30a971723272e
context_sha256: 7d0c7a9c3f5c10bf90c423e801509c3de80e24749c3183feb7c1edf48e7f7c07
generated_at: 2026-12-14T11:44:36.477526+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/audit.ts

## Purpose
Declares the audit actions the API-keys module emits and registers them into the app-wide audit action type. Minting and revoking a credential are writes that data-protection or incident questions are likely to be asked about later, so both are audited.

## Key elements
- `apiKeysAuditActions`: a `const` object of action strings.
  - `ADMIN_API_KEY_MINTED` is `'admin.api_key.minted'`.
  - `ADMIN_API_KEY_REVOKED` is `'admin.api_key.revoked'`.
  - `SYSTEM_API_KEYS_REVOKED_ON_COMPROMISE` is `'system.api_keys.revoked_on_compromise'`. It records that every credential a person minted was revoked, either because their account may be compromised or because a staff member's last authenticator app was removed. `metadata.reason` says which.
- `declare module '@infrastructure/observability/audit'`: augments `AuditActionMap` with an `apiKeys` entry. Its type is the union of the values of `apiKeysAuditActions`.

## Relationships
- `src/modules/api-keys/services/api-keys.ts` and `src/modules/api-keys/tests/integration/outcomes.test.ts` are the listed graph neighbors. This file's content doesn't show how either uses these actions, so no specific interaction is documented here.
- It extends `@infrastructure/observability/audit` through type augmentation.

## Notes
- The file contains only a constant and a type augmentation. It has no runtime logic.
- Each module declares its own actions and merges them into `AuditActionMap`, so the shared audit infrastructure doesn't need to list them.
- The `as const` assertion keeps the action strings as literal types, which the derived union depends on.
