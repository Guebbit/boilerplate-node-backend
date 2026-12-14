---
source: src/infrastructure/security/constant-time.ts
source_sha256: 1db0330b659d2eec9ab8466b826430ddf266f140ca58b341c573c537dd8ec28d
context_sha256: ea87f2be9911cb8e326a12d74c56b15d2bce165fb8bee3a6844d73f123eab741
generated_at: 2026-12-14T08:04:50.640700+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/constant-time.ts

## Purpose
Provides the repo's single primitive for comparing secrets in constant time. Static-credential checks (metrics scraper token, api-key hash, webhook signature, 2FA code) are meant to use it instead of `===`, which leaks how many leading bytes matched through response timing.

## Key elements
- `constantTimeEqual(a: string, b: string): boolean` — the only export. Returns whether the two strings are equal, using `timingSafeEqual` on their digests.
- `digestOf` (module-private) — SHA-256 of a string, returned as a 32-byte `Buffer`.

## Relationships
- `src/modules/admin-key/resolver.ts` — a neighbor in the dependency graph, so it presumably consumes this helper for admin-key checks. The file content here does not show the call.
- `tests/unit/infrastructure/security/constant-time.test.ts` — unit tests for this module.

## Notes
- Both inputs are hashed with SHA-256 before comparison. The digests are always 32 bytes, so `timingSafeEqual` never throws on a length mismatch. A naive `a.length === b.length && timingSafeEqual(...)` would leak length through the `&&` short-circuit.
- The only dependencies are `createHash` and `timingSafeEqual` from `node:crypto`.
- Do not replace this with a length check plus a direct buffer comparison. That reintroduces the length oracle the double-hash design removes.
