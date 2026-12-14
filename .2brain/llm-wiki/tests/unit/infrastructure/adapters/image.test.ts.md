---
source: tests/unit/infrastructure/adapters/image.test.ts
source_sha256: de6c1bfa60c84c0398e39f64e84511ce01644b1588ce963d32693a6a4314e486
context_sha256: 7b954c9f7ef1ad83cfdb98a96cbf503148cb9b1c17b5553290e7cc26d7f466a6
generated_at: 2026-12-14T08:58:36.352152+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image.test.ts

## Purpose

Unit tests for the sharp-based image adapter. They run against real sharp and real encoded bytes, so they can verify what actually comes out (format, dimensions, whether EXIF survives). A mocked sharp could only confirm that something was requested. sharp is native and fast, so the tests stay at the unit level.

## Key elements

- `metadataOf(buffer)`: helper that wraps `sharp(buffer).metadata()`.
- `makeImage(format, width, height, withExif?)`: builds a solid-colour `png`, `jpeg` or `webp` fixture buffer. With `withExif` it adds EXIF (`Copyright`, `Make`).
- `describe('digestImage')` covers:
  - The output format matches the input for png, jpeg and webp, with no conversion.
  - EXIF is stripped. The test first asserts that the input does have EXIF.
  - The longest edge is capped at `NODE_IMAGE_MAX_DIMENSION` with the aspect ratio kept (400x200 with cap 50 gives 50x25).
  - Images smaller than the cap keep their resolution.
  - `NODE_IMAGE_MAX_DIMENSION` is read at call time, not import time. Two successive calls with different values give different widths.
  - Bytes that are not an image are rejected with `/unsupported image format/`.
  - Inputs over `NODE_IMAGE_MAX_INPUT_PIXELS` are rejected with `/exceeds pixel limit/`. This is the decompression-bomb guard.
- `describe('thumbnailImage')` covers:
  - The output is always WebP, whatever the source format.
  - The longest edge is capped at `NODE_IMAGE_THUMBNAIL_DIMENSION` (400x800 with cap 32 gives 16x32).
  - EXIF is stripped.
  - Non-image bytes are rejected with `/unsupported image format/`.

## Relationships

- Imports `digestImage` and `thumbnailImage` from `@infrastructure/adapters/image`, which resolves to `src/infrastructure/adapters/image.ts`. These are the functions under test.
- Uses `setEnvironment` from `@tests/environment` (`tests/support/environment.ts`) to set the `NODE_IMAGE_*` variables per test.
- Imports `sharp` directly to build fixtures and read metadata.

## Notes

- `digestImage` takes a MIME type as its second argument (`image/png`, `image/jpeg` or `image/webp`). `thumbnailImage` takes only the buffer.
- Config comes from environment variables read at call time. Tests that depend on a limit set it explicitly with `setEnvironment`.
- Some tests, such as format preservation and EXIF stripping, do not set any limits. They rely on whatever defaults the adapter and the environment helper provide.
