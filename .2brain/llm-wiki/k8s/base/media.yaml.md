---
source: k8s/base/media.yaml
source_sha256: 923c0bd7941590f35ab36ee2369ac3ea1fab9660f4d61b33ac55d321b65e0eca
context_sha256: d0ca8616a044f92ca66e1228666aec0659b18442d976aeac8cc0d79bae6b410d
generated_at: 2026-12-14T09:46:05.016583+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/media.yaml

## Purpose
Defines the media bucket: a single-node Garage (S3-compatible) StatefulSet plus a ClusterIP Service. It holds every promoted image, so images no longer live on the `data` claim and any number of app replicas can share them. Compose's `media` service (compose.production.yaml) is the equivalent.

## Key elements
- **StatefulSet `media`** (1 replica, `serviceName: media`): runs the `garage` container from `docker.io/dxflrs/garage:v2.5.0`, pinned by digest.
  - Args `/garage server --single-node --default-bucket` lay out the cluster and create the `media` bucket and its single key on first start. There is no init Job.
  - Env: `GARAGE_DEFAULT_BUCKET=media`, and `GARAGE_DEFAULT_ACCESS_KEY` as a plain value (the key id is not a secret).
  - `GARAGE_DEFAULT_SECRET_KEY` comes from Secret `app-secrets` (key `media_secret_key`).
  - `GARAGE_RPC_SECRET` comes from Secret `media-secrets` (key `rpc_secret`).
  - Ports: `s3` 3900 and `web` 3902.
  - Readiness probe: `exec /garage status`, because the image has no shell or curl.
  - Mounts: ConfigMap `garage-config` at `/etc/garage.toml` (subPath `garage.toml`, read-only), and the `data` volume at `/var/lib/garage`.
  - Resources: requests of 50m CPU and 128Mi memory, and a 512Mi memory limit.
  - `volumeClaimTemplates`: `data`, 2Gi, ReadWriteOnce.
- **Service `media`** (ClusterIP): exposes `s3` 3900 and `web` 3902, mapped to the container's named ports.

## Relationships
- `k8s/base/app.yaml`: per the header comment, the app, workers and cron pods write to the S3 port (3900). The access key id in the env is the same one the app side names, and the secret key comes from the `app-secrets` Secret.
- `k8s/components/gateway/httproute.yaml`: per the header comment, the Gateway reads `/images/*` from the web port (3902).
- `k8s/base/setup.yaml`: per the header comment, `setup` switches the bucket's website mode on and carries the fixture images in.
- `garage-config`, `app-secrets` and `media-secrets` are referenced but not defined here. They must come from elsewhere in the kustomization.
- `k8s/base/networkpolicy.yaml` and `k8s/components/gateway/networkpolicy.yaml` are the neighbors that presumably control which pods can reach ports 3900 and 3902. This file defines no policy itself.
- `k8s/base/kustomization.yaml` is where this file is included.

## Notes
- The pod runs as non-root uid/gid 1000 (matching the app's `node` uid). `fsGroup: 1000` makes the claim writable, the root filesystem is read-only, all capabilities are dropped, and the service account token is not mounted.
- Garage accepts the secret values only as env values, with no `_FILE` form. The manifest therefore references Secret keys and never contains the values.
- The RPC secret has its own Secret (`media-secrets`) because only this pod needs it.
