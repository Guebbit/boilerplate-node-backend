---
source: src/infrastructure/adapters/remote-image.ts
source_sha256: 68658f24ad731a7e82dd1a704b8cafd83da8295bced0772a033a53c372d2de66
context_sha256: 54927122c40ececee97528f24d21d3e0d59bcfc24cb3a116708574fc06378f00
generated_at: 2026-12-14T10:36:04.591477+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/remote-image.ts

## Purpose
Re-hosts a remote picture (e.g. a provider-supplied avatar): downloads it once, runs it through the same digest pipeline an upload uses, and returns the two local URLs to persist. No third-party URL is stored, so viewers' IPs are not sent to another host on each render. Failures reject; whether a missing picture matters is left to the caller.

## Key elements
- `rehostRemoteImage(remoteUrl)` — the only export. Resolves `undefined` when `remoteUrl` is falsy. Otherwise it downloads the image and digests it, resolving to `DigestedImageUrls` (local image and thumbnail URLs).
- `download(rawUrl)` (internal) — GETs through `pinnedHttpsRequest`. It is https only, DNS is pinned to the validated address, and redirects are not followed, so a 3xx counts as a failure. A non-200 status throws, and the body is read with `readCappedBytes`.
- `digestBytes(bytes)` (internal) — writes the bytes to a UUID-named `.img` file in the upload staging directory, quarantines it via `imageStore.quarantine`, then calls `digestQuarantinedImage`. The quarantined copy is removed afterwards in a `finally`. If anything fails, the staged file is deleted and the original error is rethrown.
- `DOWNLOAD_TIMEOUT_MS` (5000) — one `AbortSignal.timeout` covers resolving, connecting and downloading.
- `MAX_DOWNLOAD_BYTES` (5 MiB) — hard cap on downloaded bytes, matching an upload's default.

## Relationships
- `src/infrastructure/adapters/pinned-https.ts` — supplies `pinnedHttpsRequest`, which does the URL guard, DNS pinning and request.
- `src/infrastructure/http/read-capped-body.ts` — supplies `readCappedBytes`, which enforces the byte cap.
- `src/infrastructure/http/middlewares/upload.ts` — supplies `uploadStagingPath()`, the staging directory.
- `src/infrastructure/adapters/image-store.ts` — supplies `imageStore`, whose `quarantine` and `removeQuarantined` methods handle the quarantine lifecycle.
- `src/infrastructure/adapters/image.worker.ts` — supplies `digestQuarantinedImage` and the `DigestedImageUrls` type.
- `src/infrastructure/adapters/filesystem.ts` — `deleteFile` cleans up the staged file on failure.
- `src/modules/account/services/oauth.ts` — a neighbor in the graph. Its use of this module is not visible here, though the `rawUrl` doc comment mentions a "provider-supplied avatar url".
- `src/modules/account/tests/integration/oauth-link.test.ts` and `tests/unit/infrastructure/adapters/remote-image.test.ts` — tests that cover this file.

## Notes
- The owner salt passed to the digest is the quarantine key's stem, the same as the inline upload digest.
- The staged file is cleaned up only on failure. On success it is not deleted here, so it has presumably been consumed by `imageStore.quarantine`.
