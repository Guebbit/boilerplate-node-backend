---
source: scripts/db/sync-media.ts
source_sha256: df8f27c5698581318ae4c6c6c29ee8aa42442a9a354b9accc464d958caf10031
context_sha256: 5693094d3d4fe076b9a6fa0afca69320db8f17868375578b7e2f61fe9ecd729d
generated_at: 2026-12-29T05:05:57.580843+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/db/sync-media.ts

## Purpose
Deploy-time setup script (`npm run db:sync-media`) that makes the media bucket ready to serve. It enables the bucket's website endpoint and uploads the committed fixture images (`public/images/seed/` and `public/images/system/`) that the bucket lacks. This is needed because with `NODE_MEDIA_DRIVER=s3`, `/images/*` is served from the bucket, so a fresh bucket would return 404 for seeded products and the pending placeholder. It runs before `app` starts: in compose's `setup` service, `k8s/base/setup.yaml`, and the development stack's `db:bootstrap`.

## Key elements
- `main()`: the script body.
  - Calls `mediaSettings()`. If it returns nothing (local driver), it logs that there is nothing to do and returns.
  - Otherwise it creates an S3 client with `createS3Client(settings)` and calls `serveBucketAsWebsite(client, settings.bucket)`.
  - It then calls `syncFixtureImages(client, settings.bucket, imageConfig().NODE_PUBLIC_PATH)`.
  - It logs how many fixture images were uploaded and how many were already there.
- `void runScript(undefined, main, () => Promise.resolve())`: the entry point. It passes no resource and a no-op cleanup.

## Relationships
- `scripts/run-script.ts`: provides `runScript`, which wraps `main`. Per the file's comment, `runScript` never rejects and reports failure via `process.exitCode`.
- `src/infrastructure/config/dotenv.ts`: imported for its side effect, which loads environment configuration before anything else runs.
- `src/infrastructure/adapters/media-bucket.ts`: provides `serveBucketAsWebsite` and `syncFixtureImages`, which do the bucket work.
- `src/infrastructure/adapters/image-store.ts`: provides `mediaSettings` (driver and bucket settings) and `createS3Client`.
- `src/infrastructure/adapters/config.ts`: `imageConfig().NODE_PUBLIC_PATH` gives the local public directory that holds the fixtures.
- `src/infrastructure/adapters/logger.ts`: `logger` reports the outcome.

## Notes
- Idempotent: a second run only checks and uploads nothing new.
- It opens no database or cache, so the cleanup callback is a no-op.
- It is not a `docker/crontab` job.
- The `no-floating-promises` ESLint rule is disabled on the `runScript` call because `runScript` never rejects.
