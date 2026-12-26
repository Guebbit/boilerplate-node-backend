---
source: src/modules/personal-tokens/audit.ts
source_sha256: 6c40a67561146395b18eb307ea1b781a07da7bf91830dcd96ade74bee2e1a94c
context_sha256: 3e2379e0089d953e14128f1a2c1015a79faa8f887a6e8e9332dd8f6a546d7926
generated_at: 2026-12-25T00:26:20.534275+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/audit.ts

## Purpose
Declares the audit action vocabulary for the personal-tokens module and registers it into the app-wide audit action type by module augmentation. Creating and revoking a token are the writes that incident questions get asked about later, so they get their own audit actions. An act done *with* a token is not covered here. The request's own context records it, with the owner as `actorUserId` and the token as `actorCredentialId` (`pat_` + 8).

## Key elements
- `personalTokensAuditActions`: a `const` object of action strings.
  - `AUTH_PERSONAL_TOKEN_CREATED` is `'auth.personal_token.created'`.
  - `AUTH_PERSONAL_TOKEN_REVOKED` is `'auth.personal_token.revoked'`.
  - `ADMIN_PERSONAL_TOKEN_REVOKED` is `'admin.personal_token.revoked'`.
  - `SYSTEM_PERSONAL_TOKENS_REVOKED_ON_COMPROMISE` is `'system.personal_tokens.revoked_on_compromise'`. It means every live token a person made was revoked because their sessions ended. `metadata.reason` says how.
- `declare module '@infrastructure/observability/audit'`: augments `AuditActionMap` with a `personalTokens` key. Its type is the union of the values of `personalTokensAuditActions`.

## Relationships
- `src/modules/personal-tokens/services/personal-tokens.ts` is a neighbor in the dependency graph. It is the module's service layer, so it is the likely consumer of these action constants. This file does not show that link.
- `src/modules/personal-tokens/tests/integration/outcomes.test.ts` is also a neighbor. It is likely to check the audit outcomes of these actions, though the file content does not show this.

## Notes
- The file has no runtime logic beyond the constant object. The `declare module` block affects only types.
- Action names use prefixes that match who or what caused the event: `auth.` for the token owner, `admin.` for an admin, `system.` for automated revocation.
- The `as const` assertion keeps the action strings as literal types. The `AuditActionMap` union depends on this.
- The file's header comment points to `modules/account/audit.ts` for the reasoning behind declaring actions by augmentation.
