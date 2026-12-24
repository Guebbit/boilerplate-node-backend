---
source: k8s/base/kustomization.yaml
source_sha256: 4068666b72d8cffb25b3df575e44a319aabf1cb722bf81a12ae70c49b4226e93
context_sha256: 0fa16e2314dcb944dee2597f50ec4f8fd269137ca05905c4f497f838a469e297
generated_at: 2026-12-24T23:16:13.453063+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/kustomization.yaml

## Purpose
The base Kustomization that assembles the app as plain Kubernetes objects, so `kubectl apply -k k8s/base` works on any cluster with no Gateway API, ingress controller or CRD. Public traffic is added separately, either through a component (`k8s/components/gateway/`) or your own Ingress. The local test cluster is `k8s/overlays/kind/`.

## Key elements
- `namespace: boilerplate`: puts every resource in the `boilerplate` namespace.
- `resources`: `namespace.yaml`, `networkpolicy.yaml`, `mongo.yaml`, `cache.yaml`, `media.yaml`, `setup.yaml`, `app.yaml`, `cron.yaml`, `worker.yaml`, `worker-heavy.yaml`.
- `configMapGenerator`:
  - `app-env`, built from `app.env`.
  - `crontab`, built from the `crontab` file.
  - `garage-config`, built from `garage.toml`. It holds Garage's configuration and contains no secret.
  - Kustomize puts a content hash in each generated name, so an edit changes the pod template and rolls the Deployment. A plain ConfigMap edit would not.
- `images`: maps `boilerplate-app` to `localhost/boilerplate-app:rig`, the image every app-code workload runs.

## Relationships
- `mongo.yaml`, `cache.yaml`, `media.yaml` and `setup.yaml` are the infrastructure and setup stage. `app.yaml`, `worker.yaml`, `worker-heavy.yaml` and `cron.yaml` are the app stage. All of them are listed in `resources`.
- `k8s/overlays/kind/kustomization.yaml` and `kind-cluster.yaml` form the local kind test cluster that builds on this base. The `localhost/boilerplate-app:rig` image is the one the kind test setup builds and loads into the kind node.
- `k8s/.kube-linter.yaml` is the lint configuration for the k8s manifests.

## Notes
- The deployer must create two things first, because a repo can't hold them:
  - Secret `app-secrets`, with one key per file the app reads from `/run/secrets` (see `secrets.example.txt`).
  - ConfigMap `edge-env`, with `NODE_URL`, `NODE_FRONTEND_URL` and `NODE_CORS_ORIGIN`, which say where clients reach the API.
- Apply order matters:
  - `mongo`, `mongo-init`, `cache`, `media` and `setup` come first. Wait for `setup` to complete, then apply `app`, `worker`, `worker-heavy` and `cron`.
  - This replaces Compose's `depends_on: service_completed_successfully`.
  - Objects carry the label `boilerplate/stage: app`, so `-l boilerplate/stage!=app` and `-l boilerplate/stage=app` select the two halves. The file's header comments say `k8s/rig.sh` applies them this way.
  - Applying everything at once boots `app` against a database with no indexes.
- On a real cluster, set the image with `kustomize edit set image` instead of using the `localhost/...:rig` default.
