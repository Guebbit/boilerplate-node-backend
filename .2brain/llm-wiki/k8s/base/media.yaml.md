---
source: k8s/base/media.yaml
source_sha256: 923c0bd7941590f35ab36ee2369ac3ea1fab9660f4d61b33ac55d321b65e0eca
context_sha256: 0a893ec893e0a61483ca9f4c1995c81444d7e951b966d4e4076f2c35bfcf8140
generated_at: 2026-12-24T23:16:27.596310+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/media.yaml

## Purpose
Defines the in-cluster media store: a single-node Garage (S3-compatible) StatefulSet plus a ClusterIP Service. It holds every promoted image, so images no longer live on the `data` claim and any number of app replicas can share them. It is the Kubernetes counterpart of Compose's `media` service (`compose.production.yaml`).

## Key elements
- **StatefulSet `media`** (1 replica, `serviceName: media`): runs one `garage` container, a pinned `docker.io/dxflrs/garage:v2.5.0` image (by digest), with args `/garage server --single-node --default-bucket`.
  - `--single-node --default-bucket` lays out the cluster and creates the `media` bucket and its one key on first start, so no init Job exists.
  - **Env:** `GARAGE_DEFAULT_BUCKET=media` and `GARAGE_DEFAULT_ACCESS_KEY` (a literal key id, not a secret).
  - **Secrets:** `GARAGE_DEFAULT_SECRET_KEY` comes from `app-secrets` key `media_secret_key`. `GARAGE_RPC_SECRET` comes from `media-secrets` key `rpc_secret`.
  - **Ports:** `s3` 3900 and `web` 3902.
  - **Resources:** requests 50m CPU and 128Mi memory, with a 512Mi memory limit.
  - **Readiness probe:** `exec /garage status`, because the image has no shell or curl.
  - **Mounts:** the `garage-config` ConfigMap's `garage.toml` at `/etc/garage.toml` (read-only), and the `data` volume at `/var/lib/garage`.
- **volumeClaimTemplate `data`**: 2Gi, ReadWriteOnce.
- **Service `media`** (ClusterIP): exposes `s3` 3900 and `web` 3902, targeting the container's named ports.

## Relationships
- **Writers on the S3 port (3900):** the app, workers and cron pods. These are presumably `k8s/base/app.yaml` and `k8s/base/cron.yaml`. The key id is the same one the app's configuration names, and the secret key comes from `app-secrets`.
- **Gateway reader on the web port (3902):** the Gateway serves `/images/*` from here. The route is presumably defined in `k8s/components/gateway/httproute.yaml`.
- **Network policies:** access to these ports is presumably governed by `k8s/base/networkpolicy.yaml` and `k8s/components/gateway/networkpolicy.yaml`.
- **`scripts/db/sync-media.ts`:** `setup` uses it to carry the fixture images in. `setup` also switches the bucket's website on.
- **`k8s/base/kustomization.yaml`:** includes this file in the base. The `garage-config`, `app-secrets` and `media-secrets` objects must come from elsewhere, since they are not defined here.

## Notes
- The pod runs as non-root uid/gid 1000, matching the app's `node` uid. `fsGroup` makes the claim writable, the root filesystem is read-only, all capabilities are dropped, and no service-account token is mounted.
- Garage accepts the secret key and RPC secret only as values (no `_FILE` form). The manifest therefore references Secret keys and never holds the values.
- The RPC secret has its own Secret (`media-secrets`) because only this pod needs it.
- A single replica with an RWO claim means one node and no redundancy.
