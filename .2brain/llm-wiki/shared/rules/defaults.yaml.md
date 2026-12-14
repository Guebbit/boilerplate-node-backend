---
source: shared/rules/defaults.yaml
source_sha256: 691cf5262ab61b23a3a34700627f01840a5600e8e0b215541325c4469051d6ed
context_sha256: 1fa0f2154dff3de12038c9cb3856e2492cde8694f8d7bec895b606c7611c98ea
generated_at: 2026-12-14T07:32:56.550554+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/defaults.yaml

## Purpose
Holds the plain-number defaults that both backends start from. Each value has an environment variable that overrides it, and the number in this file is what an unset variable means. The file is not read at boot. `npm run regenerate` generates a TypeScript defaults file from it.

## Key elements
All values live under the top-level `defaults:` key.

- `responseCache.devTtlMaxSeconds` (30): longest TTL a development run may ask for, in seconds. Override: `NODE_REDIS_CACHE_DEV_TTL_MAX`.
- `responseCache.maxBytes` (262144): largest body the cache stores, 256 KiB. Override: `NODE_REDIS_CACHE_MAX_BYTES`.
- `idempotency.retentionHours` (24): hours a stored response can be replayed. Override: `NODE_IDEMPOTENCY_RETENTION_HOURS`.
- `pagination.pageSize` (10): rows per page when the caller gives no limit. Override: `NODE_SETTINGS_PAGINATION_PAGE_SIZE`.
- `images.maxInputPixels` (50000000): most pixels a decoder may open, a decompression-bomb cap. Override: `NODE_IMAGE_MAX_INPUT_PIXELS`.
- `images.maxDimension` (2048): longest side of a stored original. Override: `NODE_IMAGE_MAX_DIMENSION`.
- `images.thumbnailDimension` (320): longest side of a thumbnail. Override: `NODE_IMAGE_THUMBNAIL_DIMENSION`.
- `images.quarantineRetentionHours` (24): hours a quarantined upload is left alone before it counts as abandoned. Override: `NODE_QUARANTINE_RETENTION_HOURS`.
- `uploads.maxBytes` (5242880): largest accepted upload body, 5 MiB. Override: `NODE_MAX_UPLOAD_BYTES`.

## Relationships
- `shared/rules/images.yaml` is a graph neighbor. The `images` section here (pixel cap, dimensions, quarantine retention) covers the same area. The file content does not show how the two connect.
- `shared/rules/rate-limits.yaml` is a graph neighbor. The file content does not show how the two connect.

## Notes
- Edit this YAML and regenerate. Do not hand-edit the generated TypeScript file.
- Changing a value here changes only the fallback. Any set environment variable still takes precedence.
- Byte values are written as raw integers, so the KiB and MiB figures appear only in the comments.
