---
source: k8s/base/cache.yaml
source_sha256: 251bf33217e7f2c14a2cd7651fc09e56931a0222410c2823e6875a0cadfe95ec
context_sha256: 9a175b653f9f115ca75c0a081c5c06a1d96158c1557d30ca4bc223d1c3d9fc74
generated_at: 2026-12-19T04:22:03.668736+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/cache.yaml

## Purpose
Defines the in-cluster Redis used for the cache, rate-limit counters, and idempotency/session claims. It's a single, non-persistent instance: a `Deployment` plus a `ClusterIP` `Service`, both named `cache`.

## Key elements
- **Deployment `cache`**: 1 replica with `Recreate` strategy, so the old pod stops before the new one starts. It never runs two instances at once.
- **Container `redis`**: `redis:8.10.3-alpine`, pinned by digest. Args: `redis-server --maxmemory-policy noeviction --save '' --appendonly no`.
  - `noeviction` is deliberate. Counters and single-use claims must never be evicted.
  - `--save ''` and `--appendonly no` disable all persistence, so a restart empties the cache. The header comment says the app tolerates this.
- **Resources**: requests 50m CPU and 64Mi memory. The only limit is 256Mi memory, with no CPU limit.
- **Security hardening**:
  - Pod level: `runAsNonRoot`, uid/gid 999 (the image's `redis` user), `RuntimeDefault` seccomp, and `automountServiceAccountToken: false`.
  - Container level: read-only root filesystem, no privilege escalation, all capabilities dropped.
- **Readiness probe**: `redis-cli ping` every 5s.
- **Volume `data`**: an `emptyDir` mounted at `/data`. It's the only writable path, since the root filesystem is read-only.
- **Service `cache`**: `ClusterIP` on port 6379. It selects pods by the label `app.kubernetes.io/name: cache` and targets the named container port `redis`.

## Relationships
- `k8s/base/kustomization.yaml`: the base kustomization presumably lists this file as a resource, which is how it gets included in the build.
- `k8s/base/networkpolicy.yaml`: policies there would govern which pods can reach the `cache` pod. The pod label and port 6379 are what a policy would select or allow on. This file defines no network rules itself.

## Notes
- With `noeviction`, Redis returns errors on writes once `maxmemory` is reached, instead of dropping keys. The `256Mi` container limit is set, but no `--maxmemory` flag is passed. Check this if memory pressure becomes a concern.
- Since nothing persists, a pod restart loses all rate-limit counters and idempotency/session claims.
- The header comment says a second Redis instance runs in `compose.production.yaml` for the same `noeviction` reason.
