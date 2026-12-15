---
source: tests/unit/infrastructure/adapters/image-signatures.test.ts
source_sha256: 7cd4810bc9a2cb1e48294eb4dd35d1a10a496b88934c9df2c4062da8767fa53c
context_sha256: ff8255eb16915c88a62f7823552316d90311c8d8e3e72bd1194c0fc1f5746316
generated_at: 2026-12-14T13:39:47.374026+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image-signatures.test.ts

## Purpose
Unit tests for content-based image identification. They check that uploads are recognised by their actual bytes rather than by the client-supplied extension or `Content-Type`. The tests focus on cases where the claim and the bytes disagree: a script disguised as a PNG, and a real image that is mislabelled.

## Key elements
- **Fixtures `PNG`, `JPEG`, `WEBP`**: minimal header buffers, just enough for the signature check.
- **`describe('identifyImage')`**: tests the synchronous buffer check.
  - It identifies real PNG, JPEG and WebP buffers and returns the matching MIME type.
  - It returns nothing (asserted with `toBeUndefined`) for HTML, SVG with script, PHP, shell scripts, plain text, and a script with `WEBP` at offset 8 but no leading `RIFF`.
  - It does not mistake a WAV (`RIFF…WAVE`) for WebP, which is why signatures carry an offset.
  - It returns nothing for files shorter than the signature (0, 1, 2, 3 and 7 bytes) and for a PNG header with one corrupted byte.
  - It still identifies a valid PNG with trailing script data as `image/png`. This pins the limit of the defence: it identifies formats and is not a malware scanner.
- **`describe('identifyImageFile')`**: tests the file-path variant using real temp files. A `mkdtemp` directory is created in `beforeAll` and removed in `afterAll`.
  - It identifies a real PNG on disk.
  - It ignores the file extension.
  - A missing file resolves to no result (asserted with `toBeUndefined`) and does not throw.
  - An empty file also resolves to no result.
  - It reads only the header from a ~20 MB file.
- **`mockReadLengths` and the `jest.mock('node:fs/promises')` factory**: wrap `open` so each file handle's `read` records its `length` argument. The header-only test uses this to assert exactly one read of at most 64 bytes.
- **`describe('ACCEPTED_UPLOAD_MIMETYPES')`**: checks the exported set against `ACCEPTED_UPLOAD_TYPES` from `@api/upload-types`.
  - The set contains every contract type.
  - It also contains the `image/jpg` alias, which the contract does not list.
  - Its size is the contract length plus one.
  - Every contract type is identifiable from a sample buffer.

## Relationships
- Tests `identifyImage`, `identifyImageFile` and `ACCEPTED_UPLOAD_MIMETYPES` from `src/infrastructure/adapters/image-signatures.ts` (imported via the `@infrastructure/adapters/image-signatures` alias).
- Imports `ACCEPTED_UPLOAD_TYPES` from `@api/upload-types`, which supplies the API contract that the accepted-MIME-type tests compare against.

## Notes
- The header-read test asserts on read byte counts, not elapsed time. The test comments say a wall-clock threshold would be flaky on loaded CI runners.
- The mock variable is named `mockReadLengths` because Jest only allows hoisted factories to reference out-of-scope variables with a `mock` prefix.
- The last `ACCEPTED_UPLOAD_MIMETYPES` test only has samples for `image/png`, `image/jpeg` and `image/webp`. A new contract type without a sample falls back to an empty buffer, which is unidentifiable, so the test would fail until a sample is added.
