---
source: k8s/base/mongo.yaml
source_sha256: e5eb012445ab849cf1796e44ae85861dd0db8c70b7ba0bf240dbe18e83a793f1
context_sha256: 1306fa284e3c3612d2c370b10d6c3210cc9ff1d681c230ef55ad41988403006c
generated_at: 2026-12-24T23:16:43.333035+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/mongo.yaml

## Purpose
Defines the MongoDB backing store for the base Kubernetes manifests. It runs a single-member replica set (`--replSet rs0`) because the app uses transactions, which need a replica set. There is no TLS and no auth. The rig has one namespace and one node, and nothing is published. A real deployment brings its own managed Mongo and sets `NODE_DB_URI`. `docker/mongo-rs-init.sh` is the docker-compose equivalent of the init Job.

## Key elements
- **StatefulSet `mongo`**
  - Runs 1 replica of the pinned `mongo:9.0.8` image (by digest) with `mongod --replSet rs0 --bind_ip_all`.
  - The pod runs as non-root uid/gid 999 with `fsGroup` 999 and the `RuntimeDefault` seccomp profile.
  - The container drops all capabilities, forbids privilege escalation, and uses a read-only root filesystem.
  - `automountServiceAccountToken` is false.
  - The writable paths are the `data` claim at `/data/db` and an `emptyDir` `tmp` at `/tmp`, where mongod's unix socket lives.
  - The `data` PVC (`volumeClaimTemplates`) is 2Gi, ReadWriteOnce.
  - Resources: requests 100m CPU and 256Mi memory, memory limit 1Gi.
  - The readiness probe runs `mongosh` `db.adminCommand('ping')` every 5s. It passes before the set has a primary.
- **Service `mongo`**
  - Headless (`clusterIP: None`) with `publishNotReadyAddresses: true`.
  - Exposes port 27017 (named `mongo`) and gives the stable name `mongo-0.mongo`.
- **Job `mongo-init`**
  - Waits for `mongo-0.mongo` to answer ping, then calls `rs.status()`.
  - If `rs.status()` throws, it runs `rs.initiate` with `_id: 'rs0'` and the single member `mongo-0.mongo:27017`.
  - It then waits until `rs.isMaster().ismaster` is true.
  - Settings: `backoffLimit: 6`, `restartPolicy: OnFailure`, and the same non-root uid 999 and hardening as the pod.
  - `HOME=/tmp` on an `emptyDir`, because mongosh writes its history under HOME and the root is read-only.
  - Memory limit 576Mi (request 128Mi).

## Relationships
- `k8s/base/kustomization.yaml` presumably lists this file as a base resource. This is not shown in the file itself.
- `k8s/base/networkpolicy.yaml` governs traffic to the mongo pods and the init Job's pods. The file does not state what the policy allows.
- `k8s/.kube-linter.yaml` is the lint config. The hardening here (non-root, read-only root filesystem, dropped capabilities, resource requests and limits, no service-account token) matches what kube-linter checks for. The file does not reference it directly.

## Notes
- The init Job is idempotent. `rs.status()` throwing on an uninitiated set is the signal to initiate, so reruns print "replica set already initiated".
- The member host is the StatefulSet DNS name, not `localhost`, so drivers in other pods can reach it.
- `publishNotReadyAddresses` is required. The init Job must reach the member before it is Ready, and the replica set host name is the headless-service one.
- The Job's memory limit is twice the measured mongosh peak of about 273 MiB RSS. An OOM therefore signals a real change, not one of the 6 retries.
- The image is pinned by tag and sha256 digest. The StatefulSet and the Job use the same reference, so update both together.
- The image entrypoint only chowns and drops privileges when started as root. Running as uid 999 from the start avoids that path.
