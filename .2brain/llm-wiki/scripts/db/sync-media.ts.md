---
source: scripts/db/sync-media.ts
source_sha256: df8f27c5698581318ae4c6c6c29ee8aa42442a9a354b9accc464d958caf10031
context_sha256: 5693094d3d4fe076b9a6fa0afca69320db8f17868375578b7e2f61fe9ecd729d
generated_at: 2026-12-14T07:15:36.939813+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/db/sync-media.ts

## Purpose
A deploy-time setup script (`npm run db:sync-media`) that makes the media bucket ready to serve. It enables the bucket's website endpoint and uploads the committed fixture images (`public/images/seed/` and `public/images/system/`) that the bucket lacks. With `NODE_MEDIA_DRIVER=s3`, `/images/*` is served from the bucket, so a fresh bucket would otherwise return 404 for seeded products and the pending placeholder. A second run only checks. It is meant to run before `app` starts: compose's `setup` service, `k8s/base/setup.yaml`, and the development stack's `db:bootstrap`.

## Key elements
- `main()`: the only logic.
  - Calls `mediaSettings()`. If it returns nothing (local driver), it logs that there is nothing to do and returns.
  - Otherwise it creates an S3 client with `createS3Client(settings)` and calls `serveBucketAsWebsite(client, settings.bucket)`.
  - It then calls `syncFixtureImages(client, bucket, imageConfig().NODE_PUBLIC_PATH)` and logs how many images were uploaded and how many were already there.
- The final line, `void runScript(undefined, main, () => Promise.resolve())`, runs `main` through the shared runner.

## Relationships
- `scripts/run-script.ts`: provides `runScript`, which wraps `main`. `runScript` never rejects, so the call is left as a floating promise.
- `src/infrastructure/adapters/media-bucket.ts`: provides `serveBucketAsWebsite` and `syncFixtureImages`, which do the bucket work.
- `src/infrastructure/adapters/image-store.ts`: provides `mediaSettings` (returns nothing for the local driver) and `createS3Client`.
- `src/infrastructure/adapters/config.ts`: `imageConfig()` supplies `NODE_PUBLIC_PATH`, the location of the fixture images.
- `src/infrastructure/adapters/logger.ts`: provides `logger`, used for status messages.
- `src/infrastructure/config/dotenv.ts`: imported first for its side effect of loading environment config.

## Notes
- `runScript` receives `undefined` and a no-op cleanup because the script opens no database or cache connection, so nothing needs closing.
- It is not a `docker/crontab` job (see `run-script.ts`).
- The `no-floating-promises` ESLint rule is disabled on the `runScript` call because `runScript` never rejects.
- Idempotent: already-present images are counted as skipped.
- Background docs: `docs/understand/image-processing.md#where-the-code-lives`.
