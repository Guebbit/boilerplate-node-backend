---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: k8s/
files: 23
updated: 2026-12-19T06:41:40.148429+00:00
---

# k8s/

## Purpose

`k8s/` holds the Kubernetes deployment of the app, plus a local test rig. It has Kustomize manifests for the whole stack (the HTTP API, workers, cron, Mongo, Redis and a Garage S3 media bucket). It also has a kind-based setup that stands up a real cluster so rolling restarts and network isolation can be tested against real infrastructure. Each base manifest is written as the Kubernetes counterpart of a compose service.

## Key parts

- **`base/`** is the Kustomize base. `kubectl apply -k k8s/base` deploys it as plain objects, with no Gateway API, ingress controller or CRD needed.
  - `namespace.yaml` creates the `boilerplate` namespace with the Pod Security `restricted` profile.
  - `app.yaml` defines the three-replica API Deployment, its Service and a PVC.
  - `worker.yaml` and `worker-heavy.yaml` are queue consumers that run the app image with a different entry point. The heavy worker takes only the heavy channels, so bursts of uploads don't starve light jobs.
  - `cron.yaml` is a single supercronic pod that schedules the module-declared jobs.
  - `setup.yaml` is a one-time Job that syncs Mongo indexes, bootstraps access data and syncs the media bucket config before the app rolls out.
  - `mongo.yaml` is a one-member replica set, because the app uses transactions. `cache.yaml` is a single non-persistent Redis. `media.yaml` is a single-node Garage StatefulSet that holds images so any number of app replicas can share them.
  - `networkpolicy.yaml` sets default-deny ingress plus three allow rules. Egress is left open.
- **`components/gateway/`** is an opt-in Kustomize Component for public traffic. It has a `Gateway` with one plain-HTTP listener and an `HTTPRoute` that sends `/images/` to the media bucket and everything else to `app`. Its NetworkPolicies let the proxy pods reach `app` and `media`, and each overlay must patch in the real selectors. It is kept out of `base` so `base` still applies on clusters without Gateway API CRDs.
- **`overlays/kind/`** is the local test cluster overlay. It combines `base`, the gateway component and Envoy Gateway. `envoyproxy.yaml` and `gatewayclass.yaml` configure Envoy with a fixed-port NodePort, because rootless kind has no load balancer. `kind-cluster.yaml` is read directly by `kind create cluster` and is not a Kustomize resource. The overlay is not meant for real clusters.
- **Rig scripts**
  - `rig.sh` builds the image, creates the kind cluster, installs a pinned and sha256-checked Envoy Gateway, deploys, runs the drill and tears down. It runs under rootless podman or Docker (`CONTAINER_ENGINE=docker`).
  - `drill.ts` does a rolling restart of `app` under steady traffic and checks drain behavior and network isolation. It exits 1 on any failure.
  - `probe.ts` runs one TCP probe from a throwaway pod, so the drill can check NetworkPolicy behavior.
- **`.kube-linter.yaml`** configures kube-linter, which the `kube-linter` job in `ci.yml` runs against `k8s/base` and `k8s/overlays/kind`. Checks are excluded only when they don't apply, so any new finding fails CI.

## How it connects

- **Repository root:** the manifests mirror the compose setup, for example `compose.production.yaml`'s `x-hardening` and the `docker/mongo-rs-init.sh` equivalent. The CI workflow `ci.yml` lints this module. The manifests run the root-built `boilerplate-app` image, and the worker and cron pods use the same image with different entry points such as `src/worker.ts`. `rig.sh` builds that image. The network policy comments point to `docs/operate/deployment-hardening.md`.
- **`src/infrastructure/adapters/`:** the manifests provision the backing services the app talks to, and the app gets its settings through env config. These are Mongo (a deployment can override it with `NODE_DB_URI`), Redis, the S3-compatible media bucket, and RabbitMQ (`NODE_RABBITMQ_URL`). Without a broker the app runs jobs in-process, and the worker pod stays idle but healthy.

## Where to start

- `k8s/base/kustomization.yaml` lists every base resource, and `k8s/base/app.yaml` shows the main workload and its settings.
- `k8s/rig.sh` shows how the local cluster is built and exercised end to end, and `k8s/overlays/kind/kustomization.yaml` shows how the overlay composes the rest.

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
- `k8s/base/cache.yaml` — Defines the in-cluster Redis used for the cache, rate-limit counters, and idempotency/session claims. It is a single, non-persistent instance, made up of a `Deployment` and a `ClusterIP` `Service`, both named `cache`.
- `k8s/base/cron.yaml` — Defines the `cron` Deployment: a single pod that runs supercronic as the scheduler for the module-declared jobs, using the app image. It is one Deployment rather than a CronJob per schedule, so every job shares one environment, the same volumes and the same health check as compose's `cron` service.
- `k8s/base/kustomization.yaml` — Kustomize entry point for the app's base Kubernetes manifests. It lets `kubectl apply -k k8s/base` deploy the app as plain objects on any cluster, with no Gateway API, ingress controller or CRD. Public traffic exposure and the local test cluster are layered on separately (`k8s/components/gateway/`, `k8s/overlays/kind/`).
- `k8s/base/media.yaml` — Defines the media bucket: a single-node Garage (S3-compatible) StatefulSet plus a ClusterIP Service. It holds every promoted image, so images no longer live on the `data` claim and any number of app replicas can share them. Compose's `media` service (compose.production.yaml) is the equivalent.
- `k8s/base/mongo.yaml` — Defines the MongoDB deployment for the Kubernetes base as a one-member replica set (`--replSet rs0`). The app uses transactions, which require a replica set even with a single node. There is no TLS and no auth, because the rig has one namespace, one node, and nothing published. A deployment can bring its own managed Mongo by setting `NODE_DB_URI`. `docker/mongo-rs-init.sh` is the compose equivalent of the init Job here.
- `k8s/base/namespace.yaml` — Defines the `boilerplate` Kubernetes Namespace that holds the whole stack, and applies the Pod Security Admission `restricted` profile to it. Keeping everything in one namespace means `kubectl delete namespace boilerplate` removes all resources, including persistent volume claims.
- `k8s/base/networkpolicy.yaml` — Defines the namespace's ingress network policy: a default-deny rule plus three allow rules that open only the ports each backing service needs. Egress is left open (the app needs SMTP, OAuth providers and webhook subscribers). The file notes that default-deny egress is covered in recipe 5 of `docs/operate/deployment-hardening.md`.
- `k8s/base/setup.yaml` — A Kubernetes `Job` named `setup` that runs one-time release setup before the app rolls out: syncing Mongo indexes, bootstrapping access data, and syncing the media bucket's website config and fixture images. It is the Kubernetes counterpart of compose's `setup` service.
- `k8s/base/worker-heavy.yaml` — Kustomize base manifest for `worker-heavy`, the CPU- and memory-bound queue consumer (image digests, whole-account exports). It runs the same image and entry point as `worker`, but with `NODE_WORKER_ROLE=heavy` it consumes only the heavy channels, so bursts of uploads never starve light jobs such as reset mail. It processes one job at a time under a memory cap. The file holds a Deployment and a metrics Service.
- `k8s/base/worker.yaml` — Kustomize base manifest for the queue consumers. It defines a `worker` Deployment and a `worker` Service. The worker runs the same image as `app` (`boilerplate-app`) but with a different entry point (`src/worker.ts`), and it takes the jobs `app` publishes (emails, image digests, webhook deliveries). It only has work to do when a broker is configured. Without `NODE_RABBITMQ_URL` in the app's env config, the app runs jobs in-process, and this pod starts, consumes nothing and stays healthy.
- `k8s/components/gateway/gateway.yaml` — Defines the Gateway API `Gateway` named `app`, the single entry point for traffic into the rig. It exposes one plain-HTTP listener. TLS is deliberately left out: a real deployment supplies its own Gateway with a certificate and an https listener.
- `k8s/components/gateway/httproute.yaml` — Gateway API `HTTPRoute` named `app` that routes traffic arriving at the gateway. Requests under `/images/` go to the media bucket's web endpoint. Everything else goes to the `app` Service.
- `k8s/components/gateway/kustomization.yaml` — A Kustomize `Component` that bundles the Gateway API resources for public traffic: a Gateway (entry point) and an HTTPRoute (path-to-Service mapping), plus a NetworkPolicy. It is kept out of `base` so that `base` still applies on clusters without Gateway API CRDs. An overlay opts in by including this component and naming the GatewayClass.
- `k8s/components/gateway/networkpolicy.yaml` — Defines two NetworkPolicies that let the Gateway's proxy pods reach the `app` and `media` workloads. A base policy elsewhere denies all other ingress to them. The proxy runs in the Gateway controller's namespace with controller-chosen labels, so this file deliberately names none of them. Each overlay must patch in the real selectors.
- `k8s/drill.ts` — An executable `tsx` script (run by `k8s/rig.sh drill` against the kind cluster that `rig.sh up` created) that checks graceful shutdown and network isolation. It performs a rolling restart of `app` under steady traffic, then verifies a drain `retry:` on observability's stream. It exits 1 when any check fails.
- `k8s/overlays/kind/envoyproxy.yaml` — Defines an Envoy Gateway `EnvoyProxy` resource named `rig` that configures how the Envoy data-plane Service is created in the kind overlay. Rootless kind has no load balancer, so a Gateway never reaches `Programmed` and a `LoadBalancer` Service would stay `<pending>`. The file therefore makes Envoy's Service a `NodePort` on a fixed port.
- `k8s/overlays/kind/gatewayclass.yaml` — Declares the Gateway API `GatewayClass` that Envoy Gateway serves in the kind (local cluster) overlay. It binds the class to an `EnvoyProxy` resource that supplies the proxy's settings.
- `k8s/overlays/kind/kind-cluster.yaml` — Configuration for the single-node kind cluster used for local development. It is not a Kustomize resource: it is read directly by `kind create cluster --config`, even though it sits in the `kind` overlay directory. Its header comment says `k8s/rig.sh` creates the cluster from it.
- `k8s/overlays/kind/kustomization.yaml` — Kustomize overlay for the local test cluster (kind). It combines the shared `base`, the gateway component, and Envoy Gateway as the Gateway API controller. It is not meant for a real cluster: it has no TLS, uses a NodePort, and uses a throwaway Mongo. The Envoy Gateway CRDs and controller must be installed first, which `k8s/rig.sh` does with a pinned release checked against a sha256.
- `k8s/probe.ts` — Runs a single TCP connectivity probe from a throwaway pod inside the rig's namespace, so the drill can check NetworkPolicy behavior. It avoids `kubectl run -i --rm` because its attach can lose output when the pod finishes before the stream attaches (it exits 0 with nothing printed, which happened with nine probes running at once). Instead the pod runs detached, its phase is polled, and its log is read afterwards.
- `k8s/rig.sh` — A Bash driver that stands up a real Kubernetes cluster (via kind) on the local machine so a rolling restart of the app can be observed and tested against real infrastructure. It builds the image, creates the cluster, installs Envoy Gateway, deploys the app, runs the drill, and tears everything down. It runs under rootless podman locally, or Docker on a GitHub runner (`CONTAINER_ENGINE=docker`).

---
[[target-repo_INDEX|← target-repo index]]
