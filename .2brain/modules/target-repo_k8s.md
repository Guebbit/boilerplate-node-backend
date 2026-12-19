---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: k8s/
files: 23
updated: 2026-12-19T04:53:01.423256+00:00
---

# k8s/

## Purpose

`k8s/` holds the Kubernetes deployment of the app, plus a local kind-based test rig. The base is plain Kubernetes with no CRDs, so `kubectl apply -k k8s/base` works on any cluster. A Gateway API component and a kind overlay sit on top of it. The rig exists to show, on a real cluster, that rolling restarts, graceful shutdown and network isolation actually work.

## Key parts

- **Base workloads (`base/`)**
  - `app.yaml`: the HTTP API Deployment (3 replicas), its ClusterIP Service and the `data` PVC.
  - `worker.yaml` and `worker-heavy.yaml`: queue consumers running the same `boilerplate-app` image with a different entry point. The heavy variant differs only by `NODE_WORKER_ROLE=heavy` and runs under a memory cap.
  - `cron.yaml`: a single-replica Deployment running supercronic, not a CronJob per schedule.
  - `setup.yaml`: a once-per-release Job that syncs Mongo indexes and prepares the media bucket.
- **Base backing services (`base/`)**
  - `mongo.yaml`: one-member replica set `rs0`, needed for transactions, with no TLS or auth.
  - `cache.yaml`: non-persistent Redis.
  - `media.yaml`: single-node Garage S3 store as a StatefulSet.
  - A real deployment supplies its own managed Mongo via `NODE_DB_URI`.
- **Isolation (`base/`)**
  - `namespace.yaml`: the `boilerplate` namespace, with Pod Security Admission at `restricted`.
  - `networkpolicy.yaml`: default-deny ingress plus specific allows. Egress is left open.
  - `kustomization.yaml`: the entry point.
- **Gateway component (`components/gateway/`)**
  - A Gateway with a plain-HTTP listener.
  - An HTTPRoute that sends `/images/` to the media bucket and everything else to `app`.
  - NetworkPolicies for the proxy pods, with placeholders each overlay patches.
  - It is a component so `base` still applies on clusters without Gateway API CRDs.
- **kind overlay (`overlays/kind/`)**
  - Combines base, the gateway component and Envoy Gateway.
  - `gatewayclass.yaml` and `envoyproxy.yaml` define the class and make the proxy Service a fixed NodePort, because rootless kind has no load balancer.
  - `kind-cluster.yaml` is the kind config, not a Kustomize resource.
  - Test-only: no TLS and a throwaway Mongo.
- **Rig tooling**
  - `rig.sh`: creates the kind cluster under podman or Docker, with its own kubeconfig at `tmp/k8s-rig/kubeconfig`, and deploys the app.
  - `drill.ts`: rolling-restarts `app` under steady traffic and checks the NetworkPolicy rules. It exits 1 on failure.
  - `probe.ts`: runs a TCP probe from a throwaway pod for the drill.
- **`.kube-linter.yaml`**: lint config used by the `kube-linter` CI job on `base` and `overlays/kind`. Default checks stay on, and each exclusion records its reason.

## How it connects

- **Repository root:** the manifests mirror the compose setup (`app`, `worker`, `cron`, `setup`, `media`), and the comments tie settings to `docker/Dockerfile` and `compose.production.yaml`. CI (`ci.yml`) lints the manifests. Docs in `docs/operate/` (`hosting.md`, `deployment-hardening.md`) cover the drill and egress hardening.
- **`src/infrastructure/adapters/`:** there is no direct code link in the evidence. The manifests deploy the services those adapters talk to: Mongo, the Redis cache (rate limits, idempotency, sessions) and the S3-compatible media store. They also supply the SMTP, OAuth and webhook egress the app needs.

## Where to start

- `k8s/base/kustomization.yaml`: lists what the base contains and how the gateway component and kind overlay layer on it.
- `k8s/rig.sh`: shows how the local cluster is built and deployed, and how to run the drill against it.

## Connected modules
```mermaid
flowchart LR
    m_k8s["k8s/"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_k8s --- m_src_infrastructure_adapters
    style m_k8s stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]]

## Files
- `k8s/.kube-linter.yaml` — Configuration for kube-linter, the Kubernetes manifest linter. It runs in the `kube-linter` job of `ci.yml` against `k8s/base` and `k8s/overlays/kind`. Default checks stay on, so any new finding fails the job. A check is excluded here only when it doesn't apply, and the reason is recorded next to it.
- `k8s/base/app.yaml` — Defines the HTTP API workload for the Kubernetes base layer. It holds three resources: the `app` Deployment (3 replicas), a ClusterIP Service in front of it, and the `data` PersistentVolumeClaim. The inline comments tie each setting to its compose-file counterpart, to `docker/Dockerfile`, or to the app's shutdown and health behavior.
- `k8s/base/cache.yaml` — Defines the in-cluster Redis used for the cache, rate-limit counters, and idempotency/session claims. It's a single, non-persistent instance: a `Deployment` plus a `ClusterIP` `Service`, both named `cache`.
- `k8s/base/cron.yaml` — Defines the single-replica `cron` Deployment. It runs supercronic, which schedules the module-declared jobs against the same app image (`boilerplate-app`) as the main app. It is one Deployment, not a CronJob per schedule. That way every job shares one environment, set of volumes and health check, which mirrors compose's `cron` service.
- `k8s/base/kustomization.yaml` — Kustomize entry point for the plain-Kubernetes form of the app. `kubectl apply -k k8s/base` works on any cluster, with no Gateway API, ingress controller or CRD. Public traffic comes from a component (`k8s/components/gateway/`) or the deployer's own Ingress. The local test cluster is `k8s/overlays/kind/`.
- `k8s/base/media.yaml` — Defines the media bucket: a single-node Garage (S3-compatible) store, deployed as a one-replica StatefulSet with a ClusterIP Service. It holds every promoted image, so images no longer live on the `data` claim and any number of app replicas can share them. It mirrors Compose's `media` service (`compose.production.yaml`).
- `k8s/base/mongo.yaml` — Kustomize base manifest that runs MongoDB on the rig as a one-member replica set (`rs0`). The app uses transactions, which require a replica set even with a single node. There is no TLS and no auth, because the rig is one namespace, one node, and nothing is published. A real deployment supplies its own managed Mongo and sets `NODE_DB_URI`. The file's header comment calls it the Kubernetes counterpart of the compose init script.
- `k8s/base/namespace.yaml` — Defines the `boilerplate` Kubernetes Namespace that holds the whole stack, and labels it with Pod Security Admission enforcement at the `restricted` level. Keeping everything in one namespace means `kubectl delete namespace boilerplate` removes all of it, including persistent volume claims.
- `k8s/base/networkpolicy.yaml` — Defines the namespace's ingress firewall as Kubernetes `NetworkPolicy` objects: deny all pod-to-pod ingress by default, then allow specific workloads to reach Mongo, the cache and the media bucket. Egress is left open (the app needs SMTP, OAuth providers and webhook subscribers). The file points to recipe 5 of `docs/operate/deployment-hardening.md` for default-deny egress.
- `k8s/base/setup.yaml` — A Kubernetes `Job` named `setup` that runs the one-off database and media preparation steps once per release, before the app rolls out. It is the Kubernetes counterpart of compose's `setup` service. It syncs Mongo indexes and prepares the `media` bucket's website and fixture images.
- `k8s/base/worker-heavy.yaml` — A Kubernetes `Deployment` for the CPU- and memory-bound queue consumers (image digests, whole-account exports). It runs one job at a time under a memory cap. It exists so that bursts of heavy work don't starve light jobs such as mail, which the `worker` deployment handles. It uses the same image and entry point as `worker`. Only `NODE_WORKER_ROLE=heavy` differs. Compose has an equivalent `worker-heavy` service.
- `k8s/base/worker.yaml` — Kustomize base Deployment for `worker`, the queue consumers. `app` publishes a job (an email, an image digest, a webhook delivery) and this pod takes it. It runs the same image as `app` (`boilerplate-app`) with a different entry point, `src/worker.ts`. It mirrors Compose's `worker` service.
- `k8s/components/gateway/gateway.yaml` — Defines the Kubernetes Gateway API `Gateway` named `app`, the cluster entry point for traffic. It exposes a single plain-HTTP listener. TLS (a certificate and an https listener) is left to the real deployment's own Gateway, so this rig has none.
- `k8s/components/gateway/httproute.yaml` — Gateway API `HTTPRoute` named `app` that routes traffic arriving at the gateway. Requests under `/images/` go to the media bucket's web endpoint, and all other requests go to the `app` Service.
- `k8s/components/gateway/kustomization.yaml` — A Kustomize `Component` that bundles public-traffic routing through the Kubernetes Gateway API: a Gateway (the entry point) and an HTTPRoute (which Service gets which path), plus a network policy. It is a component rather than part of `base` so that `base` still applies on clusters without Gateway API CRDs. An overlay opts in by including this component and naming the GatewayClass.
- `k8s/components/gateway/networkpolicy.yaml` — A Kustomize component file that defines two NetworkPolicies allowing the Gateway's proxy pods to reach the `app` and `media` workloads. The base policy (`k8s/base/networkpolicy.yaml`) denies all other ingress to them. The proxy runs in the Gateway controller's namespace with controller-chosen labels, so this file deliberately names none and leaves placeholders for each overlay to patch.
- `k8s/drill.ts` — A command-line script (run via `k8s/rig.sh drill` against the kind cluster that `rig.sh up` created) that performs a rolling restart of the `app` deployment under steady traffic and checks the NetworkPolicy rules. It exits 1 when a check fails. It exists to prove graceful shutdown and network isolation actually work in the cluster. The related doc is `docs/operate/hosting.md`.
- `k8s/overlays/kind/envoyproxy.yaml` — Defines an `EnvoyProxy` resource (`gateway.envoyproxy.io/v1alpha1`) named `rig` that customizes the Service Envoy Gateway generates for the data plane in the kind overlay. Rootless kind has no load balancer, so a Gateway never reaches `Programmed` and a `LoadBalancer` Service would stay `<pending>`. This file makes the Service a `NodePort` on a fixed port instead.
- `k8s/overlays/kind/gatewayclass.yaml` — Defines a Gateway API `GatewayClass` named `eg` for the kind overlay. It declares that Envoy Gateway's controller serves this class and points to an `EnvoyProxy` resource that supplies the proxy settings.
- `k8s/overlays/kind/kind-cluster.yaml` — Kind cluster configuration for the one-node local cluster, read by `kind create cluster --config`. It is not a Kustomize resource, even though it sits in the overlay directory. Its header says the cluster is created by `k8s/rig.sh`, which swaps the host port when `K8S_RIG_PORT` is set.
- `k8s/overlays/kind/kustomization.yaml` — Kustomize overlay for the local test cluster (kind). It combines `base`, the `gateway` component, and Envoy Gateway as the controller, then patches the result for a single-node rig. It is not meant for a real cluster: it has no TLS, uses a NodePort, and uses a throwaway Mongo.
- `k8s/probe.ts` — Runs a single TCP connectivity probe from a throwaway pod inside the rig's namespace, for the drill's NetworkPolicy checks. The pod runs detached, its phase is polled, and its log is read afterwards. This replaces `kubectl run -i --rm`, whose attach can lose the pod's output and exit 0 with nothing printed. That happened when nine probes ran at once.
- `k8s/rig.sh` — A Bash script that builds a real Kubernetes environment on the local machine using kind (Kubernetes in a container). It deploys the app there so a rolling restart, stream drain and network-policy behavior can be observed and checked. It runs under rootless podman by default, or under Docker on a GitHub runner (`CONTAINER_ENGINE=docker`). The cluster has its own kubeconfig at `tmp/k8s-rig/kubeconfig`, so the user's default kubeconfig and current context are never touched.

---
[[target-repo_INDEX|← target-repo index]]
