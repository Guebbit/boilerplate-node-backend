---
source: k8s/overlays/kind/kustomization.yaml
source_sha256: 87206eb085e306b2915e2522c433e4b9a99dada0081255e2b0bad07d63bd1c84
context_sha256: 911fedf92bfb9cab27ececd0d4aa07e20765b70330d98a8d3f174c3dac536cd4
generated_at: 2026-12-24T23:27:02.022281+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/overlays/kind/kustomization.yaml

## Purpose
Kustomize overlay for the local kind test cluster. It combines the shared `base`, the gateway component, and Envoy Gateway as the controller. It is for local testing only: it has no TLS, uses a NodePort and a throwaway Mongo. The Envoy Gateway CRDs and controller must be installed first. `k8s/rig.sh` does this with a pinned release checked against a sha256.

## Key elements
- **`namespace: boilerplate`**: all resources are placed in this namespace.
- **`resources`**: `../../base`, plus the overlay's own `gatewayclass.yaml`, `envoyproxy.yaml` and `backend-traffic-policy.yaml`.
- **`components`**: `../../components/gateway`.
- **Gateway patch**: replaces `/spec/gatewayClassName` on the `app` Gateway with `eg`. The component's Gateway names no class.
- **NetworkPolicy patches**: these target `allow-gateway` and `allow-gateway-media`. Each replaces `ingress/0/from/0` with a selector for pods in the `envoy-gateway-system` namespace. Those pods must carry the labels `gateway.envoyproxy.io/owning-gateway-name: app` and `gateway.envoyproxy.io/owning-gateway-namespace: boilerplate`.
- **Worker patches**: set `replicas` to `0` on the `worker` and `worker-heavy` Deployments.

## Relationships
- `k8s/base/kustomization.yaml` is pulled in through `../../base`. `k8s/base/worker.yaml` and `k8s/base/worker-heavy.yaml` define the Deployments whose replicas are patched to 0.
- `k8s/components/gateway/kustomization.yaml` is applied as a component. Its `gateway.yaml` provides the `app` Gateway that gets the class patch. Its `networkpolicy.yaml` provides the `allow-gateway` and `allow-gateway-media` policies that get patched.
- `gatewayclass.yaml`, `envoyproxy.yaml` and `backend-traffic-policy.yaml` in this directory are listed as resources. The `eg` class name in the Gateway patch is the Envoy Gateway class this overlay defines.

## Notes
- The workers are scaled to 0 because the rig has no broker. `base/app.env` sets no `NODE_RABBITMQ_URL`, so the app runs its jobs in-process and workers would consume nothing. Scaling them to 0 saves about 0.5 GB on the single node. A cluster with a broker keeps the base's one copy.
- The two NetworkPolicy patches are identical. The allow rules depend on Envoy Gateway labelling its proxy pods with the owning Gateway, and on the Gateway being named `app` in `boilerplate`.
- The patches replace by index (`ingress/0/from/0`), so they depend on the component's policy structure staying as it is.
