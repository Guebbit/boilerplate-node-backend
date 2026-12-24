---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: k8s/
files: 24
updated: 2026-12-24T23:46:47.840294+00:00
---

# k8s/

## Purpose

`k8s/` holds the Kubernetes deployment of the app and a local test rig for it. The base is plain Kustomize manifests that apply to any cluster, with no CRDs or ingress controller needed. Public routing is an opt-in component. A kind-based overlay and scripts build a throwaway cluster, so a rolling restart, graceful shutdown and network isolation can be checked rather than assumed.

## Key parts

- **Base manifests (`base/`)**: `kustomization.yaml` assembles the stack in the `boilerplate` namespace. `namespace.yaml` turns on Pod Security Admission at the `restricted` level.
  - **App and background work:**
    - `app.yaml`: three-replica API Deployment, ClusterIP Service and a PVC.
    - `worker.yaml` and `worker-heavy.yaml`: queue consumers. They use the app image with `src/worker.ts`, and `NODE_WORKER_ROLE=heavy` is the only difference between them.
    - `cron.yaml`: a single supercronic scheduler Deployment, not a CronJob per schedule.
    - `setup.yaml`: a one-time Job that syncs Mongo indexes and sets up the media bucket.
  - **Backing services:**
    - `mongo.yaml`: a single-member replica set (needed for transactions), with no auth and no TLS.
    - `cache.yaml`: non-persistent Redis.
    - `media.yaml`: single-node Garage S3 store that holds promoted images, so app replicas can share them.
  - **Network:** `networkpolicy.yaml` sets default-deny ingress and opens only the data-store ports. Egress stays open.
- **Gateway component (`components/gateway/`)**: a Kustomize Component with a Gateway API `Gateway` (plain HTTP only), an `HTTPRoute` (`/images/` goes to the media bucket, everything else to `app`), and NetworkPolicies that admit the proxy pods. The policies deliberately name no proxy labels, so each overlay must patch them in.
- **kind overlay (`overlays/kind/`)**: combines the base, the gateway component and Envoy Gateway. It adds a `GatewayClass`, an `EnvoyProxy` that exposes a fixed NodePort (rootless kind has no load balancer), and a `BackendTrafficPolicy` that closes idle upstream connections after 4 s. That is shorter than Node's 5 s keep-alive, which avoids 502s. `kind-cluster.yaml` configures the cluster and is not a Kustomize resource. The overlay is for the rig only.
- **Rig tooling**:
  - `rig.sh`: creates and drives the kind cluster under rootless podman or Docker, with its own kubeconfig at `tmp/k8s-rig/kubeconfig`.
  - `drill.ts`: runs a rolling restart of `app` under steady traffic and checks the NetworkPolicy rules. It exits 1 on failure.
  - `probe.ts`: runs a single TCP probe from a throwaway pod for the drill.
- **`.kube-linter.yaml`**: kube-linter config for CI. Default checks stay on, and each disabled check carries a reason.

## How it connects

- **Repository root and `scripts/`**: the `kube-linter` job in `ci.yml` lints `k8s/base` and `k8s/overlays/kind`. The manifests mirror the compose services (`compose.production.yaml`, `docker/mongo-rs-init.sh`).
- **`docs/operate/`**: `drill.ts` is documented in `hosting.md`. `networkpolicy.yaml` points to recipe 5 of `deployment-hardening.md` for default-deny egress.
- **`src/`**: workloads run the app image with entry points such as `src/worker.ts`. The kind overlay's connection timeout is tied to `NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS` in `src/app/security.ts`.
- **`src/infrastructure/adapters/` and `runtime/`**: the manifests provision what the adapters use: Mongo, Redis, the S3-compatible media store and SMTP. Runtime behaviour such as graceful shutdown is what the drill exercises.
- **`docs/understand/defences/`**: the hardening and network isolation in the manifests back the defences described there.

## Where to start

- `k8s/base/kustomization.yaml`: shows what the stack is made of and how the pieces are assembled.
- `k8s/rig.sh`: the entry point for running it all locally. Read it together with `k8s/overlays/kind/kustomization.yaml` to see how the rig differs from a real cluster.

## Connected modules
```mermaid
flowchart LR
    m_k8s["k8s/"]
    m_docs_operate["docs/operate/<br/>34 files"]
    m_docs_understand_defences["docs/understand/defences/<br/>20 files"]
    m_scripts["scripts/<br/>50 files"]
    m_src["src/<br/>21 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_k8s --- m_docs_operate
    m_k8s --- m_docs_understand_defences
    m_k8s --- m_scripts
    m_k8s --- m_src
    m_k8s --- m_src_infrastructure_adapters
    m_k8s --- m_src_infrastructure_runtime
    style m_k8s stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_docs_operate|docs/operate/]] · [[boilerplate-node-backend_docs_understand_defences|docs/understand/defences/]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]]

## Files
- `k8s/.kube-linter.yaml` — Configuration for kube-linter, the manifest linter run by the `kube-linter` job of `ci.yml` against `k8s/base` and `k8s/overlays/kind`. Default checks stay on, so any new finding fails the job. The file lists only checks that don't apply, and each one carries its reason.
- `k8s/base/app.yaml` — Base Kubernetes manifest for the HTTP API (`app`). It defines a three-replica Deployment, a ClusterIP Service in front of it, and a PersistentVolumeClaim for stored files and quarantine. The settings are written to match what the compose setup does (hardening, volumes, shutdown behaviour).
- `k8s/base/cache.yaml` — Defines the in-cluster Redis used for the cache, rate-limit counters, and idempotency/session claims. It's a single, non-persistent instance: a `Deployment` plus a `ClusterIP` `Service`, both named `cache`.
- `k8s/base/cron.yaml` — Defines the `cron` Deployment: a single supercronic scheduler that runs the module-declared jobs against the app image. It is one container, not a Kubernetes CronJob per schedule, so every job shares the same environment, volumes and health check as compose's `cron` service.
- `k8s/base/kustomization.yaml` — The base Kustomization that assembles the app as plain Kubernetes objects, so `kubectl apply -k k8s/base` works on any cluster with no Gateway API, ingress controller or CRD. Public traffic is added separately, either through a component (`k8s/components/gateway/`) or your own Ingress. The local test cluster is `k8s/overlays/kind/`.
- `k8s/base/media.yaml` — Defines the in-cluster media store: a single-node Garage (S3-compatible) StatefulSet plus a ClusterIP Service. It holds every promoted image, so images no longer live on the `data` claim and any number of app replicas can share them. It is the Kubernetes counterpart of Compose's `media` service (`compose.production.yaml`).
- `k8s/base/mongo.yaml` — Defines the MongoDB backing store for the base Kubernetes manifests. It runs a single-member replica set (`--replSet rs0`) because the app uses transactions, which need a replica set. There is no TLS and no auth. The rig has one namespace and one node, and nothing is published. A real deployment brings its own managed Mongo and sets `NODE_DB_URI`. `docker/mongo-rs-init.sh` is the docker-compose equivalent of the init Job.
- `k8s/base/namespace.yaml` — Defines the `boilerplate` Kubernetes Namespace that holds the whole stack, and turns on Pod Security Admission at the `restricted` level for it. Keeping everything in one namespace means deleting it removes every resource in it, including persistent volume claims.
- `k8s/base/networkpolicy.yaml` — Defines the namespace's ingress firewall as Kubernetes `NetworkPolicy` objects: everything is denied by default, then specific policies open the data-store ports to the workloads that need them. It covers ingress only. Egress stays open because the app needs the SMTP host, OAuth providers and webhook subscribers. The file's header points to recipe 5 of `docs/operate/deployment-hardening.md` for default-deny egress.
- `k8s/base/setup.yaml` — A Kubernetes `Job` named `setup` that runs one-time release setup before the app rolls out: it syncs MongoDB indexes and sets up the media bucket's website config and fixture images. It is the Kubernetes counterpart of compose's `setup` service.
- `k8s/base/worker-heavy.yaml` — A Kubernetes Deployment for the CPU- and memory-bound queue consumers (image digests, whole-account exports). It runs one job at a time under a memory cap. The sibling `worker` Deployment takes the light and external jobs (mail, webhook deliveries), so a burst of uploads can't starve a reset mail. It uses the same image and entry point as `worker`, and only `NODE_WORKER_ROLE=heavy` differs. Compose has an equivalent `worker-heavy` service.
- `k8s/base/worker.yaml` — Kustomize base `Deployment` for the queue consumers. `app` publishes jobs (emails, image digests, webhook deliveries) and `worker` takes them. It uses the same image (`boilerplate-app`) as `app` but a different entry point, `src/worker.ts`. It mirrors Compose's `worker` service.
- `k8s/components/gateway/gateway.yaml` — Defines the Gateway API `Gateway` named `app`, the cluster entry point for the app. It exposes a single plain-HTTP listener. TLS is deliberately absent: a real deployment supplies its own Gateway with a certificate and an https listener, and this one is for the test rig.
- `k8s/components/gateway/httproute.yaml` — Gateway API `HTTPRoute` named `app` that routes traffic arriving at the gateway. Requests under `/images/` go to the media bucket's web endpoint, and everything else goes to the `app` Service. It also adjusts the host and response headers on the images path so the bucket serves images that the frontend can load from another origin.
- `k8s/components/gateway/kustomization.yaml` — A Kustomize `Component` that bundles public-traffic routing through the Kubernetes Gateway API: a Gateway (entry point) and an HTTPRoute (which Service gets which path). Any conforming Gateway API controller reads the same objects. It is a component rather than part of `base`, so `base` still applies on clusters without Gateway API CRDs. An overlay opts in and names the GatewayClass.
- `k8s/components/gateway/networkpolicy.yaml` — A Kustomize component that defines two NetworkPolicies allowing the Gateway's proxy pods to reach the `app` and `media` workloads. The base policy denies other ingress, so these are the only permitted paths in. The proxy runs in the Gateway controller's namespace with controller-chosen labels, so the file deliberately names none of them. Each overlay must patch them in.
- `k8s/drill.ts` — A command-line script (run via `k8s/rig.sh drill` against the kind cluster that `rig.sh up` created) that performs a rolling restart of the `app` deployment under steady traffic and checks the NetworkPolicy rules. It exits 1 when a check fails. It exists to prove graceful shutdown and network isolation actually work in the cluster. The related doc is `docs/operate/hosting.md`.
- `k8s/overlays/kind/backend-traffic-policy.yaml` — An Envoy Gateway `BackendTrafficPolicy` for the kind overlay. It closes the proxy's idle upstream connections to `app` after 4 s. This is shorter than Node's 5 s keep-alive timeout (`NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS`, `src/app/security.ts`). Without it, Envoy can reuse a connection Node has just closed, and the caller gets a 502 "connection termination".
- `k8s/overlays/kind/envoyproxy.yaml` — Defines an Envoy Gateway `EnvoyProxy` resource named `rig` that configures how the Envoy proxy's own Kubernetes Service is created in the kind overlay. It makes that Service a `NodePort` on a fixed port, because rootless kind has no load balancer. A Gateway never reaches `Programmed` there, and a `LoadBalancer` Service would stay `<pending>`.
- `k8s/overlays/kind/gatewayclass.yaml` — Declares a Gateway API `GatewayClass` named `eg` for the kind overlay. It tells the cluster that Envoy Gateway's controller serves this class and points to an `EnvoyProxy` resource that supplies the proxy settings.
- `k8s/overlays/kind/kind-cluster.yaml` — Configuration for the one-node local kind cluster that `k8s/rig.sh` creates. It is read by `kind create cluster --config`. It is not a Kustomize resource, despite living under `overlays/`.
- `k8s/overlays/kind/kustomization.yaml` — Kustomize overlay for the local kind test cluster. It combines the shared `base`, the gateway component, and Envoy Gateway as the Gateway API controller, then patches the result for a single-node rig. It is not meant for a real cluster: it has no TLS, uses a NodePort, and uses a throwaway Mongo.
- `k8s/probe.ts` — Runs a single TCP connectivity probe from a throwaway pod inside the rig's namespace, for the drill's NetworkPolicy checks. The pod runs detached, its phase is polled, and its log is read afterwards. This replaces `kubectl run -i --rm`, whose attach can lose the pod's output and exit 0 with nothing printed. That happened when nine probes ran at once.
- `k8s/rig.sh` — A Bash script that builds a real Kubernetes environment on the local machine using kind (Kubernetes in a container). It deploys the app there so a rolling restart, stream drain and network-policy behavior can be observed and checked. It runs under rootless podman by default, or under Docker on a GitHub runner (`CONTAINER_ENGINE=docker`). The cluster has its own kubeconfig at `tmp/k8s-rig/kubeconfig`, so the user's default kubeconfig and current context are never touched.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
