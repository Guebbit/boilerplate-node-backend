---
source: src/infrastructure/security/constant-time.ts
source_sha256: d037c0849d9d5602ccc6520a1a167f37b9bb9681114ff71ac8d355d4391757fa
context_sha256: ea87f2be9911cb8e326a12d74c56b15d2bce165fb8bee3a6844d73f123eab741
generated_at: 2026-12-29T05:23:24.759626+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/constant-time.ts

## Purpose
Provides a single constant-time string comparison primitive for static-credential checks (shared keys, credential hashes, signatures, one-time codes). Its module doc says these checks must not use `===`, because `===` leaks through response timing how many leading bytes matched.

## Key elements
- `constantTimeEqual(a: string, b: string): boolean` — the only export. It returns whether the two strings are equal, using `timingSafeEqual` on the SHA-256 digests of both inputs.
- `digestOf(value: string): Buffer` — a private helper that returns the SHA-256 digest of a string, which is always 32 bytes.

## Relationships
- `src/modules/admin-key/resolver.ts` is a graph neighbor of this file. The file doesn't show what the resolver does with it, but the neighbor link suggests the resolver is a consumer.
- `tests/unit/infrastructure/security/constant-time.test.ts` is the unit test for this module.

## Notes
- It uses a double-hash approach. A naive `a.length === b.length && timingSafeEqual(a, b)` would leak whether the lengths match through the `&&` short-circuit.
- Hashing both inputs first gives two 32-byte digests every time. That removes the length oracle, so `timingSafeEqual` never throws on mismatched lengths, and no branch depends on the inputs.
- The only dependencies are `createHash` and `timingSafeEqual` from `node:crypto`.
