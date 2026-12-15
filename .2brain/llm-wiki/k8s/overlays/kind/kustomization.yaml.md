---
source: k8s/overlays/kind/kustomization.yaml
source_sha256: a1b6de01358dd973b6b24fb3f5e33cb330b2961e7e50fc59001d1e4f18c2cca9
context_sha256: b46c2d6e728912c9890df18051d76f71d93b2611b5a1c41d74a4a565838474d8
generated_at: 2026-12-14T09:48:01.352444+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/overlays/kind/kustomization.yaml

## Purpose
Kustomize overlay for the local kind test cluster. It composes the base manifests, the gateway component, and Envoy Gateway as the controller. It is not meant for real clusters: it has no TLS, uses a NodePort and a throwaway Mongo. The Envoy Gateway CRDs and controller must be installed first. The header says `k8s/rig.sh` does this, using a pinned release checked against a sha256.

## Key elements
- `namespace: boilerplate`: puts all resources in this namespace.
- `resources`: `../../base`, plus the overlay-local `gatewayclass.yaml` and `envoyproxy.yaml`.
- `components`: `../../components/gateway`.
- Gateway patch: replaces `/spec/gatewayClassName` on Gateway `app` with `eg`, because the component's Gateway names no class.
- NetworkPolicy patches: `allow-gateway` and `allow-gateway-media` both get `/spec/ingress/0/from/0` replaced. The new peer matches pods in the `envoy-gateway-system` namespace that carry the labels `gateway.envoyproxy.io/owning-gateway-name: app` and `gateway.envoyproxy.io/owning-gateway-namespace: boilerplate`.
- Deployment patches: `worker` and `worker-heavy` are set to `replicas: 0`.

## Relationships
- `k8s/base/kustomization.yaml`: pulled in as a base resource. The worker replica patches override its Deployments.
- `k8s/components/gateway/kustomization.yaml` and `gateway.yaml`: the component supplies the `app` Gateway and the `allow-gateway*` NetworkPolicies that this overlay patches.
- `gatewayclass.yaml` and `envoyproxy.yaml` (same directory): added as resources. The patched class name `eg` is meant to match the Envoy Gateway class. The content shown does not say what these two files contain.

## Notes
- The patches use `replace` ops, so they fail to apply if the targets or paths are absent. This includes `ingress/0/from/0` in the component's policies and the `app` Gateway.
- Envoy Gateway runs its proxy pods in its own namespace. That is why the policies select by namespace and by owning-Gateway labels.
- Workers are scaled to 0 because the rig has no broker (`base/app.env` sets no `NODE_RABBITMQ_URL`) and the app runs jobs in-process. This saves about 0.5 GB on the one node. A cluster with a broker keeps the base's single replica.
