---
source: k8s/overlays/kind/kustomization.yaml
source_sha256: 87206eb085e306b2915e2522c433e4b9a99dada0081255e2b0bad07d63bd1c84
context_sha256: b46c2d6e728912c9890df18051d76f71d93b2611b5a1c41d74a4a565838474d8
generated_at: 2026-12-19T06:00:12.400084+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/overlays/kind/kustomization.yaml

## Purpose
Kustomize overlay for the local test cluster (kind). It combines the shared `base`, the gateway component, and Envoy Gateway as the Gateway API controller. It is not meant for a real cluster: it has no TLS, uses a NodePort, and uses a throwaway Mongo. The Envoy Gateway CRDs and controller must be installed first, which `k8s/rig.sh` does with a pinned release checked against a sha256.

## Key elements
- **`namespace: boilerplate`**: puts every resource in the `boilerplate` namespace.
- **`resources`**: `../../base`, `gatewayclass.yaml`, `envoyproxy.yaml`, and one more local file listed alongside them.
- **`components`**: `../../components/gateway`.
- **Gateway patch**: replaces `/spec/gatewayClassName` on the `app` Gateway with `eg`. The component's Gateway names no class.
- **NetworkPolicy patches** (`allow-gateway`, `allow-gateway-media`): each replaces `ingress/0/from/0` with a selector. The selector matches pods in the `envoy-gateway-system` namespace that carry the labels `gateway.envoyproxy.io/owning-gateway-name: app` and `gateway.envoyproxy.io/owning-gateway-namespace: boilerplate`. These are the Envoy proxy pods that serve the `app` Gateway.
- **Worker patches**: set `replicas: 0` on the `worker` and `worker-heavy` Deployments.

## Relationships
- `k8s/base/kustomization.yaml`: pulled in as a resource. Its Deployments (`worker`, `worker-heavy`) are patched here.
- `k8s/components/gateway/kustomization.yaml`: applied as a component. It supplies the `app` Gateway and the `allow-gateway` and `allow-gateway-media` NetworkPolicies, which this overlay patches.
- `k8s/components/gateway/gateway.yaml`: defines the Gateway whose class is set to `eg`.
- `k8s/overlays/kind/gatewayclass.yaml` and `k8s/overlays/kind/envoyproxy.yaml`: overlay-local resources that set up Envoy Gateway as the controller behind the `eg` class.

## Notes
- The patches replace by index (`/spec/ingress/0/from/0`). They depend on the component's NetworkPolicies keeping that rule structure.
- The rig has no broker, because `base/app.env` sets no `NODE_RABBITMQ_URL`. The app runs its jobs in its own process, so the workers would consume nothing. Zero replicas saves about 0.5 GB on the single node. A cluster with a broker keeps the base's one replica.
