---
source: k8s/rig.sh
source_sha256: 91211f89d57efbf76514ceef09d0cde01d543cf45964744c2f45b7344d709a8c
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:48:37.089890+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/rig.sh

## Purpose
A Bash driver that stands up a real Kubernetes cluster (via kind) on the local machine so a rolling restart of the app can be observed and tested against real infrastructure. It builds the image, creates the cluster, installs Envoy Gateway, deploys the app, runs the drill, and tears everything down. It runs under rootless podman locally, or Docker on a GitHub runner (`CONTAINER_ENGINE=docker`).

## Key elements
- **Subcommands** (dispatched by the final `case`):
  - `up` runs `preflight`, then `provision`.
  - `drill` runs `npx tsx k8s/drill.ts`, passing `RIG_KUBECONFIG`, `RIG_CONTEXT`, `RIG_NAMESPACE` and `RIG_PORT`. That script does the checks and exits non-zero on failure.
  - `down` deletes the cluster, the control-plane container and the state dir. It is safe to run twice.
  - `run` runs `preflight`, arms a trap, then `provision` and `drill`.
- **Config**:
  - `ENGINE` is podman or docker (validated).
  - `CLUSTER=boilerplate-rig`, `CONTEXT=kind-boilerplate-rig`, `NAMESPACE=boilerplate`.
  - `IMAGE=localhost/boilerplate-app:rig`.
  - `PORT` comes from `K8S_RIG_PORT` and defaults to 3072.
  - `STATE=tmp/k8s-rig`, which holds a private kubeconfig.
  - `EG_VERSION`/`EG_SHA256`/`EG_URL` pin the Envoy Gateway install manifest.
- **Helpers**:
  - `step` prints a heading and `die` fails with a message.
  - `k` runs kubectl pinned to the rig's kubeconfig and context.
  - `diagnose` prints pod and job state, plus logs of pods that are not Running or Completed.
  - `checked` runs a command and calls `diagnose` before failing.
  - `need_tools` checks that kind, kubectl, the engine, openssl, curl, sha256sum and npx are installed.
- **Provisioning steps**:
  - `create_cluster` rewrites `hostPort` in the kind cluster config and creates the cluster.
  - `load_image` builds `docker/Dockerfile` (target `runtime`) and loads it into the kind node. Docker uses `kind load docker-image`. Podman uses `podman save` plus `kind load image-archive`.
  - `install_gateway_controller` downloads the Envoy Gateway manifest, verifies its sha256, applies it server-side and waits for the CRDs and controller.
  - `create_secrets_and_edge` creates the namespace, random `app-secrets`, `media-secrets` and an `edge-env` ConfigMap.
  - `deploy` applies `k8s/overlays/kind` in two stages split by the `boilerplate/stage` label. The data tier and the `mongo-init` and `setup` jobs come first, then the app and cron.
  - `wait_for_edge` waits for Envoy's proxy Deployment, then for `GET /readyz` through `127.0.0.1:$PORT` to return 200.
  - `preflight` checks the tools, that no cluster of that name exists, and that the port is free.
  - `provision` chains the steps above.

## Relationships
No graph neighbors are listed, so no dependency-graph relationships are recorded. The script is invoked directly, or via `npm run k8s:rig`.

## Notes
- The cluster has its own kubeconfig at `tmp/k8s-rig/kubeconfig`. Every kubectl call also names `--context`, so the user's default kubeconfig and current context are never touched.
- `KIND_EXPERIMENTAL_PROVIDER` is exported as the engine. Without it, kind on a podman-only host falls back to docker and fails with a misleading error.
- `run` calls `preflight` before arming `trap down EXIT`, so a cluster someone left up to inspect is never deleted. `INT` and `TERM` map to `exit 130`, so the EXIT trap fires once.
- A bare `up` that fails leaves the cluster in place. `down` removes it.
- `wait_for_edge` deliberately never waits on the Gateway's `Programmed` condition. That condition needs a load balancer address, which rootless kind lacks.
- Secrets are random per run and exist only in the cluster. The optional integration secrets are created empty, which means unset.
- Upgrading Envoy Gateway means bumping both `EG_VERSION` and `EG_SHA256`. A downloaded manifest that fails the hash check is deleted.
