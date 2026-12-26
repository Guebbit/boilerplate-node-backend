---
source: shared/rules/images.yaml
source_sha256: 987c2599d9738f06199c06ee572ccf7338a6585ca02ccf67c156a6831873d329
context_sha256: c8d97dc83577c3ea691cf09e3a01765aa63b2e1731719642b52357aed9425a8d
generated_at: 2026-12-24T23:38:58.783376+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/images.yaml

## Purpose
Declares the raster image formats an upload may be, identified by their leading bytes (magic numbers) rather than the client-supplied `Content-Type`. SVG is deliberately excluded because it is XML that browsers execute. It is a source-of-truth rules file, not read at runtime.

## Key elements
- `images.thumbnailVersion` (`v1`): version tag for generated thumbnails. It is bumped, not overwritten, when thumbnail quality settings change, because every thumbnail URL is `immutable, 1y`.
- `images.formats`: list of accepted formats. Each entry has these fields:
  - `mime`: the canonical MIME type.
  - `aliases` (optional): other `Content-Type` spellings clients send.
  - `offset` and `bytes`: the signature, which must appear at that offset.
  - `alsoRequires` (optional): extra offset and bytes markers that must also match.
  - `extension`: the extension the file is stored under, never the client's filename.
  - `reencodable`: marks formats the digest job can re-encode.
- Current formats:
  - PNG: 8-byte signature at offset 0, extension `png`.
  - JPEG: `ff d8 ff` at offset 0, alias `image/jpg`, extension `jpg`.
  - WebP: `WEBP` at offset 8, plus `RIFF` at offset 0 via `alsoRequires`, extension `webp`.
  - All three are `reencodable: true`.

## Relationships
- `shared/contracts/asyncapi.workers.yaml` is a graph neighbor. The `reencodable` flag refers to the digest job, so that contract is likely related, but nothing in this file's content links the two directly.

## Notes
- The file header says `npm run regenerate` writes `src/infrastructure/adapters/images.generated.ts` from this file. Edit this YAML and regenerate. Do not edit the generated TypeScript.
- WebP needs both markers because either alone also matches other containers: `RIFF` is shared by other RIFF formats, and `WEBP` alone is not enough.
- The PNG signature includes the trailing `\r\n\x1a\n` bytes so that transfers which mangled line endings are caught.
- The JPEG signature covers only the SOI marker plus the first byte of the next marker, because what follows varies by encoder.
- `image/jpg` is not an IANA type but is accepted because enough clients send it.
