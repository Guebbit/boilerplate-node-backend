---
source: scripts/contracts/image-upload-encoding.ts
source_sha256: 7e45ee217b85157c9004127358f7d72fa7a7b0005657399751ec30c855bd7d02
context_sha256: 223d0d07fe386f338028a5403f0540ab3706ee45fd544534c12a57acd56d8b08
generated_at: 2026-12-14T10:02:04.632482+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/image-upload-encoding.ts

## Purpose
A build step that takes the list of accepted upload content types declared once at the OpenAPI document root (`x-image-upload-types`) and writes it onto every multipart request body that has an `imageUpload` part, as `encoding.imageUpload.contentType`. This replaces hand-copied strings that could drift. The list is treated as API surface, so the contract owns it. The byte signatures that verify uploads stay server-side in `shared/rules/images.yaml`.

## Key elements
- `withImageUploadEncoding` (exported `Step`): does the stamping on the bundled document.
  - Reads `x-image-upload-types` from the root and throws if it is missing, not an array, empty, or contains empty or non-string items.
  - Joins the types into one comma-separated string, which is how OAS 3.1 expresses several accepted types.
  - Iterates all operations and looks at each `multipart/form-data` request body. A `$ref` schema is resolved through `components.schemas`.
  - If the schema has an `imageUpload` property, it merges `{ imageUpload: { contentType } }` into the body's existing `encoding`.
  - Deletes `x-image-upload-types` from the document afterward, since it is a build instruction and not part of the published contract.
- `IMAGE_PART` (private): the part name, `'imageUpload'`.
- `isTypeList` (private): type guard for a non-empty array of non-empty strings.

## Relationships
- `./openapi-document`: supplies the `Step` type and the `operationsOf` iterator used to walk operations.
- `./openapi-bundle`: runs this as one of its steps on the bundled document.
- `tests/unit/scripts/contracts/image-upload-encoding.test.ts`: unit tests for this step.

## Notes
- It throws if multipart bodies exist but none has an `imageUpload` part. A build with no multipart bodies at all is fine and stamps nothing.
- A missing root `x-image-upload-types` list is an error even when there is nothing to stamp.
- Only `$ref`s of the form `#/components/schemas/<name>` are resolved. The prefix is stripped by string replacement.
- Any existing `encoding.imageUpload` entry is replaced, while other parts' encodings are kept.
- Documentation: `docs/understand/image-processing.md#which-types-an-upload-accepts`.
