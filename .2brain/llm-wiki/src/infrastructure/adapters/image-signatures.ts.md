---
source: src/infrastructure/adapters/image-signatures.ts
source_sha256: b8e9e3462abca52c11675fad5eebe59a83de13a82d192d017640f4082e023688
context_sha256: 5f6667d637005f8c0580a2176678482b148db6c6176c19558a6adfe395b6fc45
generated_at: 2026-12-14T07:41:08.752139+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/image-signatures.ts

## Purpose
Identifies uploaded images by their leading bytes (magic numbers) rather than the client-supplied `Content-Type`, which is trivially spoofable. It guards against stored XSS, SVG script uploads, and attacker-controlled input reaching decoders. It deliberately avoids a dependency like `file-type`, keeping the signature table small enough to audit.

## Key elements
- `SIGNATURES_COVER_CONTRACT` — compile-time assertion (`SameMembers<AcceptedUploadType, SignedType>`) that the signature table and the API contract's accepted types match in both directions. A mismatch fails `tsc`.
- `ACCEPTED_UPLOAD_MIMETYPES` — `ReadonlySet<string>` of every declared type a client may send: the contract's `ACCEPTED_UPLOAD_TYPES` plus aliases from the table (e.g. non-IANA `image/jpg`).
- `identifyImage(header)` — returns the MIME type whose signature matches a buffer's leading bytes, or `undefined`. Checks the primary marker plus any `alsoRequires` markers (WebP needs `RIFF` at 0 and `WEBP` at 8).
- `identifyImageFile(filePath)` — opens the file, reads only the first `HEADER_LENGTH` bytes, and runs `identifyImage`. Any error (including an unreadable file) returns `undefined`. The handle is always closed.
- `extensionForImage(mime)` — maps an identified MIME type to its storage extension. Derived from the type, never the client filename.
- `normaliseDeclaredImageMime(declared)` — folds an alias into its canonical MIME type, so declared and sniffed types can be compared. Unknown values pass through unchanged.
- Internal: `ImageFormat` interface, `SUPPORTED_IMAGE_FORMATS` (from `imageRuleData.formats`), `CANONICAL_MIME_BY_ALIAS`, `HEADER_LENGTH` (the largest marker offset plus length), `hasMarker`.

## Relationships
- Uses `SameMembers` from `@types` (`src/types/same-members.ts`, exported via `src/types/index.ts`) for the contract-coverage check.
- `src/infrastructure/adapters/image.worker.ts` and `src/infrastructure/http/middlewares/upload.ts` are consumers in the dependency graph. The upload middleware sits at the HTTP upload boundary, which is where the sniffing, extension and declared-type helpers apply. The exact calls are not visible in this file.
- `scripts/contracts/asyncapi-bundles.ts` is a graph neighbor, but this file shows no direct interaction with it.
- Tested by `tests/unit/infrastructure/adapters/image-signatures.test.ts`. `tests/unit/infrastructure/adapters/image.worker.test.ts` is also related.

## Notes
- Raster formats only. SVG is excluded on purpose, because it is XML that browsers execute and no sniffing makes it safe.
- The extension comes from the sniffed type, never `originalname`. Valid PNG bytes stored as `.html` would be served as `text/html` once the upload directory is served statically.
- Reading only the header avoids loading attacker-sized files into memory.
- A short read simply matches nothing.
- The signature data comes from a generated module (`imageRuleData`, sourced from `shared/rules/images.yaml`), and the accepted-type list from `@api/upload-types`. To add a format, edit the data file and the contract list. The `SIGNATURES_COVER_CONTRACT` type check fails if the two diverge.
