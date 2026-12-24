---
source: shared/cases/crypto.cases.yaml
source_sha256: be02e0d800202438636bdbc377005c533e4d6ee7291cb8e480c1edd76a314d75
context_sha256: 59c43667049aa00844e2707bba6cce5ea963cf62d2999245a9fce3724d071dc0
generated_at: 2026-12-24T23:24:13.370247+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/crypto.cases.yaml

## Purpose
Language-neutral test vectors for the crypto and secrets layer. Each implementation ("twin") must reproduce the pseudonym, subkey and label values and must open ciphertexts sealed by independent `node:crypto` code (fixed IV). No twin therefore proves itself against its own output. All keys and secrets are test-only and public.

## Key elements
All cases sit under a top-level `cases:` list. Each case has a `name` and a `kind` that sets its shape:
- **`pseudonym`**: HMAC-SHA256 under the HKDF subkey `pseudonym/v1/<purpose>`. Takes `root`, `purpose` and `value`, and expects a 64-hex `digest`. Cases cover the `log`, `rate-limit` and `idempotency` purposes, which give unrelated digests for the same value. One case checks that a non-ASCII value (`Zoë ☃`) is hashed as UTF-8 bytes.
- **`subkey`**: HKDF-SHA256 with an empty salt, the given `info`, and 32 bytes out (hex `key`). Cases cover `pseudonym/v1/log`, `pii`, `totp` and `webhook-secret`.
- **`key-label`**: the label a key stamps on its ciphertext, which is the first 16 hex characters of its HKDF subkey with `info` `key-label`. Two keys, `…pii-key-one…` and `…pii-key-two…`, give `1bc4aa731b3ec127` and `ca97222a3fc4b04e`.
- **`decrypt`**: opens `<label>:<iv>:<tag>:<ciphertext>` (hex) with AES-256-GCM. The key is the HKDF subkey of the ring entry whose label matches, `info` is the `purpose`, and the AAD is bound. `ring` lists keys newest first, and `expect` is either the plaintext or `reject`.

Positive decrypt cases:
- A pii phone number.
- A ring lookup that finds the key by label rather than position.
- A non-ASCII plaintext (`Zoë Müller`).
- A TOTP secret.
- A webhook secret.

Reject cases:
- The same ciphertext used under a different row id (AAD).
- The same ciphertext used under a different purpose.
- A label missing from the ring.
- A legacy `v1:` label.
- A flipped ciphertext byte.
- A truncated auth tag.

## Relationships
`shared/cases/rate-limit-keys.cases.yaml` is a sibling case file in the same directory. The only link visible here is the `rate-limit` pseudonym purpose, which this file covers at the crypto level.

## Notes
- `aad` is an opaque input. Each twin builds its own AAD labels from its own storage (`<namespace>:<field path>:<owning id>`), so the AAD strings here are not promises about real ones. Ciphertext never moves between twins; only the formats match.
- Key labels are derived from the key and never written by an operator.
- A truncated tag must be refused, not accepted as a short tag.
- The same `root` secret is shared by all `pseudonym` and `subkey` cases.
