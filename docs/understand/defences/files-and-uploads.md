---
type: concept
audience: [developer, architect]
---

# Files, uploads and paths

Reading or writing where you should not. Two directions, and they fail differently: **reading**
(traversal, inclusion, source exposure) is about a path built from input; **writing** (uploads) is
about bytes you accepted and then serve back from your own origin.

## The upload pipeline

Three gates in a fixed order, composed in one place so a route cannot mount half of it.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 40}}}%%
flowchart TB
    U["Multipart upload"] --> G1
    G1["Gate 1 · declared type<br/><i>3 raster formats, closed set; another type answers 415 with the accepted list</i>"] --> G2
    G2["Gate 2 · actual bytes<br/><i>magic-number sniff must agree</i>"] --> G3
    G3["Gate 3 · re-encode<br/><i>libvips decode → encode, metadata dropped</i>"] --> P
    S["Staging dir<br/><i>system temp, NOT public/</i>"] -.holds.- G1
    P["public/ · owner-salted<br/>content-hash name"]

    classDef gate fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef ok fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef hold fill:#fef3c7,stroke:#d97706,color:#111827;
    class G1,G2,G3 gate;
    class P,U ok;
    class S hold;
```

Nothing is world-reachable between "multer wrote it" and "the checks passed": staging lives under
`NODE_UPLOAD_STAGING_PATH` (system temp by default), never under `public/`.

A malformed multipart body (no boundary, cut short) answers 400, not 500: one bad request must not
drive the 5xx rate.

## What gets stored

| Attack                             | How it works                                                        | This boilerplate                                                                                                                                                                                                                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unrestricted file upload           | no type, size or name checks; a web shell, HTML, or SVG with script | Three raster formats only, and the pipeline is composed by `wrapUpload` rather than assembled per route — `infrastructure/http/middlewares/upload.ts#upload`                                                                                                                                          |
| Content-type / extension confusion | `shell.php.jpg`, `.phtml`, `.htaccess`, polyglot files              | The declared MIME decides the stored extension; the BYTES are then read and must identify as that same type, so `shell.php.jpg` and a PNG stored as `.jpg` both fail — `infrastructure/adapters/image-signatures.ts`, `upload.ts#validateUploadedImages`                                              |
| Filename injection                 | traversal or shell metacharacters in the original filename          | The client's `originalname` is discarded whole: the staged name is 16 random bytes of hex plus an extension from the closed set (`upload.ts#resolveUploadFilename`), and the served name is derived by the server alone: `<ownerId>-<24 hex of the digest>` (`image.worker.ts#contentStem`)           |
| Insecure temp files                | predictable temp names; a race to replace the file before use       | Uploads stage under `NODE_UPLOAD_STAGING_PATH`, not under `public/`, and the name is already random at that point — `upload.ts#uploadStagingPath`. Every later step builds the path again from the staging folder and the bare name (`http/uploads.ts#getFormFiles`), the form the scanner recognises |

## Where it gets stored, and where it is read from

| Attack                      | How it works                                                       | This boilerplate                                                                                                                                                                                                                                                         |
| --------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Path traversal              | `../../etc/passwd`, encoded variants, null bytes                   | No path is ever built from request input. `toPosixPath` is the one normalisation, and it is safe only because the names it sees are random hex — which is stated where it is written — `infrastructure/adapters/filesystem.ts#toPosixPath`                               |
| Local file inclusion (LFI)  | `?page=../../log` in an `include`-style loader                     | No surface: no include-style loader.                                                                                                                                                                                                                                     |
| Remote file inclusion (RFI) | `?page=http://evil/shell`                                          | No surface, same reason — and an outbound fetch that takes a URL from outside goes through the SSRF guard (only where a module fetches a URL), see [SSRF](ssrf.md).                                                                                                      |
| Zip slip                    | `../` inside an archive entry name                                 | No surface: nothing extracts an archive.                                                                                                                                                                                                                                 |
| Symlink / hardlink tricks   | an attacker-controlled path on shared storage resolved to a target | No surface: nothing follows a client-named path.                                                                                                                                                                                                                         |
| Insecure direct file access | uploads served by a guessable path                                 | Same answer as [Insecure direct file access](authorization.md#object-level-whose-row-is-it) — the served name is deterministic (`<ownerId>-<hash of the re-encoded bytes>`), so it is not guessable without that owner's id and the exact bytes, and the listing is off. |

## What the bytes do once accepted

An image is not data; it is a program for a decoder.

| Attack                    | How it works                                                          | This boilerplate                                                                                                                                                                                                                                        |
| ------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Decompression bomb        | a tiny archive or a pixel flood expands to fill disk or RAM           | `limitInputPixels` caps the DECODED pixel count at 50 M before any resize runs, which the 5 MB byte ceiling on its own does not — `infrastructure/adapters/image.ts`                                                                                    |
| XML bomb (billion laughs) | recursive entity definitions exhaust memory                           | No surface: nothing parses XML — see [XXE](injection.md#into-a-protocol-or-a-document).                                                                                                                                                                 |
| Image-processing exploits | ImageMagick / libpng / libjpeg CVEs; SVG with script or external refs | Every accepted image is decoded and re-encoded through libvips into the same format, so a payload smuggled in an ancillary chunk does not survive the round trip — `image.ts#digestImage`. SVG is refused by name, so the XML decoder is never reached. |
| Metadata leakage          | EXIF GPS, author names, revision history                              | EXIF/ICC/XMP are dropped on re-encode; orientation is baked into the pixels FIRST so the strip does not rotate the photo — `image.ts#decode`                                                                                                            |
| Malware in an upload      | a file carries a virus for whoever downloads it                       | No scanner (ASVS 5.4.3, accepted): the type allowlist, the byte sniff and the libvips re-encode stand in for one; adding a scan is a code change, since there is no hook                                                                                |
| Download filename         | a served file has no Content-Disposition name (ASVS 5.4.1)            | Images only: names are server-made (`<ownerId>-<hash>`), served inline by the operator's proxy; a download route sets one (core's account export)                                                                                                       |

## What gets served back

Serving an upload from your own origin is what turns a stored file into stored XSS. The answer is
not to sanitise the file — it is to make the response's content type un-negotiable.

| Attack                                | How it works                                                   | This boilerplate                                                                                                                                                                                                                                                                         |
| ------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stored file served with wrong headers | HTML or SVG served as `text/html` on the main origin           | SVG is refused BY NAME — it is XML that browsers execute — so `express.static`, which types by extension, can never answer `text/html` or `image/svg+xml` from an upload path — `image-signatures.ts#SUPPORTED_IMAGE_FORMATS`. `helmet()` sets `X-Content-Type-Options: nosniff` on top. |
| Directory listing                     | autoindex enabled on an upload or static directory             | `index: false` on the static mount — `app/static-assets.ts`                                                                                                                                                                                                                              |
| Backup / source exposure              | `.git/`, `.env`, `*.bak`, `*.swp`, `*.orig`, editor temp files | `dotfiles: 'ignore'` — a stray `.env` under `public/` is a 404, not a disclosure; `.dockerignore` keeps `.git`, `.env`, coverage and reports out of the image — `app/static-assets.ts`, `.dockerignore`                                                                                  |

## Bounds on the upload route itself

A dedicated, tighter rate-limit budget applies to routes that accept an image, separate from the
general burst brake — `infrastructure/http/middlewares/rate-limit.ts#uploadLimiter`. The byte
ceiling is `NODE_MAX_UPLOAD_BYTES` (5 MB), and `requestTimeout` bounds how long a client may take
to send it — see [Denial of service](denial-of-service.md#holding-a-resource).

## Stored file lifetime

An unbounded upload route isn't the only way to fill a disk — a bounded one still leaks if nothing
ever deletes what it replaces. Lifetime follows the DOCUMENT that references the file, not a
counter: three rules, applied identically to every image field (a note's cover).

```mermaid
flowchart LR
    A[New image fills a role] -->|old bytes now unreachable| B[Delete the OLD image]
    C[Container hard-deleted] -->|nothing will ever name it again| D[Delete its images]
    E[Container soft-deleted] -->|a restore needs them| F[Keep them]
```

| Attack                             | How it works                                                        | This boilerplate                                                                                                                                                                                                                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unrestricted file upload           | no type, size or name checks; a web shell, HTML, or SVG with script | Three raster formats only, and the pipeline is composed by `wrapUpload` rather than assembled per route — `infrastructure/http/middlewares/upload.ts#upload`                                                                                                                                          |
| Content-type / extension confusion | `shell.php.jpg`, `.phtml`, `.htaccess`, polyglot files              | The declared MIME decides the stored extension; the BYTES are then read and must identify as that same type, so `shell.php.jpg` and a PNG stored as `.jpg` both fail — `infrastructure/adapters/image-signatures.ts`, `upload.ts#validateUploadedImages`                                              |
| Filename injection                 | traversal or shell metacharacters in the original filename          | The client's `originalname` is discarded whole: the staged name is 16 random bytes of hex plus an extension from the closed set (`upload.ts#resolveUploadFilename`), and the served name is derived by the server alone: `<ownerId>-<24 hex of the digest>` (`image.worker.ts#contentStem`)           |
| Insecure temp files                | predictable temp names; a race to replace the file before use       | Uploads stage under `NODE_UPLOAD_STAGING_PATH`, not under `public/`, and the name is already random at that point — `upload.ts#uploadStagingPath`. Every later step builds the path again from the staging folder and the bare name (`http/uploads.ts#getFormFiles`), the form the scanner recognises |

`imageStore.remove` also refuses anything it did not write as a main image — a remote url, a path
outside the public root, or any path in a subdirectory of `images/` — which is what keeps it from
ever deleting the shared placeholder or a committed demo fixture by the same call. A crash between
the save and the unlink leaks one file; rare enough, and bounded enough by the rule above, that no
reconciliation sweep exists for it.

### A client never names a path

Deleting "the old image" is only safe if the old image is the record's own. It is, because a
request body can never name one: `imageUrl` is `null`-only on every JSON and multipart write
(`ImageRemoval` in `openapi.root.yaml`), and only the upload pipeline produces a path.

| Attack (OWASP API1, BOLA)                              | How it works                                                                         | This boilerplate                                                                                                  |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Point your cover at another note's file, then clear it | the next replace deletes "the old image", now someone else's; two requests per image | a string `imageUrl` is a `422` before any service runs; `readUploadedImage` drops a body string it is ever handed |

## Read next

- [Injection](injection.md) — the path-building half of this family
- [Client-side](client-side.md) — what a served file can do in a browser
- [Denial of service](denial-of-service.md) — bombs and storage exhaustion
- [Information disclosure](disclosure.md) — source and backup exposure
