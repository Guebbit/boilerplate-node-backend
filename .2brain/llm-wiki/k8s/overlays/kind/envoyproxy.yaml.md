---
source: k8s/overlays/kind/envoyproxy.yaml
source_sha256: 65887fb0837ce6dd9ca8395bdf0baa8b031dd064dcb3104e1c9db6b92c05f59e
context_sha256: 790f29eabf1ffe9c17d1d5582f4e95b7bc5eeacc15adccb04aad22979057197c
generated_at: 2026-12-24T23:18:12.942720+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/overlays/kind/envoyproxy.yaml

## Purpose
Defines an Envoy Gateway `EnvoyProxy` resource named `rig` that configures how the Envoy proxy's own Kubernetes Service is created in the kind overlay. It makes that Service a `NodePort` on a fixed port, because rootless kind has no load balancer. A Gateway never reaches `Programmed` there, and a `LoadBalancer` Service would stay `<pending>`.

## Key elements
- `kind: EnvoyProxy` (`gateway.envoyproxy.io/v1alpha1`), `metadata.name: rig`.
- `spec.provider.type: Kubernetes`, with `envoyService.type: NodePort`.
- `envoyService.patch` of type `StrategicMerge`. It sets `spec.ports` to `port: 80` with `nodePort: 30080`.
- Strategic merge matches ports by `port`. The controller-generated Service keeps its listener and only gains the `nodePort`.

## Relationships
- `kind-cluster.yaml`: per the file's own comment, it maps the node port (30080) to the host. Traffic from the host reaches Envoy through that mapping.
- `gatewayclass.yaml`: a GatewayClass would normally reference this `EnvoyProxy` by name (`rig`) for its parameters. This file doesn't show that reference, so check `gatewayclass.yaml` to confirm.
- `kustomization.yaml`: the overlay's kustomization is the neighbor that would include this resource in the kind overlay.

## Notes
- The `nodePort` value (30080) must stay in sync with the host port mapping in `kind-cluster.yaml`.
- The patch only specifies port 80. Other generated ports are not touched.
