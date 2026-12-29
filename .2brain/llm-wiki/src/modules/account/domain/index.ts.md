---
source: src/modules/account/domain/index.ts
source_sha256: 367751d99f23c40b9f31f70f49eed0e4513cc3368b692731f71cebcb26f01a1d
context_sha256: 98b8f5fbc1cf5d31f557fd1d6ddbcd2fef94cae9e34b0616faefc795b5a76ac8
generated_at: 2026-12-29T06:17:41.914759+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/domain/index.ts

## Purpose
Barrel file for the account module's domain layer. It re-exports the pure business rules for the email-change flow and for session proofs and revocation. Per its doc comment, the layer is lint-guaranteed to be free of Express, Mongoose and every tier.

## Key elements
- **From `./email-change`:**
  - Values: `authenticatorAddedSince`, `EMAIL_CHANGE_EVENTS`, `EMAIL_CHANGE_STATES`, `emailChangeNext` (the transition function), `emailChangeStateOf`, `undoWindow`.
  - Types: `EmailChangeEvent`, `EmailChangeFields`, `EmailChangeState`, `UndoWindow`.
- **From `./session-proof`:** `AMR`, `firstSessionRefused`, `withProofs`.
- **From `./revocation`:** `REVOCATION` and `announces`. The types are `RevocationCause`, `RevocationRow` and `SessionsRevokedReason`.

## Relationships
- Re-exports from the sibling modules `email-change.ts`, `session-proof.ts` and `revocation.ts`. It adds no logic of its own.
- The module-level `src/modules/account/index.ts`, the services (`email-change.ts`, `email-change-undo.ts`, `verification.ts`) and the unit test `tests/unit/email-change-domain.test.ts` are its graph neighbors. They are the consumers of this surface, which gives them one import point for the domain rules.

## Notes
- `epoch.ts` (the session-epoch rule) is deliberately **not** re-exported. `session/` imports it directly, because this barrel never publishes `session/`'s token surface.
- Further reading: `docs/understand/domain-layer.md#the-rule-enforced-by-lint`.
