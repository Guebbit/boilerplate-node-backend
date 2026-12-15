---
source: shared/cases/crypto.cases.yaml
source_sha256: be02e0d800202438636bdbc377005c533e4d6ee7291cb8e480c1edd76a314d75
context_sha256: a0146af97a98de94a0c93e991ebe6136feb60fa50c7815591440a0fdd779c3db
generated_at: 2026-12-14T10:18:15.517867+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/crypto.cases.yaml

## Purpose
Language-neutral test vectors for the project's crypto and secrets scheme. Each implementation ("twin") loads these cases and must reproduce the digests and subkeys, and open the ciphertexts. The ciphertexts were sealed by independent `node:crypto` code with a fixed IV, so no twin proves itself against its own output. All keys and secrets are TEST-ONLY and public.

## Key elements
The top-level `cases:` list holds entries, each with a `name` and a `kind` that sets its shape:

- **`pseudonym`**: HMAC-SHA256 of `value` (UTF-8 bytes) under the HKDF subkey `pseudonym/v1/<purpose>`. Inputs are `root`, `purpose` and `value`; `digest` is 64 hex characters. Cases cover the `log`, `rate-limit` and `idempotency` purposes, which give unrelated digests, plus a non-ASCII value.
- **`subkey`**: HKDF-SHA256 with an empty salt and the given `info`, giving a 32-byte `key` in hex. Cases cover `pseudonym/v1/log`, `pii`, `totp` and `webhook-secret`.
- **`key-label`**: the label a key stamps on its ciphertext. It is the first 16 hex characters of the HKDF subkey of the key with `info` `key-label`. Nothing is written by an operator.
- **`decrypt`**: opens `stored` in the form `<label>:<iv>:<tag>:<ciphertext>` (hex) with AES-256-GCM.
  - The key is the HKDF subkey (`info` = `purpose`) of the `ring` entry whose label matches. `ring` lists keys newest first.
  - `aad` is bound to the ciphertext.
  - `expect` is either the plaintext or `reject`, meaning the auth tag or the key lookup must fail.

The decrypt cases cover:
- **Positive cases:** pii, a non-ASCII plaintext, totp and webhook-secret.
- **AAD and purpose binding:** the same ciphertext is refused under a different row or a different purpose.
- **Ring lookup:** the key is found by label, not by position.
- **Missing label:** a label the ring no longer holds is refused.
- **Old format:** a legacy `v1:` label opens nothing.
- **Tampering:** a flipped ciphertext byte is refused.
- **Truncated tag:** a short auth tag is refused, not accepted.

## Relationships
`shared/cases/authorization.cases.yaml` sits beside it in `shared/cases/`. It is a separate case file, and nothing in this file references it.

## Notes
- `aad` is an opaque input here. Each twin builds its own labels from its own storage (`<namespace>:<field path>:<owning id>`), so a label in a case says nothing about a real one. Ciphertext never moves between twins.
- Labels are derived from the keys, so a `ring` is just raw key strings.
- The `ring` is written as a flow list when it has one entry and as a block list when it has several.
