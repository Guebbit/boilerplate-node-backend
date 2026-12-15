---
source: scripts/db/sync-media.ts
source_sha256: df8f27c5698581318ae4c6c6c29ee8aa42442a9a354b9accc464d958caf10031
context_sha256: 5693094d3d4fe076b9a6fa0afca69320db8f17868375578b7e2f61fe9ecd729d
generated_at: 2026-12-14T10:05:04.379722+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/db/sync-media.ts

## Purpose
A deploy-time setup script (`npm run db:sync-media`) that makes the media bucket ready to serve. It enables the bucket's website endpoint and uploads the committed fixture images (`public/images/seed/` and `public/images/system/`) that the bucket lacks. When `NODE_MEDIA_DRIVER=s3`, `/images/*` is served from the bucket, so a fresh bucket would otherwise return 404 for seeded products and the pending placeholder. A second run only checks. It must run before `app` starts: compose's `setup` service, `k8s/base/setup.yaml`, and the development stack's `db:bootstrap`.

## Key elements
- `main()`: the script body.
  - Calls `mediaSettings()`. If it returns nothing (local driver), it logs that there is nothing to do and returns.
  - Otherwise it builds an S3 client with `createS3Client(settings)` and calls `serveBucketAsWebsite(client, settings.bucket)`.
  - It then calls `syncFixtureImages(client, bucket, imageConfig().NODE_PUBLIC_PATH)` and logs how many images were uploaded and how many were already there.
- `void runScript(undefined, main, () => Promise.resolve())`: the entry point. It passes `undefined` and a no-op cleanup because the script opens no database or cache.
- Shebang `#!/usr/bin/env tsx`, so the file can be run directly.

## Relationships
- `@infrastructure/config/dotenv`: imported for its side effect of loading environment config before anything else.
- `@infrastructure/adapters/media-bucket`: provides `serveBucketAsWebsite` and `syncFixtureImages`, which do the bucket work.
- `@infrastructure/adapters/image-store`: provides `mediaSettings` (driver and bucket settings) and `createS3Client`.
- `@infrastructure/adapters/config`: `imageConfig().NODE_PUBLIC_PATH` gives the local directory the fixtures are read from.
- `@infrastructure/adapters/logger`: reports the outcome.
- `../run-script` (`scripts/run-script.ts`): provides `runScript`, which wraps `main`.

## Notes
- This is not a `docker/crontab` job; see `run-script.ts`.
- The `no-floating-promises` lint rule is disabled on the `runScript` call because `runScript` never rejects (failure is reported via `process.exitCode`).
- The script is idempotent: existing objects are counted as skipped rather than re-uploaded.
- See `docs/understand/image-processing.md#where-the-code-lives` for the wider design.
