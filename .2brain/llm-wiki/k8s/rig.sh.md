---
source: k8s/rig.sh
source_sha256: 394354526600d2f809eb0d1b5838dd00ffa9bd7314044c30dcc83b57cacc2922
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T04:23:32.452931+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/rig.sh

## Purpose
A Bash script that builds a real Kubernetes environment on the local machine using kind (Kubernetes in a container). It deploys the app there so a rolling restart, stream drain and network-policy behavior can be observed and checked. It runs under rootless podman by default, or under Docker on a GitHub runner (`CONTAINER_ENGINE=docker`). The cluster has its own kubeconfig at `tmp/k8s-rig/kubeconfig`, so the user's default kubeconfig and current context are never touched.

## Key elements
- **Subcommands** (dispatched by the final `case`): `up`, `drill`, `down` and `run`. Anything else prints a usage error.
- **`up`**: runs `preflight`, then `provision`.
- **`drill`**: checks the tools and the kubeconfig, then runs `npx tsx k8s/drill.ts`. The cluster details are passed in as `RIG_KUBECONFIG`, `RIG_CONTEXT`, `RIG_NAMESPACE` and `RIG_PORT`. The script depends on that file for the actual checks and its exit code.
- **`down`**: deletes the kind cluster, force-removes the control-plane container and removes `tmp/k8s-rig`. It is safe to run twice.
- **`run`**: runs `preflight`, arms an `EXIT` trap that calls `down` (and an `INT`/`TERM` trap that does `exit 130`), then runs `provision` and `drill`.
- **`preflight`**: checks the tools, fails if the cluster already exists, and fails if the host port already answers.
- **`provision`**: runs, in order, `create_cluster`, `load_image`, `install_gateway_controller`, `create_secrets_and_edge`, `deploy` and `wait_for_edge`.
- **`create_cluster`**: takes `k8s/overlays/kind/kind-cluster.yaml`, uses `sed` to replace `hostPort: 3072` with `$PORT`, and creates the cluster with `--wait 180s`.
- **`load_image`**: builds `localhost/boilerplate-app:rig` from `docker/Dockerfile` (target `runtime`). With Docker it uses `kind load docker-image`. With podman it uses `podman save` and `kind load image-archive`.
- **`install_gateway_controller`**: downloads the pinned Envoy Gateway release manifest (`EG_VERSION=v1.10.0`) and checks it against the pinned `EG_SHA256`. It applies the file server-side, then waits for the CRDs and the `envoy-gateway` deployment.
- **`create_secrets_and_edge`**: applies the namespace, creates `app-secrets` and `media-secrets` from `openssl rand -hex 32` values, and creates the `edge-env` ConfigMap with the localhost URLs.
- **`deploy`**: has two stages, split by the `boilerplate/stage` label on `k8s/overlays/kind`. The first applies everything that is not `app` (the data tier) and waits for the `mongo-init` and `setup` Jobs. The second applies the `app`-stage resources and waits for the `app` and `cron` rollouts.
- **`wait_for_edge`**: waits for Envoy's proxy Deployment, then polls `http://127.0.0.1:$PORT/readyz` until it returns 200.
- **Helpers**:
  - `step` prints a heading.
  - `die` prints `K8S RIG FAILED: …` and exits 1.
  - `k` is `kubectl` pinned to the rig's kubeconfig and context.
  - `diagnose` prints pod and job state and the logs of pods that are not Running or Completed.
  - `checked` runs a command and calls `diagnose` before failing.
  - `need_tools` checks for `kind`, `kubectl`, the engine, `openssl`, `curl`, `sha256sum` and `npx`.
- **Config variables**: `CONTAINER_ENGINE` (`podman` or `docker`, default `podman`), `K8S_RIG_PORT` (default 3072), cluster `boilerplate-rig`, context `kind-boilerplate-rig` and namespace `boilerplate`.

## Relationships
The dependency graph lists no neighbors for this file. It is a standalone entry point, normally invoked as `npm run k8s:rig -- <subcommand>`. It also calls out to external tools (`kind`, `kubectl`, `podman` or `docker`, `openssl`, `curl`, `sha256sum`, `npx`).

## Notes
- `KIND_EXPERIMENTAL_PROVIDER` is exported as the engine. Without it, kind on a podman-only host falls back to docker and fails with a misleading error about `Delegate=yes`.
- `run` calls `preflight` **before** setting its trap, so a cluster someone left up to inspect is never deleted. A bare `up` that fails leaves the cluster in place, and `down` removes it.
- `wait_for_edge` deliberately does not wait for the Gateway's `Programmed` condition. That condition needs a load balancer address, which rootless kind does not have.
- The Envoy Gateway manifest is fetched, cached in `tmp/k8s-rig` and hash-checked. It is not vendored. A mismatch deletes the cached file and fails. To upgrade, bump `EG_VERSION` and `EG_SHA256` together.
- Secrets are random per run and exist only in the cluster. The integration secrets (`antibot_*`, `posthog_personal_api_key`) are created empty, which means unset.
- The port check uses `curl`, so it only detects a port that answers HTTP.
