---
source: k8s/overlays/kind/gatewayclass.yaml
source_sha256: 2d84064dddb805355029428a5872c411c9f072ac3aca758cc99ea7582c493c53
context_sha256: 7b5be33347306dbf11eca09fd79a833b68e8e52c09418e4493fe4bba994937b8
generated_at: 2026-12-14T07:00:04.716350+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/overlays/kind/gatewayclass.yaml

## Purpose
Defines a Gateway API `GatewayClass` named `eg` for the kind overlay. It declares that Envoy Gateway's controller serves this class and points to an `EnvoyProxy` resource that supplies the proxy settings.

## Key elements
- `kind: GatewayClass`, `metadata.name: eg`: the class name that Gateways reference.
- `spec.controllerName: gateway.envoyproxy.io/gatewayclass-controller`: the Envoy Gateway controller that handles this class.
- `spec.parametersRef`: points to the `EnvoyProxy` named `rig` (group `gateway.envoyproxy.io`) in namespace `boilerplate`. That resource holds the class's proxy configuration.

## Relationships
- `k8s/overlays/kind/envoyproxy.yaml`: the file's header comment calls the EnvoyProxy its settings. `parametersRef` targets an `EnvoyProxy` named `rig` in `boilerplate`, so that name and namespace must match what the file defines.
- `k8s/components/gateway/gateway.yaml`: a Gateway there would select this class through its `gatewayClassName`. That field isn't visible here, so check the file to confirm it uses `eg`.
- `k8s/overlays/kind/kustomization.yaml`: the overlay's kustomization is the expected place to include this file in the kind build.

## Notes
- `GatewayClass` is cluster-scoped. Only the `parametersRef` carries a namespace (`boilerplate`).
- The header comment links to the Envoy Gateway quickstart, which this setup follows.
