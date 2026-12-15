---
source: tests/unit/infrastructure/security/subkey.test.ts
source_sha256: fb14f654db68c51b6b82ed52c1db147a3110e0ff3e45ee84fa62100f6c6c246a
context_sha256: efe6231365fa4cc1b8145eb5319861fad9367c2c7f3b3f7c6ae12a866a625806
generated_at: 2026-12-14T13:58:35.641498+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/security/subkey.test.ts

## Purpose
Unit tests for `deriveSubkey` from `@infrastructure/security/subkey`. The function is described in the file as HKDF-SHA256 with an empty salt and a 32-byte output, cached per root and info. The tests check it against a standard RFC vector so a wrong argument order or digest can't pass by agreeing with itself.

## Key elements
- **RFC 5869 Appendix A.3 test**: uses a root of 22 `\v` characters (U+000B, ASCII 0x0b) and empty info. It expects the first 32 bytes of the OKM, `8da4e775…738d2d`, from `deriveSubkey(root, '').export().toString('hex')`.
- **Purpose separation**: the same root with `purpose/a` and `purpose/b` must give different keys.
- **Root separation**: the same purpose with roots `root-a` and `root-b` must give different keys.
- **Caching**: two calls with identical inputs return the same instance (`toBe`).
- **Shape**: the result has `type === 'secret'` and `symmetricKeySize === 32`.

## Relationships
- Imports and exercises only `deriveSubkey` from `src/infrastructure/security/subkey.ts`, using the `@infrastructure` path alias.
- The returned key object is used through `.export()`, which returns a Buffer (`.toString('hex')`, `.equals`), and through `.type` and `.symmetricKeySize`.

## Notes
- `describe` and `it` are used without imports, so the test runner must provide them as globals.
- The caching test depends on identity (`toBe`), not value equality.
- The other tests use distinct root strings, such as `cached-root` and `size-root`.
