---
source: src/modules/account/tests/unit/corpus-digest.test.ts
source_sha256: 67df986ab6120a992891d367374317aa8a9d40118de66a56c08777810f08ab65
context_sha256: 0c97bc7e1dfd4f23640a0bdf08ca232a66b4eac7b46430d0faa1a9d01c2af339
generated_at: 2026-12-14T11:39:07.704145+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/corpus-digest.test.ts

## Purpose
Unit tests for `assertCorpusDigest`, which verifies that a corpus file's bytes match a pinned SHA-256 digest. The tests cover the accept path, a tampered body, and an empty body.

## Key elements
- `body`: a small `Uint8Array` fixture, the UTF-8 encoding of `"123456\npassword\n"`.
- `digest`: the real SHA-256 hex of `body`, computed with `node:crypto`. It stands in for the digest a manifest would record.
- `describe('assertCorpusDigest')` has three cases:
  - **Accepts matching bytes:** `assertCorpusDigest(body, digest, 'corpus')` does not throw.
  - **Refuses altered bytes:** the body is changed to `"123456\npassword!\n"`. The thrown message must match `corpus: SHA-256 is <64 hex>, expected <64 hex>. Refusing the corpus.` This checks that the error names the label and both digests.
  - **Refuses an empty body:** a zero-length `Uint8Array` against the same digest must throw a message matching `/Refusing the corpus/`.

## Relationships
- Imports `assertCorpusDigest` from `src/modules/account/scripts/corpus-digest.ts`, the only unit under test. The call shape is `(bytes, expectedDigest, label)`.

## Notes
- The error assertions are regex matches, not exact strings. They pin the message format (`<label>: SHA-256 is …, expected …. Refusing the corpus.`) but not the specific digest values.
- `describe`, `it` and `expect` are used without imports, so they are presumably test-runner globals.
