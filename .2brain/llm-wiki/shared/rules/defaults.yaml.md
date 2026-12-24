---
source: shared/rules/defaults.yaml
source_sha256: 691cf5262ab61b23a3a34700627f01840a5600e8e0b215541325c4469051d6ed
context_sha256: 77926a1c026ee9650ef3ae1184efc1855168e8ab45114392840a7d8f8eac7592
generated_at: 2026-12-24T23:27:50.366137+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/defaults.yaml

## Purpose
Holds the plain-number defaults that both backends start from. Each value has a matching environment variable that overrides it, and the number in this file is what an unset variable means. The file is not read at boot: `npm run regenerate` generates a TypeScript defaults file from it.

## Key elements
All values sit under a top-level `defaults:` key, grouped by area:

- **responseCache**
  - `devTtlMaxSeconds: 30` is the longest TTL a development run may ask for (`NODE_REDIS_CACHE_DEV_TTL_MAX`).
  - `maxBytes: 262144` is the largest body the cache stores, 256 KiB (`NODE_REDIS_CACHE_MAX_BYTES`).
- **idempotency**
  - `retentionHours: 24` is how long a stored response can be replayed (`NODE_IDEMPOTENCY_RETENTION_HOURS`).
- **pagination**
  - `pageSize: 10` is the number of rows per page when the caller gives no limit (`NODE_SETTINGS_PAGINATION_PAGE_SIZE`).
- **images**
  - `maxInputPixels: 50000000` is the most pixels a decoder may open, a decompression-bomb cap (`NODE_IMAGE_MAX_INPUT_PIXELS`).
  - `maxDimension: 2048` is the longest side of a stored original (`NODE_IMAGE_MAX_DIMENSION`).
  - `thumbnailDimension: 320` is the longest side of a thumbnail (`NODE_IMAGE_THUMBNAIL_DIMENSION`).
  - `quarantineRetentionHours: 24` is how long a quarantined upload is left alone before it counts as abandoned (`NODE_QUARANTINE_RETENTION_HOURS`).
- **uploads**
  - `maxBytes: 5242880` is the largest accepted upload body, 5 MiB (`NODE_MAX_UPLOAD_BYTES`).

## Relationships
- `shared/rules/images.yaml` is a sibling rules file. The `images` group here sets image limits (pixel cap, dimensions, quarantine retention). The exact link between the two is not shown in this file.

## Notes
- Editing this file changes nothing at runtime until `npm run regenerate` is run. The generated TypeScript output should not be edited by hand.
- The comments name the environment variable for each value. Keep them in step with the code if a variable is renamed.
- Byte values are written as raw integers (`262144`, `5242880`), with the human-readable size only in the comments.
