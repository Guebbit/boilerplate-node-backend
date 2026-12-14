---
source: k8s/overlays/kind/envoyproxy.yaml
source_sha256: 65887fb0837ce6dd9ca8395bdf0baa8b031dd064dcb3104e1c9db6b92c05f59e
context_sha256: 028a1b8c0209b5b5aecb7c2fccaf8ba94d04b4e9c5128d8e0bc67e7ccc0a6059
generated_at: 2026-12-14T06:59:59.914489+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/overlays/kind/envoyproxy.yaml

## Purpose
Defines an `EnvoyProxy` resource (`gateway.envoyproxy.io/v1alpha1`) named `rig` that customizes the Service Envoy Gateway generates for the data plane in the kind overlay. Rootless kind has no load balancer, so a Gateway never reaches `Programmed` and a `LoadBalancer` Service would stay `<pending>`. This file makes the Service a `NodePort` on a fixed port instead.

## Key elements
- `EnvoyProxy` `rig`: the config resource, using the `Kubernetes` provider.
- `spec.provider.kubernetes.envoyService.type: NodePort`: replaces the default LoadBalancer Service type.
- `envoyService.patch` (`StrategicMerge`): merges `spec.ports` by `port`. The `port: 80` entry gets `nodePort: 30080`. The controller-generated Service keeps its listener definition and only gains the `nodePort`.

## Relationships
- `kind-cluster.yaml`: the header comment says it maps this node port to the host, so host traffic reaches Envoy. The fixed `30080` must match the port mapping there.
- `gatewayclass.yaml`: no link is visible in this file. The `rig` name suggests a GatewayClass references it, which is the usual way an EnvoyProxy is attached. Check that file to confirm.
- `kustomization.yaml`: the overlay's kustomization, which presumably includes this resource.
- `k8s/components/gateway/networkpolicy.yaml`: shares the gateway data plane in the shared component. Nothing in this file refers to it.

## Notes
- The patch only works because it merges on the `port` key. Changing the listener port from 80 means updating the patch too, or the `nodePort` won't apply.
- The `nodePort` must fall in the cluster's NodePort range, and `kind-cluster.yaml` must map the same value.
