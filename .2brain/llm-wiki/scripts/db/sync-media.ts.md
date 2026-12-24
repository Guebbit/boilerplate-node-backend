---
source: scripts/db/sync-media.ts
source_sha256: df8f27c5698581318ae4c6c6c29ee8aa42442a9a354b9accc464d958caf10031
context_sha256: 65193fd6913e02e5c2a54554fbe7b3d4eb12ffe09b3d8cc6dde6e36ea92446f3
generated_at: 2026-12-24T23:21:10.489573+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/db/sync-media.ts

## Purpose
Deploy-time setup script (`npm run db:sync-media`) that makes the media bucket ready to serve. It enables the bucket's website endpoint and uploads the committed fixture images (`public/images/seed/` and `public/images/system/`) that the bucket lacks. This is needed because with `NODE_MEDIA_DRIVER=s3`, `/images/*` is served from the bucket, so a fresh bucket would return 404 for seeded products and the pending placeholder. It runs before `app` starts: in compose's `setup` service, in `k8s/base/setup.yaml`, and in the development stack's `db:bootstrap`.

## Key elements
- `main()` is the only logic in the file.
  - It calls `mediaSettings()`. If that returns nothing (local driver), it logs that there is nothing to do and returns.
  - Otherwise it creates an S3 client, calls `serveBucketAsWebsite`, then `syncFixtureImages` with `imageConfig().NODE_PUBLIC_PATH`.
  - It logs how many images were uploaded and how many were already there.
- The last line calls `runScript(undefined, main, () => Promise.resolve())`. The first argument is `undefined` and the cleanup is a no-op.

## Relationships
- `@infrastructure/adapters/media-bucket` supplies `serveBucketAsWebsite` and `syncFixtureImages`, which do the actual bucket work.
- `@infrastructure/adapters/image-store` supplies `mediaSettings` (which also decides local vs. S3) and `createS3Client`.
- `@infrastructure/adapters/config` supplies `imageConfig()`, used for `NODE_PUBLIC_PATH`.
- `@infrastructure/adapters/logger` supplies `logger`.
- `@infrastructure/config/dotenv` is imported first, for its side effect of loading environment config.
- `../run-script` supplies `runScript`, which wraps execution.
- `k8s/base/setup.yaml` runs this script as part of deployment setup. `k8s/base/media.yaml` is a related Kubernetes manifest, but this file doesn't reference it.

## Notes
- It is idempotent. A second run only checks and reports the images as skipped.
- It opens no database or cache, so the cleanup callback does nothing.
- It is not a `docker/crontab` job (see `run-script.ts`).
- `runScript` never rejects, since failure is reported through `process.exitCode`. That is why the floating-promise ESLint rule is disabled on the final line.
- Further background is in `docs/understand/image-processing.md#where-the-code-lives`.
