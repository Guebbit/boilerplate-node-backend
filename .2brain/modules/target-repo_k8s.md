---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: k8s/
files: 23
updated: 2026-12-14T14:21:49.019847+00:00
---

# k8s/

## Purpose

`k8s/` holds everything needed to deploy the app on Kubernetes and to exercise that deployment locally. It contains Kustomize manifests for the full stack (app, workers, cron, Mongo, Redis, media bucket), an optional Gateway API component for public traffic, a kind-cluster overlay, and a script-driven "rig" that runs a rolling-restart drill against a real cluster. The manifests mirror the compose setup (e.g. `compose.production.yaml`), and each file's comments say which compose service it corresponds to.

## Key parts

- **`base/` workloads**: plain objects that apply on any cluster, with no CRDs or ingress controller needed.
  - `app.yaml`: the HTTP API as a three-replica Deployment, plus a Service and a PVC.
  - `worker.yaml` and `worker-heavy.yaml`: queue consumers that use the same image as `app` with a different entry point. The heavy worker (`NODE_WORKER_ROLE=heavy`) takes only the CPU- and memory-bound channels.
  - `cron.yaml`: a single supercronic Deployment that runs the scheduled jobs.
  - `setup.yaml`: a one-time Job for Mongo indexes, access-data bootstrap and media bucket sync, run before the app rolls out.
- **`base/` data services**:
  - `mongo.yaml`: a one-member replica set, because the app uses transactions.
  - `cache.yaml`: non-persistent Redis with eviction disabled.
  - `media.yaml`: a single-node Garage (S3-compatible) StatefulSet that stores promoted images, so replicas can share them.
- **`base/` cluster policy**:
  - `namespace.yaml`: the `boilerplate` namespace with the Pod Security `restricted` profile.
  - `networkpolicy.yaml`: ingress default-deny plus narrow allows. Egress is left open.
  - `kustomization.yaml`: the entry point (`kubectl apply -k k8s/base`).
- **`components/gateway/`**: an opt-in Kustomize Component with a Gateway, an HTTPRoute (`/images/` goes to the media bucket, everything else to `app`) and NetworkPolicies for the proxy pods. It is kept out of `base` so that `base` still works without Gateway API CRDs. The proxy selectors are deliberately not named, so each overlay must patch them in.
- **`overlays/kind/`**: the local-cluster overlay. It composes `base`, the gateway component and Envoy Gateway (a `GatewayClass` plus an `EnvoyProxy` that makes the Service a fixed NodePort, since rootless kind has no load balancer). `kind-cluster.yaml` is read directly by `kind create cluster` and is not a Kustomize resource.
- **`rig.sh`, `drill.ts`, `probe.ts`**: `rig.sh` builds the image, creates the kind cluster, installs Envoy Gateway, deploys, runs the drill and tears everything down. It supports rootless podman or Docker (`CONTAINER_ENGINE=docker`). `drill.ts` does a rolling restart of `app` under traffic and checks the shutdown and drain behaviour. `probe.ts` runs a TCP probe from a throwaway pod so the drill can check NetworkPolicy behaviour.
- **`.kube-linter.yaml`**: kube-linter config. The `kube-linter` CI job in `ci.yml` runs it against `base` and `overlays/kind`. Defaults stay on, so any new finding fails the job.

## How it connects

- **Repository root**: the `kube-linter` job in `ci.yml` lints this module. `rig.sh` builds the application image from the repo, and the manifests mirror root-level compose files such as `compose.production.yaml`. `docker/mongo-rs-init.sh` is the compose equivalent of the Mongo init Job. Pointers to `docs/operate/deployment-hardening.md` also appear here.
- **`src/infrastructure/adapters/`**: no direct code link is documented. The manifests provide the backing services (Mongo, Redis, RabbitMQ-consumed jobs, the S3-compatible media bucket) that those adapters presumably talk to. Settings such as `NODE_RABBITMQ_URL` and `NODE_DB_URI` choose which are used. `worker.yaml` runs `src/worker.ts`.

## Where to start

- `k8s/rig.sh`: shows the whole flow end to end (build, cluster, Envoy Gateway, deploy, drill, teardown).
- `k8s/base/kustomization.yaml`, then `k8s/base/app.yaml`: the list of base resources, then the core workload that the other manifests support.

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
- `k8s/.kube-linter.yaml` — Configuration for kube-linter, the Kubernetes manifest linter. It is run by the `kube-linter` job of `ci.yml` against `k8s/base` and `k8s/overlays/kind`. Default checks stay enabled, and a check is excluded here only when it does not apply to this project. Any new finding therefore fails the CI job.
- `k8s/base/app.yaml` — Defines the `app` workload (the HTTP API) for the Kubernetes base: a three-replica Deployment, a ClusterIP Service in front of it, and a PersistentVolumeClaim for stored files. Its comments say that each setting mirrors an answer the compose file gives elsewhere (e.g. `x-hardening` in `compose.production.yaml`).
- `k8s/base/cache.yaml` — Kubernetes manifest for the Redis instance that backs the app's cache, rate-limit counters, and idempotency/session claims. It runs as a single, non-persistent instance in the base kustomization. Eviction is disabled because counters and single-use claims must never be dropped.
- `k8s/base/cron.yaml` — Defines the `cron` Deployment: a single pod that runs supercronic as the scheduler for the module-declared jobs, using the app image. It is one Deployment rather than a CronJob per schedule, so every job shares one environment, the same volumes and the same health check as compose's `cron` service.
- `k8s/base/kustomization.yaml` — Kustomize entry point for the app's base Kubernetes manifests. It lets `kubectl apply -k k8s/base` deploy the app as plain objects on any cluster, with no Gateway API, ingress controller or CRD. Public traffic exposure and the local test cluster are layered on separately (`k8s/components/gateway/`, `k8s/overlays/kind/`).
- `k8s/base/media.yaml` — Defines the media bucket: a single-node Garage (S3-compatible) StatefulSet plus a ClusterIP Service. It holds every promoted image, so images no longer live on the `data` claim and any number of app replicas can share them. Compose's `media` service (compose.production.yaml) is the equivalent.
- `k8s/base/mongo.yaml` — Defines the MongoDB deployment for the Kubernetes base as a one-member replica set (`--replSet rs0`). The app uses transactions, which require a replica set even with a single node. There is no TLS and no auth, because the rig has one namespace, one node, and nothing published. A deployment can bring its own managed Mongo by setting `NODE_DB_URI`. `docker/mongo-rs-init.sh` is the compose equivalent of the init Job here.
- `k8s/base/namespace.yaml` — Defines the `boilerplate` Kubernetes Namespace that holds the whole stack, and applies the Pod Security Admission `restricted` profile to it. Keeping everything in one namespace means `kubectl delete namespace boilerplate` removes all resources, including persistent volume claims.
- `k8s/base/networkpolicy.yaml` — Defines the ingress-only NetworkPolicies for the namespace: a default deny for all pods, plus narrow allow rules for Mongo, the cache (Redis), and the media bucket. Egress is deliberately left open (the app needs the SMTP host, OAuth providers and webhook subscribers). Default-deny egress is left to recipe 5 of `docs/operate/deployment-hardening.md`.
- `k8s/base/setup.yaml` — A Kubernetes `Job` named `setup` that runs one-time release setup before the app rolls out: syncing Mongo indexes, bootstrapping access data, and syncing the media bucket's website config and fixture images. It is the Kubernetes counterpart of compose's `setup` service.
- `k8s/base/worker-heavy.yaml` — Kustomize base manifest for `worker-heavy`, the CPU- and memory-bound queue consumer (image digests, whole-account exports). It runs the same image and entry point as `worker`, but with `NODE_WORKER_ROLE=heavy` it consumes only the heavy channels, so bursts of uploads never starve light jobs such as reset mail. It processes one job at a time under a memory cap. The file holds a Deployment and a metrics Service.
- `k8s/base/worker.yaml` — Kustomize base manifest for the queue consumers. It defines a `worker` Deployment and a `worker` Service. The worker runs the same image as `app` (`boilerplate-app`) but with a different entry point (`src/worker.ts`), and it takes the jobs `app` publishes (emails, image digests, webhook deliveries). It only has work to do when a broker is configured. Without `NODE_RABBITMQ_URL` in the app's env config, the app runs jobs in-process, and this pod starts, consumes nothing and stays healthy.
- `k8s/components/gateway/gateway.yaml` — Defines the Gateway API `Gateway` named `app`, the single entry point for traffic into the rig. It exposes one plain-HTTP listener. TLS is deliberately left out: a real deployment supplies its own Gateway with a certificate and an https listener.
- `k8s/components/gateway/httproute.yaml` — Gateway API `HTTPRoute` named `app` that routes traffic arriving at the gateway. Requests under `/images/` go to the media bucket's web endpoint. Everything else goes to the `app` Service.
- `k8s/components/gateway/kustomization.yaml` — A Kustomize `Component` that bundles the Gateway API resources for public traffic: a Gateway (entry point) and an HTTPRoute (path-to-Service mapping), plus a NetworkPolicy. It is kept out of `base` so that `base` still applies on clusters without Gateway API CRDs. An overlay opts in by including this component and naming the GatewayClass.
- `k8s/components/gateway/networkpolicy.yaml` — Defines two NetworkPolicies that let the Gateway's proxy pods reach the `app` and `media` workloads. A base policy elsewhere denies all other ingress to them. The proxy runs in the Gateway controller's namespace with controller-chosen labels, so this file deliberately names none of them. Each overlay must patch in the real selectors.
- `k8s/drill.ts` — A command-line drill, run by `k8s/rig.sh drill` against the kind cluster that `rig.sh up` created. It performs a rolling restart of `app` under steady traffic, then checks that the shutdown and drain behaviour holds. It prints each verdict and exits 1 when a check fails.
- `k8s/overlays/kind/envoyproxy.yaml` — Defines an Envoy Gateway `EnvoyProxy` resource named `rig` that configures how the Envoy data-plane Service is created in the kind overlay. Rootless kind has no load balancer, so a Gateway never reaches `Programmed` and a `LoadBalancer` Service would stay `<pending>`. The file therefore makes Envoy's Service a `NodePort` on a fixed port.
- `k8s/overlays/kind/gatewayclass.yaml` — Declares the Gateway API `GatewayClass` that Envoy Gateway serves in the kind (local cluster) overlay. It binds the class to an `EnvoyProxy` resource that supplies the proxy's settings.
- `k8s/overlays/kind/kind-cluster.yaml` — Configuration for the single-node kind cluster used for local development. It is not a Kustomize resource: it is read directly by `kind create cluster --config`, even though it sits in the `kind` overlay directory. Its header comment says `k8s/rig.sh` creates the cluster from it.
- `k8s/overlays/kind/kustomization.yaml` — Kustomize overlay for the local kind test cluster. It composes the base manifests, the gateway component, and Envoy Gateway as the controller. It is not meant for real clusters: it has no TLS, uses a NodePort and a throwaway Mongo. The Envoy Gateway CRDs and controller must be installed first. The header says `k8s/rig.sh` does this, using a pinned release checked against a sha256.
- `k8s/probe.ts` — Runs a single TCP connectivity probe from a throwaway pod inside the rig's namespace, so the drill can check NetworkPolicy behavior. It avoids `kubectl run -i --rm` because its attach can lose output when the pod finishes before the stream attaches (it exits 0 with nothing printed, which happened with nine probes running at once). Instead the pod runs detached, its phase is polled, and its log is read afterwards.
- `k8s/rig.sh` — A Bash driver that stands up a real Kubernetes cluster (via kind) on the local machine so a rolling restart of the app can be observed and tested against real infrastructure. It builds the image, creates the cluster, installs Envoy Gateway, deploys the app, runs the drill, and tears everything down. It runs under rootless podman locally, or Docker on a GitHub runner (`CONTAINER_ENGINE=docker`).

---
[[target-repo_INDEX|← target-repo index]]
