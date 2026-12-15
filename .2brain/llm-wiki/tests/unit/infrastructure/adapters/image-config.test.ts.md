---
source: tests/unit/infrastructure/adapters/image-config.test.ts
source_sha256: 068f5003afaf575ad90f30c95cab68d3f5d832a82ad5f842744eb74a34e892e2
context_sha256: c46428bb599ad23e66d7c1a00358f870ceb2b2c1a584a30f38744e59c9a51bb8
generated_at: 2026-12-14T13:39:32.458989+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image-config.test.ts

## Purpose
Unit tests for the image slice's boot-time configuration check. They verify that a deployment with `NODE_MEDIA_DRIVER=s3` refuses to boot without the S3 endpoint and credentials, and that the `local` driver (the default) requires nothing.

## Key elements
- `missing(environment)` — local helper. It calls `imageConfig.slice.inspect({ NODE_ENV: 'production', ...environment })` and returns its `.presence` list, which holds the names of the variables a boot would refuse.
- Tests in the `image config: the media driver` suite:
  - **Default driver:** with no driver set, nothing is missing and `imageConfig().NODE_MEDIA_DRIVER` is `'local'`.
  - **s3 driver:** `NODE_MEDIA_DRIVER=s3` reports `NODE_MEDIA_S3_ENDPOINT`, `NODE_MEDIA_S3_ACCESS_KEY_ID` and `NODE_MEDIA_S3_SECRET_ACCESS_KEY`, in that order.
  - **Selector parsing:** `' S3 '` is read as `s3`, so it is trimmed and case-folded, and it still reports 3 missing variables.
  - **Complete s3 set:** supplying the endpoint and both keys leaves nothing missing.
  - **Invalid driver:** `'ftp'` produces exactly one entry in `.invalid`.
  - **Bucket and region defaults:** `NODE_MEDIA_S3_BUCKET` defaults to `'media'` and `NODE_MEDIA_S3_REGION` to `'garage'`.

## Relationships
- Imports `imageConfig` from `@infrastructure/adapters/config` (`src/infrastructure/adapters/config.ts`), the only module under test. All assertions go through this single import.

## Notes
- `missing` sets `NODE_ENV: 'production'` on every inspection. The "neither driver" test calls `inspect` without it and checks only `.invalid`.
- The bucket and region defaults are read from `imageConfig()` without a custom environment, so that test depends on the process environment not overriding them.
