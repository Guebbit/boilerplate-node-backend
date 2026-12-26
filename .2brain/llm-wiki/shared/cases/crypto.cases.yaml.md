---
source: shared/cases/crypto.cases.yaml
source_sha256: be02e0d800202438636bdbc377005c533e4d6ee7291cb8e480c1edd76a314d75
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:36:15.096278+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/crypto.cases.yaml

## Purpose
Language-neutral test vectors for the project's crypto layer (pseudonyms, HKDF subkeys, key labels, and AES-256-GCM field decryption). Each "twin" implementation must open ciphertext sealed by independent `node:crypto` code (fixed IV), so no side validates itself against its own output. All keys and secrets are TEST-ONLY and public. The file's header points to `docs/understand/defences/http-and-caches.md` for background.

## Key elements
The file holds a single top-level `cases:` list. Each case has a `name` and a `kind` that selects its shape:

- **`pseudonym`** (`root`, `purpose`, `value`, `digest`): HMAC-SHA256 under the HKDF subkey `pseudonym/v1/<purpose>`. The digest is 64 hex characters. Cases cover the `log`, `rate-limit` and `idempotency` purposes, which give unrelated digests for the same value. One case shows that a non-ASCII value is hashed as its UTF-8 bytes.
- **`subkey`** (`root`, `info`, `key`): HKDF-SHA256 with an empty salt, the given `info`, and 32 bytes out (hex). Cases cover `pseudonym/v1/log`, `pii`, `totp` and `webhook-secret`.
- **`key-label`** (`key`, `label`): the label is the first 16 hex characters of the HKDF subkey of the key with `info` `key-label`. Nothing is written by an operator.
- **`decrypt`** (`ring`, `purpose`, `aad`, `stored`, `expect`):
  - `stored` is `<label>:<iv>:<tag>:<ciphertext>` in hex.
  - The cipher is AES-256-GCM under the HKDF subkey of the ring entry whose label matches, with `info` set to the purpose and the AAD bound.
  - `ring` lists keys newest first.
  - `expect` is either the plaintext or `reject`, meaning the auth tag or the key lookup must fail.

Decrypt cases cover:
- successful opens of PII, TOTP and webhook-secret values;
- a non-ASCII plaintext (`Zoë Müller`);
- ring lookup by label rather than position;
- rejections: wrong row (AAD), wrong purpose, a label the ring no longer holds, a written `v1` label, a flipped ciphertext byte, and a truncated auth tag.

## Relationships
No graph neighbors. It is pure data, and the header says it is consumed by multiple language "twins" that each run these cases against their own implementation.

## Notes
- `aad` is an opaque input here. Each twin builds its own AAD labels (`<namespace>:<field path>:<owning id>`) from its own storage, so a label in a case is not a promise about a real one. Ciphertext never moves between twins.
- Labels are fingerprints of the key, not version tags. A `vN`-style label opens nothing.
- A truncated tag must be refused, not accepted as a short tag.
- The root secret `shared-cases-root-secret-do-not-use-in-production-0001` and the `shared-cases-pii-key-*` keys are fixtures only.
