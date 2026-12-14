---
source: shared/cases/crypto.cases.yaml
source_sha256: be02e0d800202438636bdbc377005c533e4d6ee7291cb8e480c1edd76a314d75
context_sha256: b72f935cba34e3f7f77b1a6a265118a0c55b82f5278226b721c70ca8427ee5bb
generated_at: 2026-12-14T07:28:38.790790+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/crypto.cases.yaml

## Purpose
Language-neutral test vectors for the crypto and secrets layer, shared by the independent implementations ("twins"). Each side must open ciphertexts sealed by separate `node:crypto` code with a fixed IV, so no implementation proves itself against its own output. All keys and secrets are test-only and public. Formats must match across twins, but real data never moves between them.

## Key elements
A top-level `cases:` list. Each case has a `name` and a `kind` that sets its shape:
- **`pseudonym`**: HMAC-SHA256 under the HKDF subkey `pseudonym/v1/<purpose>`, given `root`, `purpose` and `value`. `digest` is 64 hex characters. Cases cover the `log`, `rate-limit` and `idempotency` purposes, which give unrelated digests for the same value. Another case checks that a non-ASCII value is hashed as UTF-8.
- **`subkey`**: HKDF-SHA256 with an empty salt, the given `info` and 32 bytes out (hex `key`). Cases cover `pseudonym/v1/log`, `pii`, `totp` and `webhook-secret`.
- **`key-label`**: the label a key stamps on its ciphertext, which is the first 16 hex characters of its HKDF subkey with `info` `key-label`. Nothing is written by an operator.
- **`decrypt`**: `stored` has the form `<label>:<iv>:<tag>:<ciphertext>` (hex) and uses AES-256-GCM. The key is the HKDF subkey of the `ring` entry whose label matches, with `info` set to `purpose` and `aad` bound. `ring` lists keys newest first. `expect` is either the plaintext or `reject`.

Decrypt cases cover:
- Success paths: pii, totp, webhook-secret, and non-ASCII UTF-8 plaintext.
- Ring lookup by stamped label rather than position.
- Rejections: wrong row in the `aad`, wrong purpose, a label missing from the ring, a `v1:`-style written label, a flipped ciphertext byte, and a truncated auth tag.

## Relationships
`log-redaction.cases.yaml` and `rate-limit-keys.cases.yaml` are sibling case files. The `log` and `rate-limit` pseudonym purposes here match those areas. The pseudonym digests here are the underlying HMAC vectors that those files' behaviors depend on. This file does not reference them.

## Notes
- `aad` is an opaque input. Each twin builds its own labels from its own storage (`<namespace>:<field path>:<owning id>`), so an `aad` in a case says nothing about a real one.
- A label is always derived from the key's fingerprint, never written by hand. A `vN`-style label must open nothing.
- A truncated tag must be refused, not accepted as a short tag.
