---
type: task
audience: [developer, operator]
---

# Kubernetes testing

`npm run k8s:rig -- up | drill | down` — a real one-node Kubernetes on your own machine, to watch the app
roll over three copies for real: probes, the grace period, the Service's endpoints. This page is the setup, step by step, with the reason for each step.
The automated cousin, which needs none of this, is [Replicas testing](./replicas-testing.md).
GitHub runs the same rig weekly ([In CI](#in-ci)).

```mermaid
flowchart LR
    Host["your PC\n127.0.0.1:3072"] -->|"kind port mapping"| Node["kind node (one podman container)"]
    Node --> Envoy["Envoy proxy\nNodePort 30080"]
    Envoy --> App["Service app\n3 pods"]
    App --> Mongo[("Mongo rs0")]
    App --> Redis[("Redis")]
    Cron["cron\n1 pod"] --> Mongo
```

## What it is, and what it is not

| It is                                                                            | It is not                                                     |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| [kind](https://kind.sigs.k8s.io/) (Kubernetes in a container) on rootless podman | A deployment target: the manifests in `k8s/base` are a start  |
| The proof that a rolling restart drops no request                                | Part of `npm run complete` or `ci.yml`: minutes and ~3 GB     |
| `k8s/base` + `k8s/overlays/kind` (Kustomize)                                     | Multi-node, TLS, autoscaling, a Helm chart or a managed Mongo |

## Set it up once

Each step says why, so you can tell which ones your machine needs.

| #   | Step                                                 | Why                                                                                                                                                                                                                                                                                                                  |
| --- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `sudo pacman -S kind` (or kind's release binary)     | kind is the Kubernetes project's own local-cluster tool. Fully open source. It needs `kubectl` too, which you already have for Kustomize.                                                                                                                                                                            |
| 2   | `export KIND_EXPERIMENTAL_PROVIDER=podman`           | kind guesses Docker. Here `docker` is a podman shim, and kind then fails with **"requires setting systemd property Delegate=yes"**, which is misleading: nothing is wrong with cgroups. With the variable set the same command works. `k8s/rig.sh` exports it itself; you need it only for your own `kind` commands. |
| 3   | Pin the node image (`kindest/node:v1.35.8@sha256:…`) | kind 0.33 defaults to a Kubernetes **1.37** node; `kubectl` supports one minor of skew, and yours is 1.35. The pin lives in `k8s/overlays/kind/kind-cluster.yaml`, digest included.                                                                                                                                  |
| 4   | `k8s/rig.sh up`                                      | Builds the runtime image, creates the cluster, installs the Gateway controller, deploys, and waits until `/readyz` answers through the host port.                                                                                                                                                                    |

The pins this page names (kind and kubectl in `k8s-rig.yml`, Envoy Gateway in `k8s/rig.sh`) are version numbers
Dependabot cannot see; a newer release shows in the weekly
[pending-updates issue](dependency-vetting.md#pending-updates). kubectl is compared inside its own minor.

That was all this machine needed (kind 0.33.0, podman 6.1, cgroup v2, systemd 261, rootless, netavark).
Steps 1 and 2 are the only ones that changed anything. The three below are **fallbacks from kind's own
guide**, in the order to try them, each keyed to the symptom that calls for it. None was needed here.

| Symptom                                            | Cause and fix                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Node starts, then `iptables` or `ip6tables` errors | A rootless container cannot load kernel modules, and a fresh node may pick the legacy iptables. Load them once as root: `printf 'ip6_tables\nip6table_nat\nip_tables\niptable_nat\n' \| sudo tee /etc/modules-load.d/iptables.conf`, then `sudo systemctl restart systemd-modules-load.service`. |
| Processes fail to fork inside the node             | Podman's default pid limit is too low for a node. In podman's user config file (containers.conf, under ~/.config/containers) set `[containers]` `pids_limit = 65536`.                                                                                                                            |
| A real cgroup error, with the variable set         | Delegation. First without root: `systemd-run --scope --user -p "Delegate=yes" kind create cluster …`. Then the root fix: a systemd drop-in named delegate.conf under user@.service.d with `[Service]` `Delegate=yes`, `systemctl daemon-reload`, log out and in.                                 |
| `kind create` waits forever for a log line         | Add `log_driver = "k8s-file"` **inside the same `[containers]` block** of podman's containers.conf. A second `[containers]` header breaks the file.                                                                                                                                              |

::: warning zsh and pasted comments
Paste commands without their `# comment` tail. In zsh a `#` is not a comment at an interactive prompt unless
`interactive_comments` is set, so a pasted `kind create … # note` hands `#` and the words after it to the command
as patterns.
:::

[kind quick start](https://kind.sigs.k8s.io/docs/user/quick-start/) · [kind on rootless providers](https://kind.sigs.k8s.io/docs/user/rootless/) ·
[Kubernetes: kubectl version skew](https://kubernetes.io/releases/version-skew-policy/#kubectl)

## Run it

```sh
npm run k8s:rig -- run                                           # up, drill, then down however it ends
npm run k8s:rig -- up                                                # or step by step, by hand
```

| Command                     | What it does                                                                                                                                                                                                                                                                                                      |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `up`                        | Builds `localhost/boilerplate-app:rig`, loads it into the node (podman: `podman save` + `kind load image-archive`; Docker: `kind load docker-image`), makes random secrets, applies the data tier and `setup`, then `app` and `cron` (the kind overlay runs no `worker` or `worker-heavy`: the rig has no broker) |
| `run`                       | `up`, `drill`, then `down` through an exit trap: `down` runs after a failure or a Ctrl-C                                                                                                                                                                                                                          |
| `drill`                     | A rolling restart under steady traffic, then the NetworkPolicy checks (below)                                                                                                                                                                                                                                     |
| `down`                      | Deletes the cluster, `tmp/k8s-rig`, the image `up` built and the layers that build added. Kind's node image and `kind` network stay                                                                                                                                                                               |
| `CONTAINER_ENGINE=docker …` | `podman` (default) or `docker`: the engine kind runs its node on, and the way the image is loaded. CI uses `docker`                                                                                                                                                                                               |
| `K8S_RIG_PORT=3099 …`       | A different host port. Default `3072`, inside this repo's block ([ports](./pairing-and-ports.md#host-port-map))                                                                                                                                                                                                   |

`down` leaves no image or layer of the rig's on your machine, so the next `up` builds the image again: about
3 minutes here, against 7 seconds with the layers cached. A layer that was there before `up` stays.

**The rig keeps its own kubeconfig** (`tmp/k8s-rig/kubeconfig`) and every `kubectl` also names
`--context kind-boilerplate-rig`. `kind create` would otherwise add the context to `~/.kube/config` and make it
the current one, and a later `kubectl apply` meant for another cluster would land here, or the reverse.
To poke at the cluster yourself: `kubectl --kubeconfig tmp/k8s-rig/kubeconfig --context kind-boilerplate-rig -n boilerplate get pods`.

## What `up` deploys, and why in this order

| Object                | Notes                                                                                                                                                                                                                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mongo `StatefulSet`   | `--replSet rs0`, one member; a Job initiates it. Transactions need a replica set. No TLS and no auth on the rig                                                                                                                                                                          |
| Redis `Deployment`    | `noeviction`, one instance for both Redis URLs                                                                                                                                                                                                                                           |
| `media` `StatefulSet` | Garage, the image bucket, one member. It makes the bucket and its key on first start; `setup` then switches its website on and carries the fixture images in                                                                                                                             |
| `setup` Job           | Indexes, the access bootstrap and the media bucket, once, **before** the app: compose's `depends_on: service_completed_successfully`                                                                                                                                                     |
| `NetworkPolicy` × 6   | Default-deny ingress; Mongo, Redis, `media` and `app` open only to the pods that need them ([recipe 6](../operate/deployment-hardening.md#on-kubernetes)). In place before any workload, so `setup` and `mongo-init` are on the Mongo allow list                                         |
| `Namespace`           | Labelled `pod-security.kubernetes.io/enforce: restricted`: the cluster refuses any pod that runs as root, keeps a capability, lacks a seccomp profile or mounts a host path. Every workload here already complies; the drill's throwaway probe pods set the same fields (`k8s/probe.ts`) |
| `app` × 3 + `Service` | The probes, grace period and hardening are commented in `k8s/base/app.yaml`                                                                                                                                                                                                              |
| `cron` × 1            | supercronic, `Recreate`, the crontab generated into `k8s/base/crontab` by `npm run regenerate`                                                                                                                                                                                           |
| Envoy Gateway         | The pinned release, checked against a sha256 in `rig.sh`; its proxy Service is a NodePort mapped to the host                                                                                                                                                                             |

The kind overlay also adds settings to `k8s/base/app.env` that only the rig may have: placeholder mail settings (the
app does not start without a support address, and `smtp.invalid` sends nothing), an invented operator
(`NODE_LEGAL_*`, so `GET /config` has one) and `NODE_RATE_LIMIT_MAX=1000000`, because the drill's steady load would
spend the default per-address budget and read 429.

The order is two `kubectl apply -k` calls split by the `boilerplate/stage` label, with a wait for `setup` between them.
Applying everything at once starts `app` against a database that has no indexes yet.

Why Gateway API and not Ingress: ingress-nginx is retired
([Kubernetes blog](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/)); Gateway API is the successor
standard. The Gateway objects are a Kustomize **component** (`k8s/components/gateway`), so `k8s/base` still applies on
a cluster that has no Gateway API CRDs.

::: tip The rig never waits on the Gateway's `Programmed` condition
It needs a load balancer address, and rootless kind has none. The rig waits for Envoy's Deployment and for a real
`GET /readyz` through the host port instead. cloud-provider-kind, which would supply an address, stays out.
:::

## The drill

`k8s/drill.ts`, run by `k8s/rig.sh drill`. It reuses the replicas suite's client. A build with no stream has nothing to drain, so the `retry:` of a held stream is checked only where a module adds one.

| Check                                                                            | How                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| No request fails during `kubectl rollout restart deployment/app`                 | Four loaders hit `GET /` through the edge: every answer 2xx, no reset connection                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Old pods exit 0 inside the grace period, no `Graceful shutdown timeout` log line | A pod watch records each container's exit code; a `logs -f` per old pod is searched                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Each old pod leaves the ready endpoints before it stops                          | EndpointSlices are sampled every 250 ms: the gap from "not ready" to exit must be at least a second                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Pods with no allow rule cannot reach `app`, Mongo or Redis                       | Throwaway pods (`kubectl run`, the app image, the `restricted` security fields set, label `netpol-stranger`) open a TCP connection with a 5 s timeout: a drop is a timeout. The pod runs detached, its phase is polled until `Succeeded` or `Failed`, its log is the verdict, and it is deleted either way (`k8s/probe.ts`); `kubectl run -i --rm` can lose a fast pod's output and was dropped. Pods labelled `worker`, `worker-heavy` and `cron` must still connect to Mongo and Redis, so the probe cannot pass by being broken and a missing allow entry fails |

The NetworkPolicy check runs last, because a pod labelled `app` would join the
Service's endpoints. It needs a CNI that enforces policies: kindnet, kind's default, does, on rootless podman too. With every
policy deleted the same probes connect, so the check can fail.

## What the first run showed

Measured on the rig (one node, three `app` pods), not guessed:

| Finding                                                                                           | Where it is used                                                                                 |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 5302 requests across a rolling restart, **0** non-2xx: Envoy drops a draining pod in time         | `readinessProbe` every 2 s, failing on the first miss, and the 5 s lame-duck delay               |
| An old pod leaves the ready endpoints 12–14 s before its container exits                          | Delay (5 s) plus the drain; well inside the 30 s grace period                                    |
| `app` holds ~563 MB steady and ~676 MB at peak, with the heap capped at 384 MB                    | Limit 1Gi and heap cap 640 (512Mi is OOMKilled at boot): `tsx` keeps the transpiled module graph |
| `cron` needs far more than one process: each job is its own `node` process, several fire together | Limit 4Gi; 1Gi was OOMKilled within minutes                                                      |
| `NODE_URL` and the CORS origin follow the host port                                               | The `edge-env` ConfigMap, written by `rig.sh` from `K8S_RIG_PORT`                                |

## In CI

Two tiers, because the cluster is too heavy for every PR and the drift it would catch is mostly a renamed secret.

```mermaid
flowchart LR
    PR["every PR\nci.yml, the fast suites"] --> T1["tier 1\nsecret-file parity test"]
    Weekly["Tuesday, a PR touching k8s/**, the Dockerfile\nor drill-lib.sh, or by hand"] --> T2["tier 2\nk8s-rig.yml"]
    T2 --> Rig["k8s/rig.sh run\n(Docker engine)"]
    T2 -. failed on a schedule .-> Issue["one tracking issue"]
```

| File                                                           | What it proves                                                                                                                                                                                                                                                                              |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/cross-cutting/production-topology.test.ts` (last block) | **Tier 1, every PR.** The `NODE_*_FILE` names in `k8s/base/app.env` are the compose `app` service's, each on the same file name; the secrets `k8s/rig.sh` creates are exactly the ones the manifests mount; compose declares each; `docker/boot-check.sh` sets only names the manifests set |
| `.github/workflows/k8s-rig.yml`                                | **Tier 2.** Runs `CONTAINER_ENGINE=docker npm run k8s:rig -- run` on a GitHub runner: the image builds, a cluster comes up, the manifests deploy and the drill above passes                                                                                                                 |
| `k8s/rig.sh`                                                   | What the workflow runs. Its Docker branch (`KIND_EXPERIMENTAL_PROVIDER=docker`, `kind load docker-image`) exists only for the runner; podman stays the default here                                                                                                                         |
| `docker/boot-check.sh`                                         | Not Kubernetes. It is the third place the secret names live (short file names, an explicit map in the test), so tier 1 reads it                                                                                                                                                             |

Tier 1 does not need a cluster, so a renamed variable fails the PR that renames it. Tier 2 is the only thing that
shows the manifests schedule, the probes pass and the rollout drops nothing.

**Tier 2 runs when:** every Tuesday (01:07 UTC; core's own run at 01:47), on a pull request that touches `k8s/**`, `docker/Dockerfile`, `docker/drill-lib.sh` or the
workflow, and by hand (`Actions` → `Kubernetes rig` → `Run workflow`). A failed scheduled run opens or updates one issue,
and a green one closes it, through the shared `notify-failure` action ([how](../reference/ops.md#the-red-run-alarm));
a PR run shows its own red square instead.

**It is its own workflow and gates no merge.** `ci.yml`'s `ci` aggregate cannot depend on it (`needs:` only links jobs
in the same workflow), so a red rig run shows as its own check and, on a schedule, as the tracking issue.

**kind and kubectl are downloaded on the runner**, not taken from the image: `KIND_VERSION` / `KIND_SHA256` and
`KUBECTL_VERSION` / `KUBECTL_SHA256` in the workflow, checked with `sha256sum --check` before anything is installed. A new
version: bump the pair together, from the release's own checksum file. kubectl is held to the node's minor
(`k8s/overlays/kind/kind-cluster.yaml`).

::: warning The Docker branch and the workflow are unproven until the first GitHub run
Here `docker` is the podman shim, so `CONTAINER_ENGINE=docker` on this machine does not exercise a real Docker daemon. The
podman branch is what the local rig runs; neither the Docker branch nor `k8s-rig.yml` has run yet.
:::

## Undo it

| What                                 | How                                                                                     |
| ------------------------------------ | --------------------------------------------------------------------------------------- |
| The cluster                          | `k8s/rig.sh down` (or `kind delete cluster --name boilerplate-rig`)                     |
| The image                            | `k8s/rig.sh down` removes it and the layers its build added                             |
| The node image                       | `podman rmi docker.io/kindest/node` (about 1 GB)                                        |
| The fallback files, if you made them | iptables.conf under modules-load.d, podman's containers.conf, the delegate.conf drop-in |
| kind itself                          | `sudo pacman -R kind`                                                                   |

## Read next

- [Replicas testing](./replicas-testing.md): the same rules, automated, with no cluster
- [Kubernetes](../operate/ways-to-deploy/kubernetes.md): the manifests as a starting point
- [Health checks](../operate/health-checks.md): the probes and the shutdown order
- [Scaling](../understand/scaling.md)
