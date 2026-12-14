---
source: tests/unit/infrastructure/security/subkey.test.ts
source_sha256: fb14f654db68c51b6b82ed52c1db147a3110e0ff3e45ee84fa62100f6c6c246a
context_sha256: efe6231365fa4cc1b8145eb5319861fad9367c2c7f3b3f7c6ae12a866a625806
generated_at: 2026-12-14T09:14:37.593225+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/security/subkey.test.ts

## Purpose
Unit tests for `deriveSubkey`, which is HKDF-SHA256 with an empty salt and a 32-byte output, cached per root and info. The suite checks correctness against a standard RFC 5869 vector, key separation, caching, and the shape of the returned key.

## Key elements
- **RFC 5869 Appendix A.3 test**: uses a root of 22 `\v` (0x0b) characters and an empty info string. It expects the first 32 bytes of the OKM, `8da4e775…738d2d`, from `.export().toString('hex')`. Because the vector is a known one, a wrong argument order or digest can't pass by agreeing with itself.
- **Purpose separation**: the same root with `purpose/a` and `purpose/b` must give different keys.
- **Root separation**: the same purpose under `root-a` and `root-b` must give different keys.
- **Caching**: two calls with identical inputs return the same instance (`toBe`).
- **Key shape**: the result has `type === 'secret'` and `symmetricKeySize === 32`.

## Relationships
- Imports `deriveSubkey` from `@infrastructure/security/subkey`, the implementation in `src/infrastructure/security/subkey.ts`. That is the only module under test.

## Notes
- The returned value is a key object rather than raw bytes. Tests call `.export()` and compare with `Buffer.equals` or hex strings.
- The RFC vector's IKM is passed as a string of control characters (`'\v'.repeat(22)`), so the root is a string input.
