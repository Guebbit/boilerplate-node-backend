---
source: scripts/contracts/generate-upload-types.ts
source_sha256: 5d53aa46961a56ea031d8686e3a6672267ccabc759e61362c13de1535d97647c
context_sha256: 995abe628e3d862e96749604af50b6d3b1b1fd9a360101fc201022927f1ec68c
generated_at: 2026-12-24T23:31:11.443290+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-upload-types.ts

## Purpose
A `tsx` script that reads the bundled `openapi.yaml` and generates a TypeScript file exporting the accepted upload media types. The contract is the single place the list is written, and the backend's `fileFilter` and the frontend's file picker both consume the result. The output goes under the backend's `api.generated/` folder. The frontend keeps its own copy of this script.

## Key elements
- **Inputs**: `INPUT` is `<repo>/openapi.yaml`. `ROOT_CONTRACT` is `shared/contracts/openapi.root.yaml`. `OUTPUT` comes from the required `--out` flag.
- **`document`**: the parsed `openapi.yaml`, typed as the slice of `paths` → verb → `requestBody.content` that the script reads.
- **`rootTypes()`**: reads `x-image-upload-types` from the root contract. It throws if the value is missing, not an array, or empty.
- **`declared`**: a `Map` from each distinct `multipart/form-data` `encoding.imageUpload.contentType` to the `METHOD route` operations that declare it.
- **Disagreement check**: if `declared` holds more than one distinct value, the script prints each value with its operations and exits 1.
- **`accepted` / `types`**: the single declared string, or the root list joined with `, ` when no operation declares one. It is split on commas and trimmed into `types`.
- **`output`**: the generated file text. It has a "DO NOT EDIT" header, `ACCEPTED_UPLOAD_TYPES` (a `JSON.stringify`'d array `as const`), and the type `AcceptedUploadType`.

## Relationships
- `scripts/cli.ts`: provides `requiredPath('out', REPO_ROOT)`, which resolves the `--out` argument.
- `scripts/modules-on-disk.ts`: provides `REPO_ROOT`, the base for the input paths and for `--out`.
- `scripts/contracts/generated-file.ts`: provides `writeOrCheck(OUTPUT, output, 'openapi.yaml')`, which writes the file. Under `--check` it compares the output with the file on disk and exits 1 on a mismatch.

## Notes
- Usage: `tsx scripts/contracts/generate-upload-types.ts --out <path> [--check]`.
- The generated header names `npm run gen:api` as the regeneration command.
- When no upload route exists, the root's own `x-image-upload-types` is used. The infrastructure's `fileFilter` and signature table exist with or without an upload module.
- The script does all its work at module top level. Importing it runs the generation and may call `process.exit`.
