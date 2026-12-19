---
source: k8s/base/app.yaml
source_sha256: 7232634c54c5d09f1e3e5bae9b095b64d46ae7e230076c0df8766f20a593d78c
context_sha256: 247ccbf0becac0b338ac7b78adcfd2e73a4b2fb07a308758f4a6d64eec0e2113
generated_at: 2026-12-19T04:21:52.211637+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/app.yaml

## Purpose
Defines the HTTP API workload for the Kubernetes base layer. It holds three resources: the `app` Deployment (3 replicas), a ClusterIP Service in front of it, and the `data` PersistentVolumeClaim. The inline comments tie each setting to its compose-file counterpart, to `docker/Dockerfile`, or to the app's shutdown and health behavior.

## Key elements
- **Deployment `app`**
  - Runs image `boilerplate-app`, with labels `app.kubernetes.io/name: app` and `boilerplate/stage: app`.
  - Rolling update with `maxSurge: 1` and `maxUnavailable: 0`, so all three copies keep serving until a replacement is Ready.
  - `automountServiceAccountToken: false`. The app never talks to Kubernetes, and this frees `/var/run/secrets`.
  - `terminationGracePeriodSeconds: 30`. This must stay above the 5 s lame-duck delay plus the up-to-15 s drain, or the kubelet SIGKILLs a pod that is still draining.
  - Pod runs as non-root uid/gid 1000 (the image's `node` user) with `fsGroup: 1000` and the `RuntimeDefault` seccomp profile.
  - Container hardening: read-only root filesystem, no privilege escalation, all capabilities dropped.
  - Env comes from the ConfigMaps `app-env` and `edge-env` via `envFrom`. It exposes the named port `http` (3000).
  - Resources: requests of 100m CPU and 640Mi memory, and a 1Gi memory limit. There is no CPU limit, because throttling looks like a hang.
- **Probes**
  - `startupProbe` on `/livez`: 5 s period, 36 failures allowed, a 3-minute boot budget.
  - `livenessProbe` on `/livez`: checks only that the process answers, never a dependency.
  - `readinessProbe` on `/readyz`: 2 s period, fails on the first miss, so a draining pod leaves the endpoints quickly.
- **Volumes**
  - `tmp`: emptyDir, 64Mi, mounted at `/tmp`.
  - `secrets`: Secret `app-secrets` (mode 0444), mounted read-only at `/run/secrets`.
  - `data`: the PVC, mounted twice with subPaths, at `/app/tmp/storage` (`storage`) and `/app/tmp/quarantine` (`quarantine`).
- **Service `app`**: ClusterIP on port 3000, targeting the `http` port. Only Ready pods are behind it.
- **PVC `data`**: ReadWriteOnce, 1Gi.

## Relationships
- `k8s/base/kustomization.yaml` is the base's aggregation point and is expected to include this file. The `boilerplate-app` image name is a placeholder that kustomize can retarget, but that is not visible in this file.
- The `app-env` and `edge-env` ConfigMaps and the `app-secrets` Secret are referenced here but not defined here.
- `k8s/base/namespace.yaml` provides the namespace these resources live in.
- `k8s/base/networkpolicy.yaml` and `k8s/components/gateway/networkpolicy.yaml` govern traffic to and from pods carrying the `app` and `boilerplate/stage: app` labels.
- `k8s/components/gateway/httproute.yaml` routes external traffic to the `app` Service on port 3000.
- `k8s/base/worker.yaml`, `k8s/base/cron.yaml` and `k8s/base/media.yaml` are sibling workloads. The `boilerplate/stage` label separates the app stage from the others. The comments say the images live in the `media` bucket, not on the `data` volume.
- `k8s/.kube-linter.yaml` holds the lint rules this manifest is checked against. The hardening settings here (non-root, read-only root, dropped capabilities, no token mount) appear aimed at those checks.

## Notes
- `data` is ReadWriteOnce, which only works because all pods share one node on the single-node rig. A multi-node cluster needs a ReadWriteMany class for the stored files and the quarantine.
- The container uses `args`, never `command`. Setting `command` would replace the image ENTRYPOINT (dumb-init as PID 1), and SIGTERM would stop reaching Node.
- The memory sizing was measured on the kind rig. 512Mi is OOMKilled at boot, and 768Mi would leave under 100 MB above the peak. The heap is capped at 640 MB through `NODE_OPTIONS`, so Node collects before the kernel kills the pod.
- An emptyDir cannot be `noexec`, unlike compose's tmpfs. Nothing runs files from `/tmp`.
- No `/dev/shm` mount is provided. It is only needed for Chromium (the `browser` module's PDFs). If that is present, mount a `medium: Memory` emptyDir there.
- Shutdown timing comes from `src/infrastructure/runtime/server-lifecycle.ts` and `src/kernel/config.ts`. The `/livez` and `/readyz` handlers live in `src/app.ts` and `system-routes.ts`.
