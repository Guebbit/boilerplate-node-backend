---
source: src/infrastructure/adapters/image.ts
source_sha256: ceca05e9c79264a999377ba524371255765e3c6d48b41343795dee596a54f37c
context_sha256: b896a80000bcf3622d0e1f6985ddaee963bd105f0249c0a3fc65f40fdbd2b347
generated_at: 2026-12-14T07:41:46.018518+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/image.ts

## Purpose
A thin wrapper around `sharp` that exposes two pure `Buffer → Buffer` image transforms: `digestImage` and `thumbnailImage`. It keeps all sharp-specific code in one file, so replacing the library means rewriting these two functions rather than searching the whole codebase.

## Key elements
- **`ReencodableImageMime`** (type): the MIME types of the `reencodable` entries in the generated image rule data (`imageRuleData.formats`, from `shared/rules/images.yaml`). The `reencode` switch handles `image/png`, `image/jpeg` and `image/webp`.
- **`digestImage(input, mime)`**: decodes a quarantined upload, resizes it to fit within `NODE_IMAGE_MAX_DIMENSION`, and re-encodes it in the same format it was given. It never converts formats. Metadata (EXIF/ICC/XMP) is dropped. It rejects if the input won't decode as `mime` or exceeds the pixel limit.
- **`thumbnailImage(input)`**: decodes the same input, resizes to fit within `NODE_IMAGE_THUMBNAIL_DIMENSION`, and always outputs WebP.
- **`decode` (private)**: calls `sharp(input, { limitInputPixels })` with the limit set to `NODE_IMAGE_MAX_INPUT_PIXELS`, then `.rotate()` to auto-orient from EXIF.
- **`reencode` (private)**: an exhaustive `switch` over `ReencodableImageMime` that calls `.png()`, `.jpeg()` or `.webp()`.
- **Module-level sharp setup**: `sharp.concurrency(1)` and `sharp.cache(false)`.

## Relationships
- **`config.ts`**: provides `imageConfig()`, which supplies the three `NODE_IMAGE_*` limits (max input pixels, max dimension, thumbnail dimension).
- **`image.worker.ts`** and **`image-store.ts`**: neighbors in the dependency graph. The doc comments say a digest runs in every worker copy, or inline in a web copy without a broker, and that the output is promoted to the public store. The file doesn't import either of them.
- **`package.json`**: declares the `sharp` dependency.
- **Tests**: `image.test.ts` and `image.worker.test.ts` cover this file and the worker.

## Notes
- Both transforms resize with `fit: 'inside'` and `withoutEnlargement: true`. The longest edge is capped, nothing is cropped, and smaller images keep their resolution.
- `rotate()` runs inside `decode`, before the metadata strip, so portrait photos keep their orientation once the EXIF tag is gone.
- Config is read at call time inside each function, not frozen at import.
- `digestImage` re-encodes in the declared format because the file extension on disk determines the `Content-Type`. Converting formats would recreate a mismatch between the bytes and the extension.
- Thumbnails are always WebP and are stored at their own key (`/images/thumbs/v1/<stem>.webp`), so they never share a URL with the original.
- Re-encoding is a security step as well as a size one. A payload hidden in an ancillary PNG chunk doesn't survive a decode/encode round trip.
- `sharp.concurrency(1)` and `sharp.cache(false)` are set at import time and apply to the whole process. They exist to avoid N × thread-pool usage across worker copies and to avoid holding a cache that a one-shot digest never benefits from.
