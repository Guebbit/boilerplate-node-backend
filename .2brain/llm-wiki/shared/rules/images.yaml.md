---
source: shared/rules/images.yaml
generated_at: 2026-12-19T06:10:40.697705+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/images.yaml

## Purpose
Declares which raster image formats an upload may be, identified by their leading bytes (magic numbers) rather than the client-supplied `Content-Type`, which is whatever the client wrote. Only raster formats are listed; SVG is excluded because it is XML that browsers execute.

## Key elements
- `images.thumbnailVersion` (`v1`): a version label for thumbnails. It is bumped, not overwritten in place, when thumbnail quality settings change, because every thumbnail URL is served `immutable, 1y`.
- `images.formats`: the list of accepted formats. Each entry has:
  - `mime`: the canonical MIME type.
  - `aliases` (optional): other `Content-Type` spellings clients send.
  - `offset` and `bytes`: the byte signature that must appear at that offset.
  - `alsoRequires` (optional): extra offset/bytes markers that must also match.
  - `extension`: the extension the file is stored under. It is never taken from the client's filename.
  - `reencodable`: marks a format the digest job can re-encode.
- Defined formats:
  - `image/png`: 8-byte signature at offset 0. The trailing bytes catch transfers that mangled line endings. Extension `png`.
  - `image/jpeg`: alias `image/jpg`. Matches `FF D8 FF` (SOI plus the first byte of the next marker) at offset 0. Extension `jpg`.
  - `image/webp`: `WEBP` at offset 8, plus `RIFF` at offset 0 via `alsoRequires`. Extension `webp`.
- All three formats are `reencodable: true`.

## Relationships
- `shared/contracts/asyncapi.workers.yaml` is a graph neighbor. The `reencodable` flag refers to the digest job, which is a worker, so the two files likely cover related worker/image handling. The content here does not show the exact link.

## Notes
- Per the header comment, the file is not read at boot. `npm run regenerate` writes `src/infrastructure/adapters/images.generated.ts` from it, so edit this YAML and re-run that command rather than editing the generated file.
- WebP needs both markers. `RIFF` at 0 or `WEBP` at 8 alone also matches other containers.
- `image/jpg` is not an IANA type, but it is accepted as an alias because enough clients send it.
- Bytes are written as hex literals in YAML lists.
