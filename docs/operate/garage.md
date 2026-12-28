---
type: concept
audience: [operator]
---

# Garage

[Garage](https://garagehq.deuxfleurs.fr) is a small S3-compatible object store. It is the `media` service
of both compose stacks and of `k8s/base`: the bucket that holds every promoted image.

## What it is

| Fact        | Value                                                                                    |
| ----------- | ---------------------------------------------------------------------------------------- |
| Licence     | AGPL-3.0. Run unmodified as its own container, never linked into this repository's code  |
| Pinned      | 2.5.0, the `docker.io/dxflrs/garage` image, by digest, once in `compose.yaml`            |
| Maintenance | active, from a French non-profit; a single static binary with no runtime dependencies    |
| Shape here  | one node, `replication_factor = 1`, sqlite metadata, no admin API (`docker/garage.toml`) |

## Why it was chosen

- **One node is a supported shape.** `--single-node --default-bucket` lays the cluster out and creates the
  bucket and its key on first start from the environment: no init container, no shell (the image has none).
- **A website endpoint.** `/images/*` is read by the proxy from the bucket's web port (3902 in the container), so the API never
  streams an image and every replica serves the same bytes.
- **S3 for everything else.** The app, the workers and the backup job speak plain S3; swapping Garage for any
  S3-compatible server is `NODE_MEDIA_S3_*` and nothing else.

## How it runs here

| Where                      | What                                                                                                           |
| -------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `compose.override.yaml`    | `media` with fixed development keys, behind the `edge` Caddy that takes the API's port 3000                    |
| `compose.production.yaml`  | `media` under the `bundled` profile, read-only root, web port published on `127.0.0.1:${MEDIA_WEB_PORT:-3074}` |
| `k8s/base/media.yaml`      | a `StatefulSet` and a `Service`; the Gateway route sends `/images/*` to its web port                           |
| `scripts/db/sync-media.ts` | run by `setup`: switches the bucket's website on and carries the fixture images (`seed`, `system`) in          |

## No line per visit {#no-line-per-visit}

At its normal level Garage writes one line per image opened, with the visitor's address (`X-Forwarded-For`), and nothing
here reads those lines. `compose.production.yaml` and `k8s/base/media.yaml` set `RUST_LOG=garage=warn`.

| Still written                  | Not written any more                                          |
| ------------------------------ | ------------------------------------------------------------- |
| warnings and errors            | the line per request on the web endpoint                      |
| a damaged block, a failed fix  | the web endpoint's own error line, a 5xx included             |
| an S3 API 5xx (the app's call) | a fault that was over before anybody looked: it left no trace |

**A fault that is still there:** open the broken image, and Garage's answer names the cause. That does not work when the
image breaks off half-way: Garage says nothing then, with any setting. An outside check of one image
([Gatus](./gatus.md#production-the-second-machine)) says when images stop.

## What it is used for here, and not

| Used                                                     | Not used                                  |
| -------------------------------------------------------- | ----------------------------------------- |
| One bucket, one key, the S3 API and the website endpoint | Replication, several zones, the admin API |

## External references

- [Garage: configuration reference](https://garagehq.deuxfleurs.fr/documentation/reference-manual/configuration/)
- [Garage: quick start](https://garagehq.deuxfleurs.fr/documentation/quick-start/)

## Read next

- [Image processing](../understand/image-processing.md)
- [Proxy, uploads and backups on a first deploy](./first-deploy-proxy-and-storage.md)
- [Backups](./backups.md)
