---
source: k8s/rig.sh
generated_at: 2026-12-14T07:01:08.274750+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/rig.sh

## Purpose
A Bash script that builds a real local Kubernetes cluster (kind) so a rolling restart of the app can be observed and tested. It builds the runtime image, creates the cluster, installs the Envoy Gateway controller, deploys the app, and runs a drill against it. The cluster uses its own kubeconfig (`tmp/k8s-rig/kubeconfig`) and never touches the user's default kubeconfig or current context.

## Key elements
- **Subcommands** (dispatched by the `case` at the bottom):
  - `up` runs `preflight` then `provision`.
  - `drill` runs `npx tsx k8s/drill.ts`.
  - `down` deletes the cluster.
  - `run` does up, then drill, then down.
- **Config**
  - `CONTAINER_ENGINE` is `podman` (the default) or `docker`. It is also exported as `KIND_EXPERIMENTAL_PROVIDER`.
  - `K8S_RIG_PORT` defaults to 3072.
  - The cluster is `boilerplate-rig`, the context is `kind-boilerplate-rig`, and the namespace is `boilerplate`.
  - The image is `localhost/boilerplate-app:rig`.
  - `EG_VERSION` and `EG_SHA256` pin the Envoy Gateway release.
- **Helpers**
  - `step` prints headings.
  - `die` prints `K8S RIG FAILED: ...` and exits 1.
  - `k` wraps kubectl with `--kubeconfig` and `--context` fixed to the rig.
  - `diagnose` prints pod and job state, plus the last 40 log lines of pods that are not Running or Completed.
  - `checked` runs a command and calls `diagnose` before failing.
  - `need_tools` checks that kind, kubectl, the engine, openssl, curl, sha256sum and npx are installed.
- **Provisioning steps**
  - `preflight` fails if a tool is missing, the cluster already exists, or the port is in use.
  - `create_cluster` seds the host port into the kind cluster config.
  - `load_image` builds `docker/Dockerfile` (target `runtime`). On docker it uses `kind load docker-image`. On podman it uses `podman save` and `kind load image-archive`.
  - `install_gateway_controller` downloads the Envoy Gateway install manifest, verifies its sha256, applies it server-side, and waits for the CRDs and the controller.
  - `create_secrets_and_edge` creates the namespace, then random `app-secrets`, `media-secrets` and an `edge-env` ConfigMap.
  - `deploy` applies the kind kustomize overlay in two stages, split by the `boilerplate/stage` label. First the data tier plus the `mongo-init` and `setup` Jobs, then the app and cron.
  - `wait_for_edge` waits for Envoy's proxy Deployment, then for `GET /readyz` through `127.0.0.1:$PORT` to return 200.
  - `provision` chains the steps above after `preflight`.

## Relationships
No graph neighbors are listed, so no dependency-graph interactions are recorded. From the content, the script reads or invokes:
- `docker/Dockerfile`, to build the runtime image
- the `k8s/overlays/kind` and `k8s/base` kustomize manifests, including the kind cluster config and the namespace manifest
- `k8s/drill.ts`, which receives `RIG_KUBECONFIG`, `RIG_CONTEXT`, `RIG_NAMESPACE` and `RIG_PORT`

It is invoked via `npm run k8s:rig -- <cmd>`.

## Notes
- `run` calls `preflight` before arming its `trap down EXIT`, so a cluster someone left up for inspection is never deleted. `INT` and `TERM` are trapped to `exit 130`, so the EXIT trap fires once.
- A bare `up` that fails leaves the cluster in place for inspection. `down` is safe to run twice.
- `wait_for_edge` deliberately does not wait on the Gateway's `Programmed` condition, because rootless kind has no load balancer address.
- The Envoy Gateway release is fetched by URL, cached in `tmp/k8s-rig`, and checked against a pinned hash. It is not vendored. A mismatch deletes the cached file and fails. Upgrading means bumping both `EG_VERSION` and `EG_SHA256`.
- Secrets are random per run and exist only in the cluster. The optional integration secrets are created empty, which means unset.
- The `sed` in `create_cluster` assumes the kind config contains the literal `hostPort: 3072`.
- The script's own comments point to a setup doc and a CI workflow for the GitHub runner case (`CONTAINER_ENGINE=docker`).
