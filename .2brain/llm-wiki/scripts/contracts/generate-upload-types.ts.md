---
source: scripts/contracts/generate-upload-types.ts
source_sha256: 5d53aa46961a56ea031d8686e3a6672267ccabc759e61362c13de1535d97647c
context_sha256: 995abe628e3d862e96749604af50b6d3b1b1fd9a360101fc201022927f1ec68c
generated_at: 2026-12-14T07:12:17.030842+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-upload-types.ts

## Purpose
A `tsx` script that reads the bundled `openapi.yaml` and generates a TypeScript file exporting the accepted upload media types. Both the backend's `fileFilter` and the frontend's file picker read the generated file, so the contract is the single place the list is written. The script writes under `api.generated/` beside the backend's other generated contract files. The frontend keeps its own copy of the script, which writes under its `contracts/` folder.

## Key elements
- **`INPUT`**: the bundled `openapi.yaml` at the repo root.
- **`ROOT_CONTRACT`**: `shared/contracts/openapi.root.yaml`, the source of the root-level `x-image-upload-types` list.
- **`OUTPUT`**: the target path, taken from the required `--out` argument via `requiredPath('out', REPO_ROOT)`.
- **`rootTypes()`**: parses the root contract and returns its `x-image-upload-types` array. It throws if the array is missing or empty.
- **`declared`**: a `Map` from each distinct `encoding.imageUpload.contentType` found under `multipart/form-data` request bodies to the `METHOD route` operations that declare it.
- **`accepted` / `types`**: the chosen comma-separated string, split and trimmed into an array.
- **`output`**: the generated source text. It exports `ACCEPTED_UPLOAD_TYPES` (a `as const` array) and the `AcceptedUploadType` union type.

## Relationships
- `scripts/cli.ts`: supplies `requiredPath`, which resolves the `--out` argument.
- `scripts/contracts/generated-file.ts`: supplies `writeOrCheck`. It writes the file, or under `--check` compares it with what is on disk and exits 1 on a mismatch.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, the base for resolving the input, root contract and output paths.

## Notes
- The script refuses a contract whose upload bodies disagree. If more than one distinct contentType is declared, it prints each type with its operations to stderr and exits 1, so there is one list for the whole API.
- If no operation declares an upload body (no module serves an upload), it falls back to the root's `x-image-upload-types`, joined with `", "` the way the bundler joins it. The `fileFilter` and signature table exist with or without a module.
- Only the `multipart/form-data` content type's `imageUpload` encoding is read.
- The script runs its logic at module top level, so importing it has side effects.
- The generated file's header says it comes from `npm run gen:api` and must not be edited by hand.
- Usage: `tsx scripts/contracts/generate-upload-types.ts --out <path> [--check]`.
