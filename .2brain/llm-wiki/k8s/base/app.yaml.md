---
source: k8s/base/app.yaml
source_sha256: 7232634c54c5d09f1e3e5bae9b095b64d46ae7e230076c0df8766f20a593d78c
context_sha256: 63dfb76d1460f5e56b3c0f578932868518ba28b86eee16a6d06fe7c782c052cd
generated_at: 2026-12-14T09:45:18.259480+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/app.yaml

## Purpose
Defines the `app` workload (the HTTP API) for the Kubernetes base: a three-replica Deployment, a ClusterIP Service in front of it, and a PersistentVolumeClaim for stored files. Its comments say that each setting mirrors an answer the compose file gives elsewhere (e.g. `x-hardening` in `compose.production.yaml`).

## Key elements
- **Deployment `app`**
  - 3 replicas with a `RollingUpdate` strategy of `maxSurge: 1` and `maxUnavailable: 0`, so no copy is removed before its replacement is Ready.
  - Container `app` uses image `boilerplate-app` and exposes port `http` (3000). It takes its environment from the ConfigMaps `app-env` and `edge-env` via `envFrom`.
  - `args` is deliberately not used for the command, so the image's `dumb-init` ENTRYPOINT stays PID 1 and SIGTERM reaches Node.
  - Resources: requests of 100m CPU and 640Mi memory, and a 1Gi memory limit. There is no CPU limit.
  - Probes:
    - `startupProbe` and `livenessProbe` both hit `/livez`. The startup probe allows a 3 minute boot (36 × 5 s).
    - `readinessProbe` hits `/readyz` every 2 s and fails on the first miss.
  - Pod security: `runAsNonRoot`, uid/gid/fsGroup 1000, seccomp `RuntimeDefault`, `automountServiceAccountToken: false`. The container has a read-only root filesystem, no privilege escalation, and drops all capabilities.
  - `terminationGracePeriodSeconds: 30`.
  - Volumes:
    - `tmp`: an emptyDir limited to 64Mi, mounted at `/tmp`.
    - `secrets`: Secret `app-secrets`, mounted read-only at `/run/secrets` with mode 0444.
    - `data`: the PVC `data`, mounted twice via subPath, at `/app/tmp/storage` (`storage`) and `/app/tmp/quarantine` (`quarantine`).
- **Service `app`**: ClusterIP on port 3000, targeting the named port `http`. The selector matches the pods' `app` name label, so only Ready pods are behind it.
- **PersistentVolumeClaim `data`**: `ReadWriteOnce`, 1Gi.

## Relationships
- Listed in `k8s/base/kustomization.yaml` as part of the base. It also references the ConfigMaps `app-env` and `edge-env`, and the Secret `app-secrets`, none of which are defined here.
- The comments say images are stored in the `media` bucket (`k8s/base/media.yaml`), not on the `data` volume.
- The `data` PVC is defined in this file. Because it is `ReadWriteOnce`, the pods sharing it must run on one node.
- The `app` Service and the pod labels are what other manifests, such as the gateway `httproute.yaml` and `networkpolicy.yaml`, would use to reach the pods. This file does not show those references.
- Sibling manifests (`cache.yaml`, `cron.yaml`, `mongo.yaml`, `namespace.yaml`, `worker.yaml`, `worker-heavy.yaml`) are in the same base. This file does not reference them directly.

## Notes
- The termination grace period (30 s) must stay above the lame-duck delay (`NODE_SHUTDOWN_DELAY_MS`, 5 s) plus the drain timeout (up to 15 s by default), or the kubelet will SIGKILL a copy that is still draining.
- The memory sizing is tied to the heap cap set by `NODE_OPTIONS` in `app.env`: 640 MB heap, 1Gi limit. Measurements on the kind rig show 512Mi is OOMKilled at boot.
- Liveness checks only that the process answers, never a dependency, so a database blip does not restart a healthy pod.
- `ReadWriteOnce` works on the one-node rig only. A multi-node cluster needs a `ReadWriteMany` class for the stored files and the quarantine.
- The `tmp` emptyDir cannot be `noexec`, unlike compose's tmpfs.
- No `/dev/shm` mount is provided. It matters only for Chromium (the `browser` module's PDFs), and the comments say to add a `medium: Memory` emptyDir there if it is needed.
- Pods are labelled `boilerplate/stage: app`.
