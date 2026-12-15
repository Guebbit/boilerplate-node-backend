---
source: src/infrastructure/adapters/image-signatures.ts
source_sha256: b8e9e3462abca52c11675fad5eebe59a83de13a82d192d017640f4082e023688
context_sha256: 5f6667d637005f8c0580a2176678482b148db6c6176c19558a6adfe395b6fc45
generated_at: 2026-12-14T10:31:38.568929+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/image-signatures.ts

## Purpose
Identifies uploaded images by their leading bytes (magic numbers) rather than the client-supplied `Content-Type`, which is trivially spoofable. It protects against mislabelled or malicious uploads (for example, an SVG carrying script, or valid PNG bytes stored under an `.html` extension). It is deliberately dependency-free: a small signature table is easier to audit than a library like `file-type`.

## Key elements
- `SIGNATURES_COVER_CONTRACT`: a compile-time-only `true` constant typed as `SameMembers<AcceptedUploadType, SignedType>`. `tsc` fails if the signature table and the contract's accepted types diverge in either direction.
- `ACCEPTED_UPLOAD_MIMETYPES`: a `ReadonlySet<string>` of every `Content-Type` spelling a client may declare. It is the contract's `ACCEPTED_UPLOAD_TYPES` plus the aliases from the signature table (e.g. non-IANA `image/jpg`).
- `identifyImage(header)`: matches a `Buffer` of leading bytes against the format table and returns the MIME type, or `undefined`. A short buffer matches nothing.
- `identifyImageFile(filePath)`: opens the file, reads only `HEADER_LENGTH` bytes, and calls `identifyImage`. Any read or open error yields `undefined`, and the handle is always closed.
- `extensionForImage(mime)`: maps an identified MIME type to the extension the file is stored under, or `undefined` if unrecognised.
- `normaliseDeclaredImageMime(declared)`: folds a declared alias into its canonical MIME type so declared and sniffed types can be compared. Unknown values pass through unchanged, and `undefined` stays `undefined`.
- Internal (not exported):
  - `ImageFormat`: the shape of a table entry: `mime`, optional `aliases`, `offset`, `bytes`, `extension`, optional `alsoRequires`.
  - `SUPPORTED_IMAGE_FORMATS`: the signature table, taken from `imageRuleData.formats`.
  - `CANONICAL_MIME_BY_ALIAS`: a map from alias to canonical MIME type.
  - `HEADER_LENGTH`: the longest `offset + length` across all markers.
  - `hasMarker`: checks for a marker's bytes at its offset.

## Relationships
- **`src/types/same-members.ts`** (re-exported via `@types`, `src/types/index.ts`) supplies the `SameMembers` type used for the compile-time contract check.
- **`tests/unit/infrastructure/adapters/image-signatures.test.ts`** is the unit test for this module.
- **`image.worker.ts`**, **`upload.ts`** (HTTP middleware), **`scripts/contracts/asyncapi-bundles.ts`** and **`tests/unit/infrastructure/adapters/image.worker.test.ts`** are graph neighbors. Their use of these exports can't be confirmed from this file's contents, so none is asserted here.

## Notes
- Raster formats only. SVG is excluded on purpose, because accepting it means accepting script upload.
- The WebP signature needs two markers: `RIFF` at offset 0 and `WEBP` at offset 8. This is modelled with `alsoRequires`.
- Store files under `extensionForImage(...)`, never the client's `originalname`. The extension decides the `Content-Type` a static server sends.
- `identifyImageFile` returns `undefined` for both "unreadable" and "not an image". Callers can't tell the two apart.
- The format table is data, imported from a generated module and sourced from a YAML rules file per the file's comments. Adding a format means editing that data, not this file. If the contract's accepted types and the table disagree, the build fails.
