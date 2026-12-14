---
source: k8s/base/setup.yaml
source_sha256: b054c7f05b5fa0dd893e27001e14d4f048a40b5317a28b631558ab5efed89e92
context_sha256: 272fd01f05f8ce7da704d952e7ea6ce32f176f2eecdab7f1b3bb2daf30826ae6
generated_at: 2026-12-14T06:58:39.396141+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/setup.yaml

## Purpose
A Kubernetes `Job` named `setup` that runs the one-off database and media preparation steps once per release, before the app rolls out. It is the Kubernetes counterpart of compose's `setup` service. It syncs Mongo indexes and prepares the `media` bucket's website and fixture images.

## Key elements
- **Job `setup`**: `backoffLimit: 6`, `restartPolicy: OnFailure`. It retries because the bucket may not answer yet on a fresh apply.
- **Container `setup`**: image `boilerplate-app`. `args` replace the command but keep the image's dumb-init ENTRYPOINT. It runs `node --import tsx scripts/db/sync-indexes.ts && node --import tsx scripts/db/sync-media.ts` through `sh -c`. This is the same command as `compose.production.yaml`.
- **Config**: `envFrom` loads the ConfigMaps `app-env` and `edge-env`. `NODE_SERVICE_NAME` is set to `api-setup`.
- **Secrets**: the Secret `app-secrets` is mounted read-only at `/run/secrets` with mode `0444`.
- **Resources**: requests are 100m CPU and 640Mi memory. The memory limit is 1Gi, with no CPU limit.
- **Hardening**:
  - The pod runs as non-root with UID and GID 1000 and a `RuntimeDefault` seccomp profile.
  - The service account token is not mounted.
  - The root filesystem is read-only, privilege escalation is disallowed, and all capabilities are dropped.
  - `/tmp` is an `emptyDir` limited to 64Mi.
- **Label**: the pod template carries a `setup` name label.

## Relationships
- `k8s/base/kustomization.yaml` includes this Job in the base.
- `k8s/base/mongo.yaml` and `k8s/base/media.yaml` provide the two services the Job needs: Mongo and the `media` bucket. The header comment says it needs nothing else (no Redis, no volume, no upload secret beyond the keys the config loader insists on).
- `k8s/base/networkpolicy.yaml` governs the pod's traffic. The pod's name label is what a policy would select on.
- `k8s/.kube-linter.yaml` holds the lint configuration. The Job's security settings (non-root, read-only filesystem, dropped capabilities, resource requests and limits) are the kind of settings kube-linter checks.

## Notes
- A Job's pod template is immutable. To run it again with a new image, delete the Job and apply again.
- `k8s/rig.sh` never needs to do this, because `up` always starts a fresh cluster.
- The image name `boilerplate-app` has no tag or registry in this file. Anything that sets it, such as a kustomize image override, lives elsewhere.
