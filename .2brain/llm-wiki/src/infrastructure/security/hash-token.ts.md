---
source: src/infrastructure/security/hash-token.ts
source_sha256: 97dc735a754103e013376327ede237c149200460f5d3866ff40b2efa3a3a2043
context_sha256: 3bbb12011f82ea3af50552768a4d90c8585d23f76faaaba754b6b79844d48056
generated_at: 2026-12-24T23:46:45.865376+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/hash-token.ts

## Purpose
Provides the single digest function used to store and look up every credential-like token: session ids, refresh tokens, one-time links and API keys. It is a leaf module with no project imports, so any module can hash a token without depending on a sibling module.

## Key elements
- `hashToken(token: string): string` takes a plaintext token and returns its lowercase hex SHA-256 digest. It uses `createHash` from `node:crypto`.

## Relationships
The file is a leaf: its only import is `node:crypto`. The neighbor list gives the files that sit next to it in the dependency graph. The file content doesn't show how each one uses it, so the list below only groups them by role.
- **Security:** `src/infrastructure/security/opaque-credential.ts`.
- **Account services:** `logout.ts` and `tokens.ts`.
- **Account session code:** `cookie-strategy.ts`, `jwt-strategy.ts`, `jwt.ts` and `listing.ts`.
- **Tests:** `factories.ts`, the integration tests (`auth-storage`, `self-service`, `service-flows`, `service` and `session-modes`) and the unit tests (`cookie-strategy` and `jwt-strategy`).

## Notes
- Plain SHA-256 is deliberate. Every hashed value already carries at least 128 bits of entropy, either from `randomBytes` or as a signed JWT. There is no low-entropy secret to stretch, and a slow hash would add cost to every authenticated request.
- Any code that compares an in-memory token to a stored digest must hash it with this function.
- A one-off script that rewrites stored rows must reuse `hashToken` instead of reimplementing the digest.
- Do not use it for low-entropy secrets such as passwords. It has no salt and no work factor.
