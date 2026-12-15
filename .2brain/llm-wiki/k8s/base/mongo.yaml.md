---
source: k8s/base/mongo.yaml
source_sha256: e5eb012445ab849cf1796e44ae85861dd0db8c70b7ba0bf240dbe18e83a793f1
context_sha256: ee6163ff8b060259d200e7cf8052eae16278aaf2526d9cc4b231cbe1f16256e4
generated_at: 2026-12-14T09:46:13.159795+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/mongo.yaml

## Purpose
Defines the MongoDB deployment for the Kubernetes base as a one-member replica set (`--replSet rs0`). The app uses transactions, which require a replica set even with a single node. There is no TLS and no auth, because the rig has one namespace, one node, and nothing published. A deployment can bring its own managed Mongo by setting `NODE_DB_URI`. `docker/mongo-rs-init.sh` is the compose equivalent of the init Job here.

## Key elements
- **StatefulSet `mongo`** (1 replica): runs `mongod --replSet rs0 --bind_ip_all` from a digest-pinned `mongo:9.0.8` image.
  - Runs as uid/gid 999 (non-root), with `fsGroup: 999`, `RuntimeDefault` seccomp, no privilege escalation, all capabilities dropped, and a read-only root filesystem.
  - Writable paths are the `data` claim at `/data/db` and an `emptyDir` at `/tmp`, where mongod's unix socket lives.
  - Service account token is not mounted.
  - Requests are 100m CPU and 256Mi memory; the memory limit is 1Gi.
  - The readiness probe runs a `mongosh` `ping`, which answers before the set has a primary.
  - `volumeClaimTemplates` creates a 2Gi `ReadWriteOnce` claim named `data`.
- **Service `mongo`**: headless (`clusterIP: None`) with `publishNotReadyAddresses: true`. It exposes port 27017 and makes `mongo-0.mongo` resolve to the pod.
- **Job `mongo-init`**: initiates the replica set once and waits for a primary.
  - Runs `bash -c` with `mongosh` against `mongo-0.mongo`.
  - It first waits for `ping`, then calls `rs.status()`. If that throws, it calls `rs.initiate` with member host `mongo-0.mongo:27017`.
  - It then loops until `rs.isMaster().ismaster` is true.
  - `backoffLimit: 6`, `restartPolicy: OnFailure`.
  - Same non-root user and hardening as the StatefulSet pod, with `HOME=/tmp` on an `emptyDir`.
  - Memory request 128Mi, limit 576Mi.

## Relationships
The neighbor files are listed in the dependency graph, but this file's content contains no explicit references to them. From the file alone:
- `k8s/base/kustomization.yaml` presumably includes this file as a resource.
- `k8s/base/app.yaml` is likely the consumer. The comments say the app uses transactions and reads `NODE_DB_URI`.
- `k8s/base/networkpolicy.yaml` and `k8s/base/setup.yaml` are not referenced here.

## Notes
- The init Job is idempotent. `rs.status()` throwing on an uninitiated set is the signal to initiate.
- The replica set member host is the StatefulSet DNS name (`mongo-0.mongo:27017`), not `localhost`. This lets drivers in other pods reach it.
- `publishNotReadyAddresses` is needed because the Job must reach the member before it is Ready. Readiness only checks `ping`, not primary status.
- The Job's memory limit is twice the measured `mongosh` peak of about 273 MiB. An OOM therefore signals a real change rather than burning through the 6 retries.
- `HOME` for the StatefulSet pod stays as the user's own `/data/db`, where `mongosh` keeps `.mongodb`. The Job sets `HOME=/tmp` because the root filesystem is read-only.
