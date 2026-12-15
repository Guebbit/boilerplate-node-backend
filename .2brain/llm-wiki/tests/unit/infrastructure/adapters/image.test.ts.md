---
source: tests/unit/infrastructure/adapters/image.test.ts
source_sha256: de6c1bfa60c84c0398e39f64e84511ce01644b1588ce963d32693a6a4314e486
context_sha256: 7b954c9f7ef1ad83cfdb98a96cbf503148cb9b1c17b5553290e7cc26d7f466a6
generated_at: 2026-12-14T13:40:27.794599+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image.test.ts

## Purpose
Unit tests for the sharp-based image adapter. They use real sharp and real image bytes, so they check the encoded output: format, dimensions, and whether EXIF survives. A mocked sharp could only show that a call was made. sharp is native and fast, so these stay unit tests.

## Key elements
- `metadataOf(buffer)`: a small wrapper around `sharp(buffer).metadata()`.
- `makeImage(format, width, height, withExif?)`: builds a solid-colour PNG, JPEG or WebP fixture. When `withExif` is true, it adds EXIF (`Copyright` and `Make`).
- `describe('digestImage')` checks that:
  - PNG, JPEG and WebP inputs keep their format and are never converted.
  - EXIF is stripped.
  - The longest edge is capped at `NODE_IMAGE_MAX_DIMENSION`. A 400×200 image becomes 50×25 with a cap of 50.
  - Images already under the cap keep their size.
  - The cap is read on each call, not at import time.
  - Bytes that aren't an image reject with `/unsupported image format/`.
  - An input over `NODE_IMAGE_MAX_INPUT_PIXELS` rejects with `/exceeds pixel limit/`. This is the decompression-bomb guard.
- `describe('thumbnailImage')` checks that:
  - Output is always WebP, whatever the source format.
  - The longest edge is capped at `NODE_IMAGE_THUMBNAIL_DIMENSION`. A 400×800 image becomes 16×32 with a cap of 32.
  - EXIF is stripped.
  - Non-image bytes reject with `/unsupported image format/`.

## Relationships
- Tests `digestImage(buffer, mime)` and `thumbnailImage(buffer)` from `@infrastructure/adapters/image` (`src/infrastructure/adapters/image.ts`).
- Uses `setEnvironment` from `@tests/environment` (`tests/support/environment.ts`) to set the `NODE_IMAGE_*` limits for each test.

## Notes
- The tests only pass if the adapter reads its `NODE_IMAGE_*` settings on each call. The "call time, not import time" test changes the cap between two calls on the same input.
- Some tests don't set the env vars they depend on. For example, the format and EXIF tests rely on defaults or on whatever the shared test setup provides.
