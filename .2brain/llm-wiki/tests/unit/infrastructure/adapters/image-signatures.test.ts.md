---
source: tests/unit/infrastructure/adapters/image-signatures.test.ts
source_sha256: 7cd4810bc9a2cb1e48294eb4dd35d1a10a496b88934c9df2c4062da8767fa53c
context_sha256: ff8255eb16915c88a62f7823552316d90311c8d8e3e72bd1194c0fc1f5746316
generated_at: 2026-12-14T08:57:55.690876+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image-signatures.test.ts

## Purpose
Unit tests for content-based image identification in `@infrastructure/adapters/image-signatures`. The tests cover cases where a client's declared `Content-Type` or file extension disagrees with the actual bytes, such as a script disguised as a PNG. They also pin the limits of the defence: it identifies formats and is not a malware scanner.

## Key elements
- **Fixtures `PNG`, `JPEG`, `WEBP`**: minimal header-only buffers, enough to match each signature.
- **`mockReadLengths` and the `jest.mock('node:fs/promises')` factory**: wraps `open` so each file handle's `read` records its `length` argument. This lets a test assert how many bytes were read. The variable is `mock`-prefixed because Jest requires that for out-of-scope references in hoisted factories.
- **`describe('identifyImage')`**: tests the buffer-based check.
  - Real PNG, JPEG and WebP map to their MIME types.
  - HTML, SVG-with-script, PHP, shell, plain text, and a script with `WEBP` at offset 8 are all expected to be unidentified (`toBeUndefined()`).
  - A RIFF/WAVE buffer is not accepted as WebP.
  - Buffers of 0, 1, 2, 3 and 7 bytes don't match.
  - A PNG with one corrupted byte (index 7) is rejected.
  - A valid PNG with trailing script data is still identified as `image/png`.
- **`describe('identifyImageFile')`**: tests the file-based check against temp files. The temp directory comes from `mkdtemp` in `beforeAll` and is removed in `afterAll`.
  - A real image on disk is identified.
  - The extension is ignored: a `.png` file holding a script resolves to an unidentified result (`toBeUndefined()`).
  - A missing file resolves to an unidentified result instead of throwing.
  - An empty file resolves to an unidentified result.
  - A PNG header followed by 20 MB of padding causes exactly one `read`, of at most 64 bytes.
- **`describe('ACCEPTED_UPLOAD_MIMETYPES')`**: checks the set against `ACCEPTED_UPLOAD_TYPES` from `@api/upload-types`.
  - It contains every contract type.
  - It also contains the alias `image/jpg`, which the contract doesn't list.
  - Its size is the contract length plus 1.
  - Every contract type has a sample buffer that `identifyImage` maps back to that same type.

## Relationships
- Imports `identifyImage`, `identifyImageFile` and `ACCEPTED_UPLOAD_MIMETYPES` from `src/infrastructure/adapters/image-signatures.ts`, the only module under test.
- Imports `ACCEPTED_UPLOAD_TYPES` from `@api/upload-types`, the API contract. The tests treat it as the source of which declared types are accepted, while the signature table supplies the bytes used to recognise them.

## Notes
- The header-only test asserts on the recorded read length instead of timing. A wall-clock threshold would depend on the machine, so the test checks the byte count.
- The last `ACCEPTED_UPLOAD_MIMETYPES` test has samples only for PNG, JPEG and WebP. A new contract type without a sample falls back to an empty buffer, which `identifyImage` can't identify, so that test fails until a sample is added.
- The `+ 1` size assertion encodes the single known alias (`image/jpg`). Adding another alias would break it.
