---
source: k8s/overlays/kind/gatewayclass.yaml
source_sha256: 2d84064dddb805355029428a5872c411c9f072ac3aca758cc99ea7582c493c53
context_sha256: eb3011b930c8d8c559fa74ba49f1e341b4ed1082d63f302debe4f19fdac7f8a1
generated_at: 2026-12-24T23:18:17.568517+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/overlays/kind/gatewayclass.yaml

## Purpose
Declares a Gateway API `GatewayClass` named `eg` for the kind overlay. It tells the cluster that Envoy Gateway's controller serves this class and points to an `EnvoyProxy` resource that supplies the proxy settings.

## Key elements
- `kind: GatewayClass`, `apiVersion: gateway.networking.k8s.io/v1`, `metadata.name: eg`: the class name that Gateways reference.
- `spec.controllerName: gateway.envoyproxy.io/gatewayclass-controller`: assigns the class to Envoy Gateway's controller.
- `spec.parametersRef`: points to the `EnvoyProxy` named `rig` (group `gateway.envoyproxy.io`) in the `boilerplate` namespace.

## Relationships
- `envoyproxy.yaml`: the `parametersRef` targets the `EnvoyProxy` named `rig` in namespace `boilerplate`. The header comment says that resource provides this class's settings. The name and namespace must match what that file defines.
- `kustomization.yaml`: the overlay's kustomization is the place this manifest gets included in the kind build.

## Notes
- `parametersRef` is namespaced (`namespace: boilerplate`), so the `EnvoyProxy` must exist in that namespace for the class to resolve its settings.
- The header comment links to the Envoy Gateway quickstart. The `eg` class name follows that quickstart's convention.
