---
source: scripts/contracts/generate-upload-types.ts
generated_at: 2026-12-19T06:03:35.801697+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-upload-types.ts

## Purpose
A `tsx` script that generates the list of accepted image upload media types from the bundled `openapi.yaml`. Each multipart `imageUpload` part declares `encoding.imageUpload.contentType`, which the bundler stamps from the root contract's `x-image-upload-types`. The backend's `fileFilter` and the frontend's file picker both read the generated file, so the contract is the only place the list is written.

## Key elements
- **`ROOT_CONTRACT`**: path to `shared/contracts/openapi.root.yaml`, the root declaration of `x-image-upload-types`.
- **`INPUT`**: path to the bundled `openapi.yaml` at the repo root.
- **`OUTPUT`**: absolute output path, taken from the required `--out` argument.
- **`document`**: the parsed `openapi.yaml`, typed as the narrow `OpenApiDocument` and `MediaType` slices.
- **`rootTypes()`**: reads `x-image-upload-types` from the root contract. It throws if the value is missing, not an array, or empty.
- **`declared`**: a `Map` from each distinct `imageUpload` contentType to the operations (`METHOD /route`) that declare it. It is filled by scanning every operation's `multipart/form-data` request body.
- **`accepted` / `types`**: the contentType string, split on commas and trimmed into an array.
- **`output`**: the generated TypeScript text. It exports `ACCEPTED_UPLOAD_TYPES` (a `const` array) and the `AcceptedUploadType` union type.

## Relationships
- `scripts/cli.ts`: supplies `requiredPath('out', REPO_ROOT)` to resolve the `--out` argument.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, which anchors the input, root contract and output paths.
- `scripts/contracts/generated-file.ts`: supplies `writeOrCheck(OUTPUT, output, 'openapi.yaml')`. It writes the file, or under `--check` compares it with what is on disk.

## Notes
- If upload bodies declare more than one distinct contentType, the script prints the disagreeing types and their operations, then exits 1. The API has one list.
- If no operation declares an upload (no module serves one), the list comes from the root contract's `x-image-upload-types`, joined with `, ` the way the bundler does. The `fileFilter` and signature table exist with or without a module.
- Usage: `tsx scripts/contracts/generate-upload-types.ts --out <path> [--check]`. `--check` writes nothing and exits 1 on a mismatch.
- The output goes beside the backend's other generated files under `api.generated/`. The frontend keeps its own copy of this script, which writes under its `contracts/` folder.
- The generated file's header says it comes from `npm run gen:api` and must not be edited by hand.
- The script runs at module top level and has side effects on import, because it reads files and may call `process.exit`.
