---
source: k8s/overlays/kind/kustomization.yaml
source_sha256: 87206eb085e306b2915e2522c433e4b9a99dada0081255e2b0bad07d63bd1c84
context_sha256: 911fedf92bfb9cab27ececd0d4aa07e20765b70330d98a8d3f174c3dac536cd4
generated_at: 2026-12-24T23:18:28.801884+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/overlays/kind/kustomization.yaml

## Purpose
Kustomize overlay for the local kind test cluster. It combines the shared `base`, the gateway component, and Envoy Gateway as the Gateway API controller, then patches the result for a single-node rig. It is not meant for a real cluster: it has no TLS, uses a NodePort, and uses a throwaway Mongo.

## Key elements
- `namespace: boilerplate`: puts all resources in that namespace.
- `resources`: `../../base`, `gatewayclass.yaml`, `envoyproxy.yaml` and `backend-traffic-policy.yaml`.
- `components`: `../../components/gateway`.
- Patch on Gateway `app`: replaces `/spec/gatewayClassName` with `eg`. The component's Gateway names no class.
- Patches on NetworkPolicies `allow-gateway` and `allow-gateway-media`: replace `/spec/ingress/0/from/0` with a selector. It matches pods in the `envoy-gateway-system` namespace that carry the labels `gateway.envoyproxy.io/owning-gateway-name: app` and `gateway.envoyproxy.io/owning-gateway-namespace: boilerplate`. Envoy Gateway runs its proxy pods there.
- Patches on Deployments `worker` and `worker-heavy`: set `/spec/replicas` to `0`.

## Relationships
- `k8s/base/kustomization.yaml` is pulled in through `../../base`. `k8s/base/worker.yaml` and `k8s/base/worker-heavy.yaml` define the Deployments whose replicas are patched to 0.
- `k8s/components/gateway/kustomization.yaml` is applied as a component. Its `gateway.yaml` supplies the `app` Gateway, which gets class `eg`. Its `networkpolicy.yaml` supplies `allow-gateway` and `allow-gateway-media`, whose first ingress `from` entry is replaced.
- `gatewayclass.yaml`, `envoyproxy.yaml` and `backend-traffic-policy.yaml` are overlay-local resources that configure Envoy Gateway. The `eg` class used by the Gateway patch comes from this overlay's controller setup.

## Notes
- The Envoy Gateway CRDs and controller must be installed first. The header says `k8s/rig.sh` does this from a pinned release, checked against a sha256.
- The worker replicas are 0 because the rig has no broker: `base/app.env` sets no `NODE_RABBITMQ_URL`, so the app runs its jobs in its own process. This saves about 0.5 GB on the single node. A cluster with a broker keeps the base's one copy.
- Both NetworkPolicy patches replace index `0/from/0` by position, so they depend on the component's rule order.
