---
source: shared/rules/images.yaml
generated_at: 2026-12-14T10:23:08.562314+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/images.yaml

## Purpose
Declares the raster image formats an upload may be, identified by magic bytes rather than the client's `Content-Type` (which is whatever the client wrote). SVG is deliberately excluded because browsers execute it as XML. It is a source file for code generation, not a runtime config.

## Key elements
- `images.thumbnailVersion` (`v1`): version tag for thumbnails. It is bumped instead of overwritten when thumbnail quality settings change, because every thumbnail URL is `immutable, 1y`.
- `images.formats`: list of accepted formats. Each entry has:
  - `mime`: canonical MIME type.
  - `offset` / `bytes`: the signature, which must appear at that offset.
  - `alsoRequires`: extra offset/bytes markers that must also match.
  - `aliases`: other `Content-Type` spellings clients send.
  - `extension`: the extension the file is stored under, never taken from the client's filename.
  - `reencodable`: marks formats the digest job can re-encode.
- Defined formats:
  - PNG: 8-byte signature at offset 0. The trailing `\r\n\x1a\n` bytes catch transfers that mangled line endings.
  - JPEG: `ff d8 ff` at offset 0, stored as `jpg`, with alias `image/jpg`. The signature is the SOI marker plus the first byte of the next marker, because what follows varies by encoder.
  - WebP: `WEBP` at offset 8, plus `RIFF` at offset 0 via `alsoRequires`.
  - All three are `reencodable: true`.

## Relationships
- `shared/contracts/asyncapi.workers.yaml` is a graph neighbor. The file comments mention a "digest job" that re-encodes `reencodable` formats, but this file does not reference the contract directly.

## Notes
- This file is not read at boot. Per its header comments, `npm run regenerate` writes `src/infrastructure/adapters/images.generated.ts` from it, so edits have no effect until that is rerun.
- WebP needs both markers because either one alone also matches other containers.
- Do not trust `Content-Type` or the client's filename. The extension comes from this file.
- Adding a format means supplying a byte signature (plus `alsoRequires` if the signature is ambiguous) and deciding whether it is `reencodable`.
