---
source: k8s/base/cache.yaml
generated_at: 2026-12-14T09:45:29.184582+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/cache.yaml

## Purpose
Kubernetes manifest for the Redis instance that backs the app's cache, rate-limit counters, and idempotency/session claims. It runs as a single, non-persistent instance in the base kustomization. Eviction is disabled because counters and single-use claims must never be dropped.

## Key elements
- **Deployment `cache`**: 1 replica with `Recreate` strategy, so the old pod stops before the new one starts. It runs one `redis` container from the `redis:8.10.3-alpine` image, pinned by digest.
- **Redis args**: `--maxmemory-policy noeviction`, `--save ""` and `--appendonly no`. Nothing is persisted, so a restart empties the data, which the app tolerates.
- **Resources**: requests of 50m CPU and 64Mi memory; limit of 256Mi memory and no CPU limit.
- **Hardening**:
  - The pod runs as non-root user and group 999, the image's `redis` user, with the `RuntimeDefault` seccomp profile.
  - It does not mount a service account token.
  - The container has a read-only root filesystem, no privilege escalation, and all capabilities dropped.
  - `/data` is an `emptyDir` volume.
- **Readiness probe**: runs `redis-cli ping` every 5 seconds.
- **Service `cache`**: `ClusterIP` on port 6379, with `targetPort` set to the named container port `redis`. It selects pods by the label `app.kubernetes.io/name: cache`.

## Relationships
- `kustomization.yaml` presumably lists this file as a resource; the file itself doesn't show this.
- `app.yaml` is the likely consumer, reaching Redis through the `cache` Service on port 6379. This file doesn't show how the app connects.
- `networkpolicy.yaml` likely restricts which pods may reach the cache pods, which carry the `app.kubernetes.io/name: cache` label. The policy's contents aren't visible here.

## Notes
- The header comment says `compose.production.yaml` runs a second Redis instance, with `noeviction` set for the same reason.
- The 256Mi memory limit combined with `noeviction` means that once Redis reaches its `maxmemory` limit it rejects writes rather than evicting keys. This file sets no `--maxmemory` value, so the container limit is the effective ceiling. The container would be OOM-killed at that limit, and a restart wipes all data.
