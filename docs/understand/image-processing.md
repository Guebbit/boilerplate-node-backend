---
type: concept
audience: [developer, architect]
---

# Image processing

Every uploaded image goes through a **digest pipeline** before it is ever served: metadata (EXIF
GPS, camera serial, capture timestamp) is stripped, dimensions are capped, and the bytes are
re-encoded through [sharp](https://sharp.pixelplumbing.com/) — which is also the real content check
`validateUploadedImages`'s magic-byte read cannot be. A WebP thumbnail is produced alongside it.
Nothing reaches `public/` until both exist.

This page is the pointer to the code and the operational knobs: what the pipeline does, where each
stage lives, and which environment variables move it.

## Why quarantine

`static-assets.ts` serves `public/` with `maxAge: '1y', immutable: true` — the URL a client fetches
**is** the persisted `imageUrl`, and it can never be revalidated or cache-busted. That makes one rule
non-negotiable: **nothing that will mutate the bytes may happen after they are publicly reachable.**

So an upload lands in `NODE_QUARANTINE_PATH` first — durable (it must survive a restart while a job
is pending), but outside `NODE_PUBLIC_PATH`, so nothing unvalidated is ever fetchable. Only the
digest job promotes it.

| Path                       | Lifetime                | Durability                     | Served           |
| -------------------------- | ----------------------- | ------------------------------ | ---------------- |
| `NODE_UPLOAD_STAGING_PATH` | during the request      | ephemeral, tmp is fine         | no               |
| `NODE_QUARANTINE_PATH`     | until the job completes | **durable, outside `public/`** | no               |
| `NODE_PUBLIC_PATH`         | forever                 | durable                        | yes, `immutable` |

`NODE_QUARANTINE_PATH`'s own unset default happens to live under `tmp/`, gitignored like everything
else there — a local-dev convenience, not a contradiction of "durable": a real deployment always
overrides the variable to point at its own mounted volume instead (see
`compose.production.yaml`), and durability comes from that mount, never from the default
path's name.

## Architecture

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 55, 'rankSpacing': 65}}}%%
flowchart LR
    Upload[Multipart upload] -->|validate + quarantine| Quarantine[(Quarantine dir)]
    Quarantine -->|broker reachable| RMQ[(worker.image.digest)]
    Quarantine -->|broker configured but down| Held[(jobs collection)]
    Held --> Worker
    Quarantine -->|no broker configured| Inline[Digest inline, in the request]
    RMQ --> Worker[image.worker.ts]
    Inline --> Digest
    Worker --> Digest[digestImage + thumbnailImage]
    Digest --> Public[(Public store)]
    Digest --> Writeback[Conditional writeback]
    Writeback --> DB[(MongoDB)]

    classDef app fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef queue fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef worker fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef store fill:#ede9fe,stroke:#7c3aed,color:#111827;
    class Upload,Inline app;
    class RMQ queue;
    class Worker,Digest worker;
    class Quarantine,Public,DB,Writeback store;
```

## Which types an upload accepts

The **contract** lists them, once: the root's `x-image-upload-types` (`shared/contracts/openapi.root.yaml`)
is stamped by the bundler onto every upload body as OpenAPI 3.1's `encoding.imageUpload.contentType`.
`npm run gen:api` turns that into `api.generated/upload-types.ts` (`ACCEPTED_UPLOAD_TYPES`), which the backend's
`fileFilter` reads and the frontend's file picker reads its own generated copy.

| Fact                        | Home                                   | Why there                                          |
| --------------------------- | -------------------------------------- | -------------------------------------------------- |
| Accepted types              | the contract                           | API surface: a client must know what to send       |
| Byte signatures, extensions | `shared/rules/images.yaml`             | server internals; the twin needs them too          |
| Largest file                | `NODE_MAX_UPLOAD_BYTES`, env each side | a static number cannot know a deployment's setting |

The signature table must cover exactly the contract's types: `SIGNATURES_COVER_CONTRACT` in
`image-signatures.ts` fails `tsc` when a type has no signature, or a signature has no type.
`image/jpg` is not API surface: the table lists it as an alias so a sloppy client is still taken,
and a wrong type answers 415 with the contract's list in `details.accepted`.

## Where the code lives

| Concern                                          | File                                                                                              |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| sharp wrapper — `digestImage`/`thumbnailImage`   | `src/infrastructure/adapters/image.ts`                                                            |
| Storage — quarantine/promote/derivative/remove   | `src/infrastructure/adapters/image-store.ts` (local and S3 stores, picked by `NODE_MEDIA_DRIVER`) |
| Orphan sweep — what no document names            | `src/infrastructure/adapters/orphaned-images.ts` → `ImageStore.reapUnreferenced`                  |
| Upload middleware — quarantine + inline fallback | `src/infrastructure/http/middlewares/upload.ts` → `quarantineUploadedImages`                      |
| Shared pipeline + queue worker + inline dispatch | `src/infrastructure/adapters/image.worker.ts`                                                     |
| Queue name                                       | `src/infrastructure/adapters/queue.ts` → `IMAGE_QUEUE`                                            |
| Worker registration                              | `src/app/workers.ts`                                                                              |
| Module writeback registration                    | `src/kernel/registry.ts` → `ImageTarget`, `resolveImageTargets`                                   |
| `products` writeback                             | `src/modules/products/repository.ts` → `writebackImage`                                           |
| `users`/`account` writeback                      | `src/modules/users/repository.ts` → `writebackImage`                                              |
| `notes` writeback (the copyable template)        | `src/modules/notes/repository.ts` → `writebackImage`                                              |
| Remote avatar re-host (OAuth signup)             | `src/infrastructure/adapters/remote-image.ts` → `rehostRemoteImage`                               |
| Quarantine reaper                                | `reap:quarantine`                                                                                 |

## How it's used

### Queue reachable (the normal path)

1. `quarantineUploadedImages` quarantines the staged upload and sets `request.quarantinedImageKeys`
   — gated on `queueState() === 'ready'`, a live reachability check, not just "a broker is
   configured somewhere". A broker that's configured but down takes the fallback below, the same as
   no broker at all.
2. The controller persists the document with the pending-image placeholder
   (`imageUrl`/`thumbnailUrl`) and the quarantine key as `pendingImageKey`.
3. The module's service calls `enqueueImageDigest`, which publishes to `worker.image.digest`.
4. `handleImageDigestJob` digests, promotes both files, then writes back — **conditionally**, on
   `pendingImageKey` still matching the job's key — before clearing the quarantine file.

### No broker, or one that's unreachable (fallback)

`quarantineUploadedImages` runs the entire pipeline inline, synchronously, before the request
reaches the controller. The response carries the real `imageUrl`/`thumbnailUrl` immediately; the
placeholder and `pendingImageKey` are never touched. Same shape as `enqueueEmail` falling back to
sending inline — see `docs/understand/rabbitmq.md` — except gated on liveness rather than
configuration, for the reason above.

### The residual race, and why it's awaited

`pendingImageKey` can still end up set even though the broker is down: `queueState()` is a cached
signal, not a probe on every request, so the very first request after a broker dies (before
anything has failed against it yet) still takes the queue path. When `enqueueImageDigest`'s
`dispatchJob` call then finds the broker down, the job is held in the durable fallback queue and the
heavy worker digests it (`worker-heavy`; see [When the broker is down](./rabbitmq.md#when-the-broker-is-down)).
Only with no broker configured at all does it run the digest inline — same code, but reached from the shared `enqueueIfImagePending` helper that `users`'/`products`'
`enqueueIfPending` both call, instead of the middleware. That fallback is **awaited**, not
fire-and-forget: without it, the response can return
before the file is on disk, and if the document changes before the inline run's writeback
resolves, the conditional writeback described below "corrects" it by deleting the file the inline
run just promoted.

### Why the writeback is conditional

`pendingImageKey` is not bookkeeping — it is what makes two concurrency problems resolve
themselves instead of needing a lock:

- **A second upload racing the first job.** The writeback only applies when `pendingImageKey`
  still equals the job's key. A stale/duplicate delivery therefore matches nothing, and the worker
  unlinks the files it just promoted — safely, now that `promote`/`putDerivative` name a file from
  the RE-ENCODED bytes' own content hash rather than the quarantine key: a second upload is
  different content, lands under a different name, and this cleanup cannot touch it.
- **Two documents sharing byte-identical images.** The content hash alone is not enough: two
  different products uploading the exact same picture would land on the same filename, and one
  document's delete or replace would silently remove the other's still-live file. `contentStem`
  salts the hash with the owning document's id (`<ownerId>-<hash>`, or the quarantine key itself
  before the document exists yet), so identical bytes still get distinct files per owner.
- **The document being deleted mid-flight.** Same mechanism — no match, no orphaned write, files
  cleaned up.

It also makes `db.products.find({ pendingImageKey: { $exists: true } })` the answer to "which
records are stuck on the placeholder", with the dead-letter queue explaining why.

## The pending-image placeholder

`public/images/system/pending.png` and `public/images/system/pending-thumb.webp` are committed,
blank placeholders — override with `NODE_PENDING_IMAGE_URL` / `NODE_PENDING_THUMBNAIL_URL`. They
are a real, fetchable url for the duration of the digest job, distinct from
a record with no image at all, which has no `imageUrl` and is drawn with the frontend's own
"no image" placeholder — two different states worth telling apart.

## Clearing an image, and records with none

- **`imageUrl: null` unsets the field.** `imageUrl`, `thumbnailUrl` and `pendingImageKey` are
  removed from the document; nothing is written in their place. The old file and its thumbnail
  are deleted only after the save has landed (`applyImageWriteback` returns the old url, the
  service hands it to `imageStore.remove`).
- **A record with no image has no `imageUrl` at all** — on create as much as after a clear. Reads
  omit the field, and the frontend draws its own placeholder.
- **A provider avatar is re-hosted once, at OAuth signup** (`adapters/remote-image.ts`): downloaded
  through the SSRF guard (https only, pinned DNS, no redirect, 5 s, size-capped), digested like an
  upload, and stored locally. The provider's url is never kept, so no render sends a viewer's IP to
  that host. `rehostRemoteImage` rejects on any failure; the signup (`account/services/oauth.ts`)
  catches it, logs a warning and creates the account without an image.

## Configuration

| Variable                          | Default                             | Meaning                                                                                           |
| --------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------- |
| `NODE_QUARANTINE_PATH`            | `tmp/quarantine`                    | Where uploads wait between staging and digesting                                                  |
| `NODE_MEDIA_DRIVER`               | `local`                             | Where promoted images live: `local` (`NODE_PUBLIC_PATH/images/`) or `s3` (a bucket)               |
| `NODE_MEDIA_S3_ENDPOINT`          | —                                   | The S3 API address, e.g. `http://media:3900`. Required under `s3`                                 |
| `NODE_MEDIA_S3_BUCKET`            | `media`                             | The bucket every image key lives in                                                               |
| `NODE_MEDIA_S3_REGION`            | `garage`                            | The signing region; Garage's own name for it                                                      |
| `NODE_MEDIA_S3_ACCESS_KEY_ID`     | —                                   | Required under `s3`                                                                               |
| `NODE_MEDIA_S3_SECRET_ACCESS_KEY` | —                                   | Required under `s3`; or `NODE_MEDIA_S3_SECRET_ACCESS_KEY_FILE`                                    |
| `NODE_IMAGE_MAX_INPUT_PIXELS`     | `50_000_000`                        | Decompression-bomb guard, checked before any resize                                               |
| `NODE_IMAGE_MAX_DIMENSION`        | `2048`                              | Longest edge of a digested original                                                               |
| `NODE_IMAGE_THUMBNAIL_DIMENSION`  | `320`                               | Longest edge of a thumbnail                                                                       |
| `NODE_PENDING_IMAGE_URL`          | `/images/system/pending.png`        | Placeholder shown while a digest job is pending                                                   |
| `NODE_PENDING_THUMBNAIL_URL`      | `/images/system/pending-thumb.webp` | Placeholder thumbnail, same lifetime as the above                                                 |
| `NODE_QUARANTINE_RETENTION_HOURS` | `24`                                | Age at which `reap:quarantine` unlinks a leftover file                                            |
| `NODE_MAX_UPLOAD_BYTES`           | `5242880` (5 MB)                    | Largest file multer accepts, per file — its own default is unlimited, so this is the only ceiling |

Under `s3` the keys mirror the local layout, so `imageUrl` is `/images/<name>` either way and a row
written under one driver reads under the other. Every object is written with its `Content-Type` and
`Cache-Control: public, max-age=31536000, immutable` (a promoted name is the owner plus a hash of
the re-encoded bytes, so a url only ever names one set of bytes). Quarantine stays on local disk: an
unvalidated upload is never reachable from the bucket. A boot with `s3` and no endpoint or key
refuses to start. The sweep lists `images/` with a delimiter, so `images/seed/` and
`images/system/` are never candidates. The S3 store is checked against a real Garage by
`npm run test:storage`.

In the compose stacks the bucket is [Garage](../operate/garage.md), the `media` service, and `/images/*` is read
from its web endpoint by whatever sits in front of the API: the `edge` Caddy in development (it takes the API's
port 3000, so `imageUrl` still resolves against the same address), your own proxy in production
([the snippets](../operate/first-deploy-proxy-and-storage.md#serve-images-from-the-bucket)), the Gateway route in
Kubernetes. `scripts/db/sync-media.ts` (the `setup` step, and `db:bootstrap` in development) switches the bucket's
website on and uploads the committed fixture images (`public/images/seed/`, `public/images/system/`), skipping
what is already there: they ship in the app image, but the proxy reads the bucket.

Besides the file size, multer bounds the shape of an upload (`middlewares/upload.ts`): at most 1 file
part, 32 non-file fields of at most 100 KiB each, and 64 parts in all. Past any of them the request is
refused with the matching `LIMIT_*` code (400 for a count or a field name, 413 for a size).

## Maintenance

- **`npm run job reap:quarantine`** — deletes quarantine files older than
  `NODE_QUARANTINE_RETENTION_HOURS`. Meant to run periodically (cron, a scheduled container task);
  a normal run of the pipeline never leaves a file behind for it to find.
- **`npm run job reap:orphaned-images`** — deletes a promoted image or thumbnail no current document
  references and that is over an hour old. Scheduled nightly. Two things leave orphans: a refused
  upload whose request died before the close hook ran (a refused one is deleted by that hook, see
  below), and a repeated `npm run demo`/e2e cycle that reseeds an EPHEMERAL Mongo under files on a
  persistent `public/images/`. Reference-based rather than age-based — see the script's own
  docblock for why a promoted image cannot be swept the way quarantine is.

Under the `local` driver, the orphan sweep and every account erasure (which deletes the avatar and its
thumbnail) need the images folder mounted in the container that runs them, the same one `app` writes; without it both walk
an empty folder and report success. Under `s3` there is no such folder: they reach the bucket by `NODE_MEDIA_S3_*`.

## Who owns an upload

A refused write must not leave its image behind, and no controller should have to remember that.
The upload middleware installs a close hook: when the response ends 4xx/5xx and no write has
claimed the upload (`claimUpload`, `@infrastructure/http/uploads`), the hook deletes it. A write
that succeeds claims it. `writeWithUploadedImage` claims for the update controllers; the three
controllers that read the upload by hand (create product, create user, replace a note cover)
claim themselves. The hour of grace in the reaper covers an upload promoted but not yet saved.

## Operational notes

- **`sharp.concurrency(1)` and `sharp.cache(false)`** are set once, at import — a digest runs in every
  worker copy, so without this a host running N copies has N × sharp's own
  thread pool × libvips's own cache.
- **Alpine/musl.** The runtime image is `node:26-alpine`. `@img/sharp-linuxmusl-x64`/`-arm64` both
  exist, so `npm install` needs no compiler, but sharp's own docs flag allocator fragmentation
  under musl for long-running processes — worth a `k6` soak test before relying on it at scale.
- **Remote and default images get no thumbnail.** `thumbnailUrl` stays absent when `imageUrl` is a
  default url rather than an upload; there is nothing local to derive one from. A body can only
  clear the image (`imageUrl: null`), never name a url.
- **A dead broker logs at `error`, not `warn`.** Unlike Redis (a pure optimisation loss),
  `queue.ts`'s `unavailableLevel: 'error'` reflects that losing RabbitMQ here changes real
  behavior — every image upload starts paying the full inline digest cost — so it's worth routing
  to on-call. `onRecovered` logs the matching "reachable again" line. See
  `db.<collection>.find({ pendingImageKey: { $exists: true } })` above for the complementary,
  per-record signal.

## Read next

- [External Services](./external-services.md)
- [Request Input](./request-input.md)
