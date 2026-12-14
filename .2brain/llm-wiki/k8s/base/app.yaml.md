---
source: k8s/base/app.yaml
source_sha256: 7232634c54c5d09f1e3e5bae9b095b64d46ae7e230076c0df8766f20a593d78c
context_sha256: ca8074495a0172554e56b934141bf5154a0dccde2f60959dbb8c550775c23106
generated_at: 2026-12-14T06:56:57.821006+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/app.yaml

## Purpose
Defines the HTTP API workload in the base Kubernetes manifests: a three-replica `app` Deployment, a ClusterIP Service in front of it, and a PersistentVolumeClaim for stored files and quarantine. Its comments tie each setting to the Docker Compose equivalent and to the app's shutdown, health and memory behavior.

## Key elements
- **Deployment `app`**
  - 3 replicas.
  - Rolling update with `maxSurge: 1` and `maxUnavailable: 0`, so all three keep serving until a replacement is Ready.
  - `automountServiceAccountToken: false`, because the app never talks to the Kubernetes API.
  - `terminationGracePeriodSeconds: 30`. The comment says this must stay above the 5 s lame-duck delay plus the 15 s drain.
  - Pod security context: non-root, uid/gid 1000, `fsGroup` 1000, `RuntimeDefault` seccomp.
- **Container `app`**
  - Image `boilerplate-app`, port `http` (3000).
  - Env comes from the ConfigMaps `app-env` and `edge-env`.
  - It uses `args`, not `command`, so the image's dumb-init ENTRYPOINT stays PID 1 and SIGTERM reaches Node.
  - Resources: requests of 100m CPU and 640Mi memory, and a 1Gi memory limit. There is no CPU limit, so a throttled event loop can't look like a hang.
  - Security context: read-only root filesystem, no privilege escalation, all capabilities dropped.
- **Probes**
  - `startupProbe` on `/livez`: 5 s period, 36 failures allowed, a 3 min boot budget.
  - `livenessProbe` on `/livez`: checks only that the process answers, never a dependency.
  - `readinessProbe` on `/readyz`: 2 s period, fails on the first miss, so a draining pod leaves the endpoints quickly.
- **Volumes**
  - `tmp`: emptyDir capped at 64Mi, mounted at `/tmp`.
  - `secrets`: Secret `app-secrets`, mounted read-only at `/run/secrets` with mode 0444.
  - `data`: PVC `data`, mounted at `/app/tmp/storage` (subPath `storage`) and `/app/tmp/quarantine` (subPath `quarantine`).
- **Service `app`**: ClusterIP on port 3000 targeting `http`. Only Ready pods are behind it.
- **PVC `data`**: 1Gi, `ReadWriteOnce`.

## Relationships
- **`k8s/base/kustomization.yaml`** (same directory) is expected to include this file in the base. This page doesn't show the list itself.
- **`k8s/base/media.yaml`**: the comments say images live in the `media` bucket rather than on the `data` claim.
- **`k8s/base/worker.yaml`, `k8s/base/cron.yaml`**: these are sibling workloads. The `boilerplate/stage` label on the app is `app`. The `data` claim's comment says "the pods that share it" must run on one node.
- **`k8s/base/namespace.yaml`**: defines the namespace these resources are created in.
- **`k8s/base/networkpolicy.yaml`, `k8s/components/gateway/networkpolicy.yaml`, `k8s/components/gateway/httproute.yaml`**: these select or route to the app through its pod labels and the `app` Service on port 3000. This page doesn't show the details of those files.
- **`k8s/.kube-linter.yaml`**: lints these manifests, which set the hardening fields kube-linter checks for.
- **`docs/understand/defences/infrastructure.md`**: documents the hardening choices here.

## Notes
- `ReadWriteOnce` works only on the one-node rig. A multi-node cluster needs a ReadWriteMany class for the stored files and quarantine.
- The `emptyDir` at `/tmp` can't be `noexec`, unlike Compose's tmpfs. The comment says nothing there executes files.
- The memory sizing comes from a measurement on the kind rig. 512Mi was OOMKilled at boot, and 768Mi would leave under 100 MB above the peak. The heap is capped at 640 via `NODE_OPTIONS` in `app.env`.
- No `/dev/shm` mount exists. It would matter only for Chromium (the `browser` module's PDFs), and the comment says to add a `medium: Memory` emptyDir if the image carries it.
