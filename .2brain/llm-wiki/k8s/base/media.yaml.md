---
source: k8s/base/media.yaml
source_sha256: 923c0bd7941590f35ab36ee2369ac3ea1fab9660f4d61b33ac55d321b65e0eca
context_sha256: d0ca8616a044f92ca66e1228666aec0659b18442d976aeac8cc0d79bae6b410d
generated_at: 2026-12-14T06:57:54.484105+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/media.yaml

## Purpose
Defines the media bucket: a single-node Garage (S3-compatible) store, deployed as a one-replica StatefulSet with a ClusterIP Service. It holds every promoted image, so images no longer live on the `data` claim and any number of app replicas can share them. It mirrors Compose's `media` service (`compose.production.yaml`).

## Key elements
- **StatefulSet `media`** (1 replica, `serviceName: media`)
  - Container `garage` uses a digest-pinned `docker.io/dxflrs/garage:v2.5.0` image. It runs `/garage server --single-node --default-bucket`. On first start this creates the `media` bucket and its one key, so no init Job is needed.
  - Env:
    - `GARAGE_DEFAULT_BUCKET=media`.
    - `GARAGE_DEFAULT_ACCESS_KEY` is a literal key id, which is not secret.
    - `GARAGE_DEFAULT_SECRET_KEY` comes from Secret `app-secrets`, key `media_secret_key`.
    - `GARAGE_RPC_SECRET` comes from Secret `media-secrets`, key `rpc_secret`.
  - Ports: `s3` 3900 and `web` 3902.
  - Readiness probe: exec `/garage status`, because the image has no shell or curl.
  - Resources: 50m CPU and 128Mi memory requested, with a 512Mi memory limit.
  - Mounts: ConfigMap `garage-config` (`garage.toml`) is mounted read-only at `/etc/garage.toml`. The `data` volume is mounted at `/var/lib/garage`.
  - Hardening: pod runs non-root as uid/gid/fsGroup 1000 with the `RuntimeDefault` seccomp profile and no service account token. The container has a read-only root filesystem, no privilege escalation, and all capabilities dropped.
  - `volumeClaimTemplates`: `data`, ReadWriteOnce, 2Gi.
- **Service `media`** (ClusterIP) exposes `s3` (3900) and `web` (3902), targeting the container's named ports.

## Relationships
- **Consumers.** Per the file's comments, the app, workers and cron pods write to the S3 port (3900). The Gateway reads `/images/*` from the web port (3902). This is the likely reason `k8s/components/gateway/httproute.yaml` and `k8s/components/gateway/networkpolicy.yaml` are neighbors, but their contents aren't shown here.
- **`k8s/base/app.yaml`:** the comments say the app's environment names the same access key id. The secret key is shared through `app-secrets`.
- **`k8s/base/setup.yaml`:** the comments say `setup` enables the bucket's website mode and loads the fixture images.
- **`k8s/base/networkpolicy.yaml`:** presumably governs traffic to the `media` pods.
- **`k8s/base/kustomization.yaml`:** presumably includes this file in the base.
- **ConfigMap `garage-config`** and Secrets `app-secrets` and `media-secrets` are referenced but not defined here.

## Notes
- Garage accepts the secret key and RPC secret only as plain env values (no `_FILE` form), so the manifest references them with `secretKeyRef`.
- `media-secrets` is separate from `app-secrets` because only this pod needs the RPC handshake key.
- uid 1000 matches the app's `node` uid. The Garage image has no user of its own, and `fsGroup` makes the claim writable.
- A single replica with a ReadWriteOnce claim means no redundancy.
