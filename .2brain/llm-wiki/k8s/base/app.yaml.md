---
source: k8s/base/app.yaml
source_sha256: 7232634c54c5d09f1e3e5bae9b095b64d46ae7e230076c0df8766f20a593d78c
context_sha256: bf8e37f40bdc8effb7a171652e235023edb784a0d66fa74fc6fdfbb49513b1f0
generated_at: 2026-12-24T23:15:51.969770+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/app.yaml

## Purpose
Base Kubernetes manifest for the HTTP API (`app`). It defines a three-replica Deployment, a ClusterIP Service in front of it, and a PersistentVolumeClaim for stored files and quarantine. The settings are written to match what the compose setup does (hardening, volumes, shutdown behaviour).

## Key elements
- **Deployment `app`**
  - 3 replicas.
  - Rolling update with `maxSurge: 1` and `maxUnavailable: 0`, so no copy is removed before its replacement is Ready.
  - `automountServiceAccountToken: false`, because the app never talks to Kubernetes (CIS 5.1.6).
  - `terminationGracePeriodSeconds: 30`. This must exceed the 5 s lame-duck delay (`NODE_SHUTDOWN_DELAY_MS`) plus the 15 s drain (`NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`).
  - Pod security context: non-root, uid/gid/fsGroup 1000 (the Dockerfile's `node` user), seccomp `RuntimeDefault`.
- **Container `app`**
  - Image `boilerplate-app`, port `http` (3000).
  - Env comes from the ConfigMaps `app-env` and `edge-env`.
  - Container security context: read-only root filesystem, no privilege escalation, all capabilities dropped.
  - Resources: requests of 100m CPU and 640Mi memory, and a 1Gi memory limit. There is no CPU limit.
- **Probes**
  - Startup: `/livez`, every 5 s, 36 failures allowed (3 min boot budget).
  - Liveness: `/livez`, every 10 s, 3 failures. It checks only that the process answers, never a dependency.
  - Readiness: `/readyz`, every 2 s, fails on the first miss.
- **Volumes**
  - `tmp`: emptyDir, 64Mi, mounted at `/tmp`.
  - `secrets`: Secret `app-secrets`, mode 0444, mounted read-only at `/run/secrets`.
  - `data`: the PVC `data`, mounted twice via `subPath` at `/app/tmp/storage` and `/app/tmp/quarantine`.
- **Service `app`**: ClusterIP, port 3000 to the named port `http`. Only Ready pods receive traffic.
- **PVC `data`**: ReadWriteOnce, 1Gi.

## Relationships
- `src/infrastructure/runtime/server-lifecycle.ts` implements the SIGTERM sequence (lame-duck delay, then drain, then exit 0) that the grace period is sized for. `/readyz` returns 503 once draining starts, so the pod leaves the endpoints within the lame-duck delay.
- `docs/operate/health-checks.md` explains why liveness never depends on external services.
- `k8s/base/media.yaml` provides the `media` bucket that holds images, which is why the PVC carries only stored files and quarantine.
- `k8s/base/kustomization.yaml` includes this file in the base. `k8s/base/namespace.yaml` provides the namespace, and `k8s/base/cron.yaml` sits alongside it in the base.
- `k8s/components/gateway/httproute.yaml` and `networkpolicy.yaml` are the gateway component's route and network policy. They are listed as related, and the Service `app` on port 3000 is the likely target. The file itself does not show this.
- `k8s/.kube-linter.yaml` is the lint config for the manifests. `docs/understand/defences/infrastructure.md` documents the hardening.

## Notes
- The PVC is ReadWriteOnce, so it only works with all pods on one node (true on the one-node kind rig). A multi-node cluster needs a ReadWriteMany class.
- Memory sizing was measured on the kind rig. 512Mi is OOMKilled at boot, and 768Mi would leave under 100 MB above the peak. The Node heap is capped at 640 via `NODE_OPTIONS` in `app.env`.
- The manifest uses `args`, not `command`, so the image's `dumb-init` ENTRYPOINT stays PID 1 and SIGTERM reaches Node.
- An emptyDir cannot be `noexec`, unlike compose's tmpfs. Nothing runs files from `/tmp`.
- There is no `/dev/shm` mount. It would matter only for Chromium (the `browser` module's PDFs). If that is added, mount a memory-backed emptyDir at `/dev/shm`.
- The `secrets` volume is mounted at `/run/secrets` because `/var/run/secrets` would collide with the service-account token path. That path is free because the token is not mounted.
