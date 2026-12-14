---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: k8s/
files: 23
updated: 2026-12-14T09:37:02.382808+00:00
---

# k8s/

## Purpose

`k8s/` holds the Kubernetes form of the stack. It has plain Kustomize manifests that apply to any cluster, an optional Gateway API component for public traffic, and a `kind` overlay with scripts for a local test cluster. Its main use is a "rig": a real cluster where a rolling restart of the app can be observed and tested, with the same services as the Docker Compose setup.

## Key parts

- **`base/` workloads**
  - `app.yaml`: three-replica `app` Deployment, a ClusterIP Service and a PVC.
  - `worker.yaml`: the queue consumer. It uses the same image as `app` but starts `src/worker.ts`.
  - `worker-heavy.yaml`: the same image and entry point with `NODE_WORKER_ROLE=heavy`. It runs CPU- and memory-bound jobs one at a time so they don't starve light jobs.
  - `cron.yaml`: one supercronic scheduler container that runs the module-declared jobs.
  - `setup.yaml`: a once-per-release `Job` that syncs Mongo indexes and prepares the media bucket.
- **`base/` backing services**
  - `mongo.yaml`: a one-member replica set (`rs0`), because the app uses transactions. There is no auth or TLS.
  - `cache.yaml`: a single non-persistent Redis.
  - `media.yaml`: a single-node Garage S3-compatible StatefulSet that holds promoted images, so app replicas can share them.
- **`base/` namespace and policy**
  - `namespace.yaml`: the `boilerplate` namespace, with Pod Security Admission enforced at `restricted`.
  - `networkpolicy.yaml`: default-deny ingress, with allowances to Mongo, Redis and media. Egress is left open.
  - `kustomization.yaml`: the entry point (`kubectl apply -k k8s/base`).
- **`components/gateway/`**: an opt-in Kustomize Component with a Gateway, an HTTPRoute and NetworkPolicies. `/images/` routes to the media bucket and everything else to `app`. It is kept out of `base` so `base` works without Gateway API CRDs. The proxy-pod policy leaves placeholders for each overlay to patch.
- **`overlays/kind/`**: composes `base`, the gateway component and Envoy Gateway (`gatewayclass.yaml`, `envoyproxy.yaml`). The proxy Service is a fixed-port `NodePort` because rootless kind has no load balancer. `kind-cluster.yaml` is the kind config, not a Kustomize resource.
- **Rig tooling**
  - `rig.sh`: builds the image, creates the kind cluster with its own kubeconfig, installs Envoy Gateway, deploys, and runs the drill.
  - `drill.ts`: restarts `app` under steady traffic, then checks NetworkPolicy behavior. It exits 1 on any failure.
  - `probe.ts`: runs a TCP probe from a throwaway pod for the drill.
- **`.kube-linter.yaml`**: kube-linter config for the CI job on `base` and `overlays/kind`. Default checks stay on, and each exclusion records its reason.

## How it connects

- **Repository root**: the manifests mirror the Compose services (`app`, `worker`, `worker-heavy`, `cron`, `setup`, `media`). The media comment cites `compose.production.yaml`. CI's `ci.yml` runs the kube-linter job against `k8s/base` and `k8s/overlays/kind`, and `rig.sh` builds the runtime image the workloads use.
- **`docs/understand/defences/`**: the pod security, NetworkPolicy and default-deny setup sits alongside the defences docs. The `docs/` pages the files cite are `docs/operate/deployment-hardening.md` (default-deny egress, recipe 5) and `docs/operate/hosting.md`.
- **`src/infrastructure/adapters/`**: the app uses Mongo (including transactions), Redis, S3-compatible media, SMTP and webhooks. The Mongo, Redis and media manifests here supply those backends. The app tolerates a Redis restart.

## Where to start

- `k8s/base/kustomization.yaml`: shows what makes up the base stack and how overlays and components attach.
- `k8s/rig.sh`: shows the local workflow end to end (build, cluster, Envoy Gateway, deploy, drill).

## Connected modules
```mermaid
flowchart LR
    m_k8s["k8s/"]
    m_docs_understand_defences["docs/understand/defences/<br/>20 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_k8s --- m_docs_understand_defences
    m_k8s --- m_src_infrastructure_adapters
    style m_k8s stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_understand_defences|docs/understand/defences/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]]

## Files
- `k8s/.kube-linter.yaml` — Configuration for kube-linter, the Kubernetes manifest linter. It runs in the `kube-linter` job of `ci.yml` against `k8s/base` and `k8s/overlays/kind`. Default checks stay on, so any new finding fails the job. A check is excluded here only when it doesn't apply, and the reason is recorded next to it.
- `k8s/base/app.yaml` — Defines the HTTP API workload in the base Kubernetes manifests: a three-replica `app` Deployment, a ClusterIP Service in front of it, and a PersistentVolumeClaim for stored files and quarantine. Its comments tie each setting to the Docker Compose equivalent and to the app's shutdown, health and memory behavior.
- `k8s/base/cache.yaml` — Defines the Redis instance, as a Deployment plus a ClusterIP Service, that backs the app's cache, rate-limit counters, and idempotency/session claims. It is a single, non-persistent instance. A restart empties it, and the file's header comment says the app tolerates that.
- `k8s/base/cron.yaml` — Defines the `cron` Deployment: a single supercronic scheduler that runs the module-declared jobs against the app image. It is a single long-lived container, not one Kubernetes `CronJob` per schedule. That gives every job the same environment, volumes and health check as compose's `cron` service.
- `k8s/base/kustomization.yaml` — Kustomize entry point for the plain-Kubernetes form of the app. `kubectl apply -k k8s/base` works on any cluster, with no Gateway API, ingress controller or CRD. Public traffic comes from a component (`k8s/components/gateway/`) or the deployer's own Ingress. The local test cluster is `k8s/overlays/kind/`.
- `k8s/base/media.yaml` — Defines the media bucket: a single-node Garage (S3-compatible) store, deployed as a one-replica StatefulSet with a ClusterIP Service. It holds every promoted image, so images no longer live on the `data` claim and any number of app replicas can share them. It mirrors Compose's `media` service (`compose.production.yaml`).
- `k8s/base/mongo.yaml` — Kustomize base manifest that runs MongoDB on the rig as a one-member replica set (`rs0`). The app uses transactions, which require a replica set even with a single node. There is no TLS and no auth, because the rig is one namespace, one node, and nothing is published. A real deployment supplies its own managed Mongo and sets `NODE_DB_URI`. The file's header comment calls it the Kubernetes counterpart of the compose init script.
- `k8s/base/namespace.yaml` — Defines the `boilerplate` Kubernetes Namespace that holds the whole stack, and labels it with Pod Security Admission enforcement at the `restricted` level. Keeping everything in one namespace means `kubectl delete namespace boilerplate` removes all of it, including persistent volume claims.
- `k8s/base/networkpolicy.yaml` — Defines the ingress-only NetworkPolicies for the namespace. It denies all pod-to-pod ingress by default, then allows specific workloads to reach Mongo, Redis (`cache`) and the media bucket. Egress is left open on purpose, because the app needs the SMTP host, OAuth providers and webhook subscribers. The file's header points to recipe 5 of `docs/operate/deployment-hardening.md` for default-deny egress.
- `k8s/base/setup.yaml` — A Kubernetes `Job` named `setup` that runs the one-off database and media preparation steps once per release, before the app rolls out. It is the Kubernetes counterpart of compose's `setup` service. It syncs Mongo indexes and prepares the `media` bucket's website and fixture images.
- `k8s/base/worker-heavy.yaml` — A Kubernetes `Deployment` for the CPU- and memory-bound queue consumers (image digests, whole-account exports). It runs one job at a time under a memory cap. It exists so that bursts of heavy work don't starve light jobs such as mail, which the `worker` deployment handles. It uses the same image and entry point as `worker`. Only `NODE_WORKER_ROLE=heavy` differs. Compose has an equivalent `worker-heavy` service.
- `k8s/base/worker.yaml` — Kubernetes Deployment for `worker`, the queue consumer. `app` publishes jobs (emails, image digests, webhook deliveries) and this pod takes them. It uses the same image as `app` (`boilerplate-app`) but starts a different entry point, `src/worker.ts`. It mirrors Compose's `worker` service.
- `k8s/components/gateway/gateway.yaml` — Defines the Kubernetes Gateway API `Gateway` named `app`, the cluster entry point for traffic. It exposes a single plain-HTTP listener. TLS (a certificate and an https listener) is left to the real deployment's own Gateway, so this rig has none.
- `k8s/components/gateway/httproute.yaml` — Gateway API `HTTPRoute` named `app` that routes traffic arriving at the gateway. Requests under `/images/` go to the media bucket's web endpoint, and all other requests go to the `app` Service.
- `k8s/components/gateway/kustomization.yaml` — A Kustomize `Component` that bundles public-traffic routing through the Kubernetes Gateway API: a Gateway (the entry point) and an HTTPRoute (which Service gets which path), plus a network policy. It is a component rather than part of `base` so that `base` still applies on clusters without Gateway API CRDs. An overlay opts in by including this component and naming the GatewayClass.
- `k8s/components/gateway/networkpolicy.yaml` — A Kustomize component file that defines two NetworkPolicies allowing the Gateway's proxy pods to reach the `app` and `media` workloads. The base policy (`k8s/base/networkpolicy.yaml`) denies all other ingress to them. The proxy runs in the Gateway controller's namespace with controller-chosen labels, so this file deliberately names none and leaves placeholders for each overlay to patch.
- `k8s/drill.ts` — A command-line script that `k8s/rig.sh drill` runs against the kind cluster that `rig.sh up` created. It does a rolling restart of the `app` deployment while steady traffic hits the edge, then checks NetworkPolicy behavior. It exits 1 if any check fails. The module doc points to `docs/operate/hosting.md`.
- `k8s/overlays/kind/envoyproxy.yaml` — Defines an `EnvoyProxy` resource (`gateway.envoyproxy.io/v1alpha1`) named `rig` that customizes the Service Envoy Gateway generates for the data plane in the kind overlay. Rootless kind has no load balancer, so a Gateway never reaches `Programmed` and a `LoadBalancer` Service would stay `<pending>`. This file makes the Service a `NodePort` on a fixed port instead.
- `k8s/overlays/kind/gatewayclass.yaml` — Defines a Gateway API `GatewayClass` named `eg` for the kind overlay. It declares that Envoy Gateway's controller serves this class and points to an `EnvoyProxy` resource that supplies the proxy settings.
- `k8s/overlays/kind/kind-cluster.yaml` — Kind cluster configuration for the one-node local cluster, read by `kind create cluster --config`. It is not a Kustomize resource, even though it sits in the overlay directory. Its header says the cluster is created by `k8s/rig.sh`, which swaps the host port when `K8S_RIG_PORT` is set.
- `k8s/overlays/kind/kustomization.yaml` — Kustomize overlay for the local test cluster (a kind cluster). It composes the shared `base`, the `gateway` component, and Envoy Gateway as the Gateway API controller, and patches the result to fit that environment. It is not meant for a real cluster: it has no TLS, uses a NodePort and a throwaway Mongo.
- `k8s/probe.ts` — Runs a single TCP connectivity probe from a throwaway pod inside the rig's namespace, for the drill's NetworkPolicy checks. The pod runs detached, its phase is polled, and its log is read afterwards. This replaces `kubectl run -i --rm`, whose attach can lose the pod's output and exit 0 with nothing printed. That happened when nine probes ran at once.
- `k8s/rig.sh` — A Bash script that builds a real local Kubernetes cluster (kind) so a rolling restart of the app can be observed and tested. It builds the runtime image, creates the cluster, installs the Envoy Gateway controller, deploys the app, and runs a drill against it. The cluster uses its own kubeconfig (`tmp/k8s-rig/kubeconfig`) and never touches the user's default kubeconfig or current context.

---
[[target-repo_INDEX|← target-repo index]]
