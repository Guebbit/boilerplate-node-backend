---
source: src/infrastructure/adapters/remote-image.ts
source_sha256: 68658f24ad731a7e82dd1a704b8cafd83da8295bced0772a033a53c372d2de66
context_sha256: d25488e2d1184014f74c94e04c46431df7919046f6b4a826da20ce44284e64fa
generated_at: 2026-12-14T07:45:30.780627+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/remote-image.ts

## Purpose
Re-hosts a remote picture (e.g. a provider-supplied avatar). It downloads the image once, pushes it through the same quarantine and digest pipeline an upload uses, and returns the two local URLs (image and thumbnail) to persist. No third-party URL is stored, so viewers' IPs are never sent to another host on render. Failures reject. Whether a missing picture matters is left to the caller.

## Key elements
- `rehostRemoteImage(remoteUrl)` is the only export. It resolves to `undefined` when the URL is empty or missing. Otherwise it runs `download` and then `digestBytes`, and resolves to `DigestedImageUrls`.
- `download` (private) does a GET through `pinnedHttpsRequest`. It uses `AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS)` (5 s, covering resolve, connect and download). A non-200 status drains the response and throws. A 200 body is read with `readCappedBytes` and capped at `MAX_DOWNLOAD_BYTES` (5 MiB, the same as an upload's default).
- `digestBytes` (private) does the following:
  1. Writes the bytes to `<uploadStagingPath()>/<uuid>.img`, creating the directory if needed.
  2. Calls `imageStore.quarantine` on the staged file.
  3. Runs `digestQuarantinedImage`, using the quarantine key's stem as the owner salt, as the inline upload digest does.
  4. Calls `imageStore.removeQuarantined` in a `finally`.
  5. On any error, deletes the staged file with `deleteFile` and rethrows.

## Relationships
- `src/infrastructure/adapters/pinned-https.ts`: `pinnedHttpsRequest` supplies the HTTPS-only request, with DNS pinned to the validated address and no redirects followed.
- `src/infrastructure/http/read-capped-body.ts`: `readCappedBytes` enforces the byte cap on the response body.
- `src/infrastructure/http/middlewares/upload.ts`: `uploadStagingPath()` supplies the staging directory.
- `src/infrastructure/adapters/image-store.ts`: the `imageStore` object, whose `quarantine` and `removeQuarantined` methods handle the quarantine lifecycle.
- `src/infrastructure/adapters/image.worker.ts`: `digestQuarantinedImage` runs the digest, and `DigestedImageUrls` is the result type.
- `src/infrastructure/adapters/filesystem.ts`: `deleteFile` cleans up the staged file on failure.
- `tests/unit/infrastructure/adapters/remote-image.test.ts`: the unit tests for this module.

## Notes
- A 3xx response is treated as a failure, not followed.
- The staged file is removed by `deleteFile` only if an error occurs. After a successful `quarantine`, `removeQuarantined` handles cleanup of the quarantined copy.
- Docs: `docs/understand/image-processing.md#where-the-code-lives`.
