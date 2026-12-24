---
source: k8s/base/setup.yaml
source_sha256: b054c7f05b5fa0dd893e27001e14d4f048a40b5317a28b631558ab5efed89e92
context_sha256: eb7f93f3be4b8be297273c92030666ce06e7bf658137954d8a93356bdf2355c8
generated_at: 2026-12-24T23:17:04.305276+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/setup.yaml

## Purpose
A Kubernetes `Job` named `setup` that runs one-time release setup before the app rolls out: it syncs MongoDB indexes and sets up the media bucket's website config and fixture images. It is the Kubernetes counterpart of compose's `setup` service.

## Key elements
- **Job `setup`**: `backoffLimit: 6`, `restartPolicy: OnFailure`. It retries until the media bucket answers, which may not happen on the first attempt of a fresh apply.
- **Container `setup`**: image `boilerplate-app`. `args` run `node --import tsx scripts/db/sync-indexes.ts && node --import tsx scripts/db/sync-media.ts` through `sh -c`. The image's dumb-init `ENTRYPOINT` is kept. The command matches `compose.production.yaml`.
- **Environment**: `envFrom` loads the `app-env` and `edge-env` ConfigMaps. `NODE_SERVICE_NAME` is set to `api-setup`.
- **Volumes**:
  - `tmp`: an `emptyDir` limited to 64Mi, mounted at `/tmp`.
  - `secrets`: the `app-secrets` Secret, mode `0444`, mounted read-only at `/run/secrets`.
- **Resources**: requests are 100m CPU and 640Mi memory. The memory limit is 1Gi, and no CPU limit is set.
- **Hardening**:
  - Pod level: `automountServiceAccountToken: false`, `runAsNonRoot` with UID/GID 1000, and the `RuntimeDefault` seccomp profile.
  - Container level: `readOnlyRootFilesystem`, `allowPrivilegeEscalation: false`, and all capabilities dropped.

## Relationships
- `scripts/db/sync-indexes.ts` and `scripts/db/sync-media.ts` are the two scripts the container runs in order. The second only runs if the first succeeds.
- `k8s/base/kustomization.yaml` is the neighbor that would include this manifest in the base. The Job's `app-env`, `edge-env` and `app-secrets` references and the `boilerplate-app` image name are resolved at the kustomize or cluster level.
- `k8s/.kube-linter.yaml` is the lint config for the k8s manifests. The hardening settings above are the kind of thing it would check.

## Notes
- A Job's pod template is immutable. To rerun it, for example with a new image, delete the Job and apply again. `k8s/rig.sh` doesn't need to do this, because `up` always starts a fresh cluster.
- The Job needs only Mongo and the `media` bucket. It uses no Redis, no volume, and no upload secret beyond the keys the config loader requires.
