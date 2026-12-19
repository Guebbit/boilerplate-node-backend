---
source: tests/unit/infrastructure/adapters/image-config.test.ts
source_sha256: 068f5003afaf575ad90f30c95cab68d3f5d832a82ad5f842744eb74a34e892e2
context_sha256: c46428bb599ad23e66d7c1a00358f870ceb2b2c1a584a30f38744e59c9a51bb8
generated_at: 2026-12-19T04:46:14.489373+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image-config.test.ts

## Purpose
Unit tests for the image slice's boot-time configuration check. They verify that a deployment using `NODE_MEDIA_DRIVER=s3` refuses to boot without the S3 endpoint and credentials, and that the `local` driver (the default) requires nothing.

## Key elements
- `missing(environment)`: local helper. It calls `imageConfig.slice.inspect({ NODE_ENV: 'production', ...environment })` and returns the `.presence` result, which is the names of the variables a boot would refuse.
- Test cases in `describe('image config: the media driver')`:
  - **No driver set:** nothing is missing, and `imageConfig().NODE_MEDIA_DRIVER` is `'local'`.
  - **`s3` driver:** `missing` reports `NODE_MEDIA_S3_ENDPOINT`, `NODE_MEDIA_S3_ACCESS_KEY_ID` and `NODE_MEDIA_S3_SECRET_ACCESS_KEY`, in that order.
  - **Selector normalization:** `' S3 '` is trimmed and case-folded, so it still yields 3 missing variables.
  - **Complete s3 set:** endpoint, access key ID and secret access key together leave nothing missing.
  - **Invalid driver:** `NODE_MEDIA_DRIVER: 'ftp'` produces exactly one entry in `.invalid`.
  - **Defaults:** `NODE_MEDIA_S3_BUCKET` defaults to `'media'` and `NODE_MEDIA_S3_REGION` to `'garage'`.

## Relationships
- Imports `imageConfig` from `@infrastructure/adapters/config` (`src/infrastructure/adapters/config.ts`), the only module under test. The tests exercise the resolved values and defaults it returns when called, and its boot check, which reports missing required variables (`presence`) and rejected values (`invalid`).

## Notes
- `missing` forces `NODE_ENV: 'production'`. The presence checks are therefore run under production, not under the default environment.
- The invalid-driver test omits `NODE_ENV`, unlike `missing`.
- The tests pass explicit environment objects to the boot check, so they don't depend on `process.env`. The defaults test calls `imageConfig()` directly.
