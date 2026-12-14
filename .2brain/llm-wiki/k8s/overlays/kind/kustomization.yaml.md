---
source: k8s/overlays/kind/kustomization.yaml
source_sha256: a1b6de01358dd973b6b24fb3f5e33cb330b2961e7e50fc59001d1e4f18c2cca9
context_sha256: 67b365ee669dffd3d8dc6acab101fd1e25bba098738a07acf34d1ffcd418dd0a
generated_at: 2026-12-14T07:00:26.930343+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/overlays/kind/kustomization.yaml

## Purpose
Kustomize overlay for the local test cluster (a kind cluster). It composes the shared `base`, the `gateway` component, and Envoy Gateway as the Gateway API controller, and patches the result to fit that environment. It is not meant for a real cluster: it has no TLS, uses a NodePort and a throwaway Mongo.

## Key elements
- **`namespace: boilerplate`**: sets the namespace for all resources.
- **`resources`**: `../../base`, plus the local `gatewayclass.yaml` and `envoyproxy.yaml`.
- **`components`**: `../../components/gateway`.
- **Gateway patch**: replaces `/spec/gatewayClassName` on the `app` Gateway with `eg`. The component's Gateway names no class.
- **NetworkPolicy patches** (`allow-gateway`, `allow-gateway-media`): each replaces `ingress[0].from[0]` with a selector. The selector matches pods in the `envoy-gateway-system` namespace that carry the labels `gateway.envoyproxy.io/owning-gateway-name: app` and `gateway.envoyproxy.io/owning-gateway-namespace: boilerplate`. These are the proxy pods Envoy Gateway runs for the `app` Gateway.
- **Deployment patches**: set `replicas` to 0 for `worker` and `worker-heavy`.

## Relationships
- `gatewayclass.yaml` and `envoyproxy.yaml` are listed under `resources`, so they are built into this overlay. The `eg` class name in the Gateway patch is the one this overlay's controller uses.
- `kind-cluster.yaml` is not referenced here. It is a neighbor in the same directory and, judging by its name, defines the kind cluster itself.
- `../../base` and `../../components/gateway` supply the Gateway, NetworkPolicies and Deployments that the patches target.

## Notes
- The header comment says `k8s/rig.sh` installs the Envoy Gateway CRDs and controller first, from a pinned release checked against a sha256. They must be installed before this overlay is applied.
- The workers are scaled to 0 because the rig has no broker: `base/app.env` sets no `NODE_RABBITMQ_URL`, so the app runs its jobs in its own process. This saves about 0.5 GB on the single node. A cluster with a broker keeps the base's one copy.
- The two NetworkPolicy patches are identical and each depends on the policy's first ingress rule and first `from` entry. If the component's policy layout changes, the patches will break or hit the wrong entry.
