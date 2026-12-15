---
source: scripts/contracts/generate-upload-types.ts
generated_at: 2026-12-14T10:01:47.976420+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-upload-types.ts

## Purpose
A `tsx` script that generates a TypeScript file listing the accepted upload media types, taken from the bundled `openapi.yaml`. Each multipart `imageUpload` part declares `encoding.imageUpload.contentType`, which the bundler stamps from the root contract's `x-image-upload-types`. The backend's `fileFilter` and the frontend's file picker both read the generated file, so the contract is the only place the list is written.

## Key elements
- **`ROOT_CONTRACT`**: resolves to `shared/contracts/openapi.root.yaml`, the fallback source of the list.
- **`INPUT`**: resolves to the bundled `openapi.yaml` at the repo root.
- **`OUTPUT`**: absolute path from the required `--out` argument, via `requiredPath('out', REPO_ROOT)`.
- **`document`**: the parsed bundled contract, narrowed by an `as` cast to the `OpenApiDocument` and `MediaType` slices the script reads.
- **`rootTypes()`**: reads `x-image-upload-types` from the root contract. It throws if the value is missing, not an array, or empty.
- **`declared`**: a `Map` from each distinct `imageUpload` contentType to the `METHOD route` operations that declare it. It is filled by scanning every operation's `multipart/form-data` request body.
- **`accepted` / `types`**: the contentType string split on commas and trimmed into individual media types.
- **`output`**: the generated source. It has a "GENERATED, do not edit" header, `export const ACCEPTED_UPLOAD_TYPES = [...] as const`, and `export type AcceptedUploadType`.

## Relationships
- `scripts/cli.ts`: supplies `requiredPath`, which parses the `--out` argument.
- `scripts/contracts/generated-file.ts`: supplies `writeOrCheck(OUTPUT, output, 'openapi.yaml')`. It writes the file, or under `--check` compares it with what is on disk (the script's header says `--check` exits 1 on a mismatch).
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, the base for the contract and output paths.

## Notes
- If upload bodies declare more than one distinct contentType, the script prints the conflicting types with their operations and exits 1. The API has one list.
- If no operation declares an upload contentType, it falls back to the root contract's list, joined with `, ` and re-split. This keeps the infrastructure's `fileFilter` and signature table working in a build with no upload route.
- The script runs its logic at module top level, with no exported functions. Importing it would execute it.
- The header says the output sits beside the backend's other generated files under `api.generated/`. The frontend keeps its own copy of this script, which writes under its `contracts/` folder.
- The generated header names `npm run gen:api` as the regeneration command.
