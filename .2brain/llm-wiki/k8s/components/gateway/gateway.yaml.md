---
source: k8s/components/gateway/gateway.yaml
source_sha256: 33fdef81443210edb5bd339f56409e0ea7a374d079ce0fd39978af5b7eae0234
context_sha256: 6b81e8b9c7853e60d5f5f850ce8067928f9481873caed48e8a71a6d4ed05c3d4
generated_at: 2026-12-14T06:59:10.874832+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/components/gateway/gateway.yaml

## Purpose
Defines the Kubernetes Gateway API `Gateway` named `app`, the cluster entry point for traffic. It exposes a single plain-HTTP listener. TLS (a certificate and an https listener) is left to the real deployment's own Gateway, so this rig has none.

## Key elements
- `kind: Gateway` (`gateway.networking.k8s.io/v1`), `metadata.name: app`.
- `spec.gatewayClassName: set-by-the-overlay`: a placeholder that each overlay replaces with the class of the controller it installs.
- Listener `http`: protocol `HTTP`, port `80`.
- `allowedRoutes.namespaces.from: Same`: only routes in the Gateway's own namespace can attach.

## Relationships
- `k8s/components/gateway/httproute.yaml`: routes attach to this Gateway. The `Same` namespace restriction means they must live in the same namespace.
- `k8s/components/gateway/kustomization.yaml`: bundles this file into the gateway component.
- `k8s/overlays/kind/gatewayclass.yaml`: the kind overlay supplies a GatewayClass. The overlay must patch `gatewayClassName` to match that class.

## Notes
- Left unpatched, `gatewayClassName` stays `set-by-the-overlay`. That matches no real GatewayClass, so no controller will pick up the Gateway.
- The listener has no `hostname` and no TLS configuration.
