---
source: k8s/base/kustomization.yaml
source_sha256: 4068666b72d8cffb25b3df575e44a319aabf1cb722bf81a12ae70c49b4226e93
context_sha256: f0b20796ed990b9630864aab2edaf8567ccd7dee118c5e380365d71b314f215b
generated_at: 2026-12-14T06:57:39.611002+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/kustomization.yaml

## Purpose
Kustomize entry point for the plain-Kubernetes form of the app. `kubectl apply -k k8s/base` works on any cluster, with no Gateway API, ingress controller or CRD. Public traffic comes from a component (`k8s/components/gateway/`) or the deployer's own Ingress. The local test cluster is `k8s/overlays/kind/`.

## Key elements
- **`namespace: boilerplate`**: sets the namespace on every resource.
- **`resources`**: lists the ten manifests, in this order: `namespace.yaml`, `networkpolicy.yaml`, `mongo.yaml`, `cache.yaml`, `media.yaml`, `setup.yaml`, `app.yaml`, `cron.yaml`, `worker.yaml`, `worker-heavy.yaml`.
- **`configMapGenerator`**: generates three ConfigMaps whose names carry a content hash:
  - `app-env`, from `app.env`.
  - `crontab`, from the `crontab` file.
  - `garage-config`, from `garage.toml`. It holds no secret.
- **`images`**: maps the placeholder image `boilerplate-app` to `localhost/boilerplate-app:rig`.

## Relationships
- It pulls in every neighbor manifest through `resources`. The kustomization is the only thing that ties them together.
- Per the header comment, `mongo`, `mongo-init`, `cache`, `media` and `setup` come first. `app`, `worker`, `worker-heavy` and `cron` come after `setup` completes.
- The `images` entry rewrites the image on the app-code workloads.
- The header comment names overlays and components that build on this base: `k8s/overlays/kind/` and `k8s/components/gateway/`.

## Notes
- **Prerequisites you must create first**, because a repo cannot hold them:
  - Secret `app-secrets`, with one key per file the app reads from `/run/secrets`.
  - ConfigMap `edge-env`, with `NODE_URL`, `NODE_FRONTEND_URL` and `NODE_CORS_ORIGIN`.
- **Ordering is not enforced by Kustomize.** Compose uses `depends_on: service_completed_successfully`. Here the objects carry the label `boilerplate/stage: app`. Apply them in two passes: `-l boilerplate/stage!=app`, wait for `setup` to complete, then `-l boilerplate/stage=app`. The header comment says `k8s/rig.sh` does this. Applying everything at once boots `app` against a database with no indexes.
- **Hashed ConfigMap names roll workloads.** Editing a generated ConfigMap changes its name and the pod template, which rolls the Deployment. A plain ConfigMap edit would not. The same applies to `garage-config` and `media`.
- **Image override.** The comment says `k8s/rig.sh` builds `localhost/boilerplate-app:rig` and loads it into the kind node. On a real cluster, set your own image with `kustomize edit set image`.
