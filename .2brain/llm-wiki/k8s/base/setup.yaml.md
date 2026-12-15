---
source: k8s/base/setup.yaml
source_sha256: 5c5d51c3a21ca01ab557108585044d62fa98cc21967436db35d03979c3b8fd6b
context_sha256: f8a768378f7be18236f63edfe1c252e00528670cdc71e7c46fd3f0660e6dc126
generated_at: 2026-12-14T09:46:34.480083+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/setup.yaml

## Purpose
A Kubernetes `Job` named `setup` that runs one-time release setup before the app rolls out: syncing Mongo indexes, bootstrapping access data, and syncing the media bucket's website config and fixture images. It is the Kubernetes counterpart of compose's `setup` service.

## Key elements
- **Job `setup`** (`batch/v1`), `backoffLimit: 6`, `restartPolicy: OnFailure`. It retries because the media bucket may not answer yet on a fresh apply.
- **Container `setup`** uses image `boilerplate-app`. `args` replaces the command but keeps the image's dumb-init ENTRYPOINT. It runs three steps chained with `&&`:
  1. `scripts/db/sync-indexes.ts`
  2. `src/modules/access/scripts/bootstrap-access.ts`
  3. `scripts/db/sync-media.ts`

  Each step runs as `node --import tsx <script>`. The command matches `compose.production.yaml`.
- **Environment:** `envFrom` loads the ConfigMaps `app-env` and `edge-env`. `NODE_SERVICE_NAME` is set to `api-setup`.
- **Resources:** requests 100m CPU and 640Mi memory; memory limit 1Gi (no CPU limit).
- **Hardening:** non-root (uid/gid 1000), `RuntimeDefault` seccomp, read-only root filesystem, no privilege escalation, all capabilities dropped, and no service account token mounted.
- **Volumes:** a 64Mi `emptyDir` at `/tmp` (the only writable path), and the Secret `app-secrets` mounted read-only at `/run/secrets` with mode `0444`.

## Relationships
- `k8s/base/kustomization.yaml` presumably lists this Job among the base resources. Its contents aren't shown here.
- `k8s/base/mongo.yaml` and `k8s/base/media.yaml`: the header says the Job needs only Mongo and the `media` bucket. Those are the targets of the index sync, access bootstrap and media sync.
- The ConfigMaps `app-env` and `edge-env` and the Secret `app-secrets` are referenced by name but defined elsewhere.

## Notes
- A Job's pod template is immutable. To run it again (for example with a new image), delete the Job and apply again. `k8s/rig.sh` never needs to, because `up` always starts a fresh cluster.
- The Job needs no Redis, no volume and no upload secret. The secrets mount exists only for the keys the config loader insists on.
- If the media bucket isn't ready on a fresh apply, the Job fails and retries, up to `backoffLimit`.
