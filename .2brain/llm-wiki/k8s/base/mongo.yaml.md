---
source: k8s/base/mongo.yaml
source_sha256: e5eb012445ab849cf1796e44ae85861dd0db8c70b7ba0bf240dbe18e83a793f1
context_sha256: 9b94c020c2839d2c249e2358bd1c6829821d84510e218b9f1bcae474bdf0f0ef
generated_at: 2026-12-14T06:58:10.342428+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/mongo.yaml

## Purpose
Kustomize base manifest that runs MongoDB on the rig as a one-member replica set (`rs0`). The app uses transactions, which require a replica set even with a single node. There is no TLS and no auth, because the rig is one namespace, one node, and nothing is published. A real deployment supplies its own managed Mongo and sets `NODE_DB_URI`. The file's header comment calls it the Kubernetes counterpart of the compose init script.

## Key elements
- **StatefulSet `mongo`** (1 replica)
  - Image: `mongo:9.0.8`, pinned by digest.
  - Command: `mongod --replSet rs0 --bind_ip_all`.
  - Port: `27017`, named `mongo`.
  - Storage: a 2Gi `ReadWriteOnce` `data` volumeClaimTemplate mounted at `/data/db`, plus an `emptyDir` at `/tmp`.
  - Resources: requests of 100m CPU and 256Mi memory, and a 1Gi memory limit.
  - Readiness probe: `mongosh` runs `db.adminCommand('ping')`. This answers before the set has a primary.
  - Hardening:
    - Runs as uid/gid 999 (`runAsNonRoot`), with `fsGroup: 999`.
    - `RuntimeDefault` seccomp profile.
    - Read-only root filesystem.
    - No privilege escalation.
    - All capabilities dropped.
    - Service account token not mounted.
- **Service `mongo`**: headless (`clusterIP: None`) with `publishNotReadyAddresses: true`. `mongo-0.mongo` resolves to the pod.
- **Job `mongo-init`**: runs the same image and the same non-root user.
  - It waits for `mongo-0.mongo` to answer `ping`.
  - It runs `rs.status()`. If that throws, it calls `rs.initiate` with member host `mongo-0.mongo:27017`.
  - It then waits until `rs.isMaster().ismaster` is true.
  - `backoffLimit: 6`, `restartPolicy: OnFailure`.
  - `HOME=/tmp` on an `emptyDir`, so mongosh can write its history on the read-only root.
  - Memory limit 576Mi, which is twice the measured ~273 MiB peak for mongosh.

## Relationships
- `k8s/base/kustomization.yaml` presumably lists this file as a base resource. That is an assumption from the file's location, and the manifest doesn't show it.
- `k8s/base/networkpolicy.yaml` and `k8s/base/setup.yaml` are base neighbors. This file refers to neither, so any coupling (for example, policy selecting the `mongo` or `mongo-init` pod labels) is not visible here.
- `k8s/.kube-linter.yaml` is the lint config for the k8s manifests. The hardening settings here (non-root, read-only root filesystem, dropped capabilities, resource requests and limits) are the kind of thing that linter checks.

## Notes
- The replica set host name is `mongo-0.mongo:27017`, not `localhost`. Other pods must be able to reach the member through the driver, so the headless Service publishes not-ready addresses so the init Job can reach the pod before it is Ready.
- Readiness only means mongod responds. A primary exists only after `mongo-init` completes.
- The init Job is idempotent: `rs.status()` throwing signals an uninitiated set.
- Both containers run as uid 999 from the start. The image entrypoint therefore never chowns or drops privileges.
- The Job's memory limit is deliberately set so that an OOM shows up as a real change, not as `backoffLimit` retries.
