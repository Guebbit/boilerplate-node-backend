---
source: k8s/overlays/kind/kustomization.yaml
source_sha256: 87206eb085e306b2915e2522c433e4b9a99dada0081255e2b0bad07d63bd1c84
context_sha256: 67b365ee669dffd3d8dc6acab101fd1e25bba098738a07acf34d1ffcd418dd0a
generated_at: 2026-12-19T04:23:10.821781+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/overlays/kind/kustomization.yaml

## Purpose
Kustomize overlay for the local test cluster (kind). It combines `base`, the `gateway` component, and Envoy Gateway as the controller, then patches the result for a single-node rig. It is not meant for a real cluster: it has no TLS, uses a NodePort, and uses a throwaway Mongo.

## Key elements
- **`namespace: boilerplate`**: all resources are placed in this namespace.
- **`resources`**:
  - `../../base`
  - `gatewayclass.yaml`
  - `envoyproxy.yaml`
- **`components`**: `../../components/gateway`.
- **Gateway patch**: replaces `/spec/gatewayClassName` on the `app` Gateway with `eg`. The component's Gateway names no class.
- **NetworkPolicy patches**: `allow-gateway` and `allow-gateway-media` each get their first ingress `from` entry replaced. The new entry selects pods in the `envoy-gateway-system` namespace that carry the labels `gateway.envoyproxy.io/owning-gateway-name: app` and `gateway.envoyproxy.io/owning-gateway-namespace: boilerplate`. These are Envoy Gateway's proxy pods.
- **Worker patches**: sets `replicas: 0` on the `worker` and `worker-heavy` Deployments.

## Relationships
- `gatewayclass.yaml` is listed under `resources`. The `eg` class name in the Gateway patch refers to the controller class this overlay defines.
- `envoyproxy.yaml` is listed under `resources`. It supplies the Envoy Gateway proxy configuration for this overlay.
- `kind-cluster.yaml` is a neighbor in the same directory. This file does not reference it.

## Notes
- The header comment says the Envoy Gateway CRDs and controller must be installed before this overlay is applied.
- The patches assume that the `app` Gateway and the `allow-gateway` and `allow-gateway-media` NetworkPolicies exist in the base or the component. The NetworkPolicy patches use `replace` on `ingress/0/from/0`, so they depend on that rule being the first ingress entry.
- The workers are scaled to zero because the rig has no broker (`base/app.env` sets no `NODE_RABBITMQ_URL`). The app runs its jobs in its own process. This saves about 0.5 GB on the single node. A cluster with a broker keeps the base's one replica.
