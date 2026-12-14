---
source: tests/unit/infrastructure/adapters/image-config.test.ts
generated_at: 2026-12-14T08:57:40.982429+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/image-config.test.ts

## Purpose
Unit tests for the image slice's boot check in the config adapter. They pin down that a deployment with `NODE_MEDIA_DRIVER=s3` must supply the S3 endpoint and credentials or be refused at boot, while the `local` driver (the default) requires nothing.

## Key elements
- `missing(environment)`: local helper. Calls `imageConfig.slice.inspect()` with `NODE_ENV: 'production'` merged with the given variables, and returns the `.presence` list (the names of required variables that are absent).
- Test cases in `describe('image config: the media driver')`:
  - No driver set: nothing is missing, and `imageConfig().NODE_MEDIA_DRIVER` is `'local'`.
  - `s3` driver with nothing else: missing are `NODE_MEDIA_S3_ENDPOINT`, `NODE_MEDIA_S3_ACCESS_KEY_ID` and `NODE_MEDIA_S3_SECRET_ACCESS_KEY`, in that order.
  - `' S3 '` is read as `s3` (trimmed and case-folded), so the same 3 variables are missing.
  - A complete s3 set (endpoint plus both keys) reports nothing missing.
  - `NODE_MEDIA_DRIVER: 'ftp'` yields exactly one entry in `.invalid`.
  - Defaults: `NODE_MEDIA_S3_BUCKET` is `'media'` and `NODE_MEDIA_S3_REGION` is `'garage'`.

## Relationships
- Imports `imageConfig` from `@infrastructure/adapters/config` (`src/infrastructure/adapters/config.ts`), the only module under test, and exercises it in two ways:
  - calling it, `imageConfig()`, returns the resolved values with defaults applied;
  - inspecting a given environment through the export's `slice.inspect(env)` reports `presence` and `invalid` problems.

## Notes
- The `inspect` calls take an explicit environment, so these tests don't depend on the real `process.env`. The exception is the two direct `imageConfig()` calls (the no-driver and bucket/region cases). Those read the ambient environment and so assume `NODE_MEDIA_*` is unset in the test process.
- The `missing` helper forces `NODE_ENV: 'production'`, but the `ftp` test calls `inspect` directly without it.
