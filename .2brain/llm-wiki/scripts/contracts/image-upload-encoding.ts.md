---
source: scripts/contracts/image-upload-encoding.ts
source_sha256: 7e45ee217b85157c9004127358f7d72fa7a7b0005657399751ec30c855bd7d02
context_sha256: 223d0d07fe386f338028a5403f0540ab3706ee45fd544534c12a57acd56d8b08
generated_at: 2026-12-14T07:12:31.328573+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/image-upload-encoding.ts

## Purpose
Build-time step that turns a single root-level list of accepted image upload types (`x-image-upload-types`) into per-body OpenAPI 3.1 `encoding.imageUpload.contentType` entries on every multipart request body that has an `imageUpload` part. Declaring the list once avoids hand-copied strings drifting across request bodies. The list is API surface (clients must know what to send); the byte signatures that verify uploads are server internals and live in `shared/rules/images.yaml`.

## Key elements
- `withImageUploadEncoding` (exported `Step`): reads `x-image-upload-types` from the bundled document, joins the types into one comma-separated string (the OAS 3.1 way to express several types), and sets `media.encoding.imageUpload = { contentType }` on each matching `multipart/form-data` body. Existing `encoding` entries for other parts are preserved. It then deletes the root key, since it is an instruction to the script and not part of the published contract.
- `IMAGE_PART` (`'imageUpload'`): the multipart part name that is matched and stamped.
- `isTypeList`: type guard requiring a non-empty array of non-empty strings.

## Relationships
- `./openapi-document`: supplies the `Step` type and `operationsOf`, used to iterate over all operations.
- `./openapi-bundle`: runs this step on the bundled document as part of its pipeline.
- `tests/unit/scripts/contracts/image-upload-encoding.test.ts`: unit tests for this step.

## Notes
- Throws if the root has no valid `x-image-upload-types` list. This happens even when no upload routes exist.
- Throws if at least one multipart body exists but none carries an `imageUpload` part. A build with no multipart bodies at all is fine.
- A body's schema may be inline or a `$ref` into `#/components/schemas/`. Both are resolved before checking `properties`.
- Only `multipart/form-data` content is inspected.
- Bodies whose schema lacks an `imageUpload` property are skipped silently, as long as at least one other body was stamped.
