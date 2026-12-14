---
source: src/infrastructure/security/subkey.ts
source_sha256: 0fcab05f434ba02a950aa7f274d0b5fd1477dcc12ab2daaeb77bc14378728e67
context_sha256: 8d12cde1a9c32389cef5bc31eaa0742fd282106a7251881acc553d244f6774cf
generated_at: 2026-12-14T08:05:22.803675+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/subkey.ts

## Purpose
Provides the single HKDF entry point for deriving purpose-bound subkeys from a root secret. It exists so that one root secret never serves two purposes (NIST SP 800-57 §5.2). The `info` label provides the separation, and derived keys are cached.

## Key elements
- `deriveSubkey(root: string, info: string): KeyObject` is the only export.
  - It derives a 32-byte key with HKDF-SHA256 (RFC 5869) via `hkdfSync`, using an empty salt, `root` as input key material and `info` as the purpose label.
  - It wraps the result with `createSecretKey`, so the returned `KeyObject` is immutable and can be passed directly to `createHmac`/`createCipheriv`.
  - It returns the same instance for the same `(root, info)` pair.
- `derived` is a module-private `Map<root, Map<info, KeyObject>>` that caches derived keys. It is keyed on the root first because tests change the environment between cases. The cache is there because the function sits on the request path.

## Relationships
- `pseudonymise.ts` imports this module, so it is a consumer of `deriveSubkey`.
- `versioned-secret.ts` is a graph neighbor. The file's comments say `info` can carry a scheme version, but the code shows no direct interaction between the two.
- `tests/unit/infrastructure/security/subkey.test.ts` is the unit test for this module.
- `tests/cross-cutting/crypto-conformance.test.ts` is a cross-cutting test that also covers this module.

## Notes
- It uses relative imports only, because `pseudonymise.ts` imports it and it sits on jest `globalSetup`'s chain.
- The salt is empty on purpose, since the roots are already high-entropy.
- The cache has no eviction, so entries accumulate per distinct root and `info`.
- Root secrets are held as Map keys for the life of the process.
