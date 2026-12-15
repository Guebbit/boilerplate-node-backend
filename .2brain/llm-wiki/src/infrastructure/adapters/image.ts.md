---
source: src/infrastructure/adapters/image.ts
source_sha256: ceca05e9c79264a999377ba524371255765e3c6d48b41343795dee596a54f37c
context_sha256: b896a80000bcf3622d0e1f6985ddaee963bd105f0249c0a3fc65f40fdbd2b347
generated_at: 2026-12-14T10:32:19.545093+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/image.ts

## Purpose
A thin wrapper around `sharp` that provides two pure `Buffer → Buffer` image transforms: `digestImage` (sanitise and re-encode an upload) and `thumbnailImage` (make a WebP thumbnail). All sharp-specific code is kept in this file, so replacing the library means rewriting these two functions and nothing else.

## Key elements
- `ReencodableImageMime` (type): the MIME types `digestImage` accepts. It is derived from the `reencodable: true` entries of `imageRuleData.formats`, which come from `shared/rules/images.yaml`. The switch in `reencode` handles `image/png`, `image/jpeg` and `image/webp`.
- `sharp.concurrency(1)` and `sharp.cache(false)`: module-level side effects that run on import. They limit libvips to one thread per process and disable its operation cache.
- `decode(input)` (private): calls `sharp(input, { limitInputPixels })` and then `.rotate()`. The pixel limit comes from `imageConfig().NODE_IMAGE_MAX_INPUT_PIXELS`. `rotate()` applies the EXIF orientation to the pixels before metadata is dropped.
- `reencode(pipeline, mime)` (private): a `switch` over the closed `ReencodableImageMime` union that calls `.png()`, `.jpeg()` or `.webp()`. A new format added to the union without a matching case fails to compile.
- `digestImage(input, mime)`: decodes, resizes to fit within `NODE_IMAGE_MAX_DIMENSION` (`fit: 'inside'`, `withoutEnlargement: true`), re-encodes into the same format it was given, and returns a `Promise<Buffer>`. EXIF/ICC/XMP metadata is dropped because sharp omits it by default.
- `thumbnailImage(input)`: decodes, resizes to fit within `NODE_IMAGE_THUMBNAIL_DIMENSION` using the same fit options, and always outputs WebP.

## Relationships
- `config.ts`: supplies `imageConfig()`, which provides `NODE_IMAGE_MAX_INPUT_PIXELS`, `NODE_IMAGE_MAX_DIMENSION` and `NODE_IMAGE_THUMBNAIL_DIMENSION`. These are read at call time.
- `package.json`: declares the `sharp` dependency.
- `image-store.ts` and `image.worker.ts`: neighbors in the dependency graph. The file's comments mention a "worker copy", a web copy that runs "inline" when there is no broker, and promotion from quarantine to the public store. The functions are meant to be called from these places.
- `image.test.ts` and `image.worker.test.ts` (under `tests/unit/infrastructure/adapters/`): the unit tests for this file and its worker.

## Notes
- `digestImage` never converts formats. The file extension on disk determines the `Content-Type` that `express.static` sends, so converting would reintroduce a mismatch between the bytes and the extension.
- Thumbnails are always WebP and are stored at their own key (`/images/thumbs/v1/<stem>.webp`), so they never share a URL with the original.
- Re-encoding is also a security step: a payload hidden in an ancillary PNG chunk does not survive the decode/encode round trip. `limitInputPixels` guards against decompression bombs, since sharp's default is 268 megapixels.
- Both functions throw (reject) when the input cannot be decoded or exceeds the pixel limit.
- Images smaller than the size cap are not enlarged.
- The `sharp.concurrency(1)` and `sharp.cache(false)` calls apply to the whole process as soon as this module is imported.
