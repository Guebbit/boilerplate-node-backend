---
source: k8s/base/cache.yaml
generated_at: 2026-12-14T06:57:10.614127+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/cache.yaml

## Purpose
Defines the Redis instance, as a Deployment plus a ClusterIP Service, that backs the app's cache, rate-limit counters, and idempotency/session claims. It is a single, non-persistent instance. A restart empties it, and the file's header comment says the app tolerates that.

## Key elements
- **Deployment `cache`**: 1 replica with `Recreate` strategy, so the old pod stops before the new one starts. It runs one container, `redis`, with a pinned image `docker.io/library/redis:8.10.3-alpine@sha256:…`.
- **Redis args**: `--maxmemory-policy noeviction`, `--save ""`, `--appendonly no`. Nothing is evicted and nothing is persisted.
- **Resources**: requests are 50m CPU and 64Mi memory. The limit is 256Mi memory, with no CPU limit.
- **Hardening**:
  - The pod runs as non-root uid/gid 999 (the image's `redis` user) with the `RuntimeDefault` seccomp profile.
  - The service account token is not mounted.
  - The container has a read-only root filesystem, no privilege escalation, and all capabilities dropped.
- **Readiness probe**: runs `redis-cli ping` every 5s.
- **Volume `data`**: an `emptyDir` mounted at `/data`. It is the only writable path.
- **Service `cache`**: `ClusterIP` on port 6379, selecting pods labeled `app.kubernetes.io/name: cache` and targeting the named container port `redis`.

## Relationships
- `k8s/base/kustomization.yaml` is the neighbor that would list this file as a resource. This file does not show that wiring itself.
- `k8s/base/networkpolicy.yaml` is a neighbor that would restrict traffic to the pods labeled `app.kubernetes.io/name: cache` on port 6379. This file does not show the policy's contents.

## Notes
- `noeviction` is deliberate. Evicting a counter or a single-use claim would break its guarantees. Once `maxmemory` is reached, Redis rejects writes instead of dropping keys. The container memory limit is 256Mi, but no `--maxmemory` is set in the args.
- The header comment says `compose.production.yaml` runs a second instance for the same reason.
- Data is lost on every pod restart or reschedule, because persistence is off and `emptyDir` is ephemeral.
- Only one replica is defined, so Redis has no redundancy.
