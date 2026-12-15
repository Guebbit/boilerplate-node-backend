---
source: k8s/base/kustomization.yaml
source_sha256: 04a37109f2cc42193a9048dc33c0ca3efb3b9641cc5b3356232bf2677b80f0bc
context_sha256: 95c6a0e912aea212dc4ac7ccd046f541b3414cf7ff49a6c126855578c202a1fa
generated_at: 2026-12-14T09:45:50.633218+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/kustomization.yaml

## Purpose
Kustomize entry point for the app's base Kubernetes manifests. It lets `kubectl apply -k k8s/base` deploy the app as plain objects on any cluster, with no Gateway API, ingress controller or CRD. Public traffic exposure and the local test cluster are layered on separately (`k8s/components/gateway/`, `k8s/overlays/kind/`).

## Key elements
- `namespace: boilerplate`: puts every resource in the `boilerplate` namespace.
- `resources`: lists `namespace.yaml`, `networkpolicy.yaml`, `mongo.yaml`, `cache.yaml`, `media.yaml`, `setup.yaml`, `app.yaml`, `cron.yaml`, `worker.yaml` and `worker-heavy.yaml`.
- `configMapGenerator`:
  - `app-env`, generated from `app.env`.
  - `crontab`, generated from the `crontab` file.
  - `garage-config`, generated from `garage.toml` (Garage's configuration, which holds no secret).
  - Each name carries a content hash, so an edit changes the pod template and rolls the Deployment.
- `images`: maps `boilerplate-app` to `localhost/boilerplate-app:rig`, the image the file's comments say is built and loaded into the kind node.

## Relationships
- Every manifest in `resources` is included here: `namespace.yaml`, `networkpolicy.yaml`, `mongo.yaml`, `cache.yaml`, `media.yaml`, `setup.yaml`, `app.yaml`, `cron.yaml`, `worker.yaml`, `worker-heavy.yaml`.
- `k8s/overlays/kind/kustomization.yaml` is the local-cluster overlay built on this base.
- The `images` override applies to the app-code workloads (`app`, `worker`, `worker-heavy`, `cron`, `setup`).
- `k8s/.kube-linter.yaml` is the linter config for the `k8s/` tree.

## Notes
- **Prerequisites the deployer must create first:** the Secret `app-secrets` (one key per file the app reads from `/run/secrets`) and the ConfigMap `edge-env` (`NODE_URL`, `NODE_FRONTEND_URL`, `NODE_CORS_ORIGIN`).
- **Apply order matters.** `mongo`, `mongo-init`, `cache`, `media` and `setup` go first. Wait for `setup` to complete, then apply `app`, `worker`, `worker-heavy` and `cron`. This mirrors Compose's `depends_on: service_completed_successfully`.
- **Two-stage apply.** The later objects carry the label `boilerplate/stage: app`. Apply the first half with `-l boilerplate/stage!=app` and the second half with `-l boilerplate/stage=app`.
- Applying everything at once boots `app` against a database with no indexes and no tenant row.
- On a real cluster, change the image with `kustomize edit set image` rather than keeping the `localhost/...:rig` default.
