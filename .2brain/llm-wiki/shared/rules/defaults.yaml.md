---
source: shared/rules/defaults.yaml
source_sha256: 691cf5262ab61b23a3a34700627f01840a5600e8e0b215541325c4469051d6ed
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T10:22:43.167976+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/defaults.yaml

## Purpose
Holds the plain-number default values that both backends start from. Each value has a corresponding environment variable that overrides it. The number in this file is what an unset variable means. The file is not read at boot. According to its header comment, `npm run regenerate` generates a TypeScript defaults file from it.

## Key elements
All values live under a top-level `defaults:` key.

- `responseCache.devTtlMaxSeconds` (30): longest TTL a development run may request, in seconds. Env var: `NODE_REDIS_CACHE_DEV_TTL_MAX`.
- `responseCache.maxBytes` (262144): largest body the cache stores (256 KiB). Env var: `NODE_REDIS_CACHE_MAX_BYTES`.
- `idempotency.retentionHours` (24): hours a stored response stays replayable. Env var: `NODE_IDEMPOTENCY_RETENTION_HOURS`.
- `pagination.pageSize` (10): rows per page when the caller gives no limit. Env var: `NODE_SETTINGS_PAGINATION_PAGE_SIZE`.
- `images.maxInputPixels` (50000000): most pixels a decoder may open, a decompression-bomb cap. Env var: `NODE_IMAGE_MAX_INPUT_PIXELS`.
- `images.maxDimension` (2048): longest side of a stored original. Env var: `NODE_IMAGE_MAX_DIMENSION`.
- `images.thumbnailDimension` (320): longest side of a thumbnail. Env var: `NODE_IMAGE_THUMBNAIL_DIMENSION`.
- `images.quarantineRetentionHours` (24): hours a quarantined upload is left alone before it counts as abandoned. Env var: `NODE_QUARANTINE_RETENTION_HOURS`.
- `uploads.maxBytes` (5242880): largest accepted upload body (5 MiB). Env var: `NODE_MAX_UPLOAD_BYTES`.

## Relationships
No graph neighbors are listed. The file's own header comment says it is the input to the `npm run regenerate` step.

## Notes
- Editing this file changes nothing at runtime until `npm run regenerate` is run. Don't edit the generated TypeScript output by hand.
- Sizes are in bytes and retention periods are in hours, except `devTtlMaxSeconds`, which is in seconds.
- Each key's env var is named in the comment above it. Keep those comments in step with the code that reads the variables.
