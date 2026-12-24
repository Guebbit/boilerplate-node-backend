---
source: k8s/components/gateway/gateway.yaml
source_sha256: 33fdef81443210edb5bd339f56409e0ea7a374d079ce0fd39978af5b7eae0234
context_sha256: d5e14932598e051f7c8035c6567dcad53b290f74c8e07b78bcbea24fb9c482e0
generated_at: 2026-12-24T23:17:37.482897+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/components/gateway/gateway.yaml

## Purpose
Defines the Gateway API `Gateway` named `app`, the cluster entry point for the app. It exposes a single plain-HTTP listener. TLS is deliberately absent: a real deployment supplies its own Gateway with a certificate and an https listener, and this one is for the test rig.

## Key elements
- `kind: Gateway` (`gateway.networking.k8s.io/v1`), `metadata.name: app`.
- `spec.gatewayClassName: set-by-the-overlay`: a placeholder that every overlay must replace with the class of the controller it installs.
- Listener `http`: protocol `HTTP`, port `80`.
- `allowedRoutes.namespaces.from: Same`: only routes in the Gateway's own namespace can attach.

## Relationships
- `httproute.yaml`: the route(s) in the same component attach to this Gateway. The `Same` namespace restriction means they must be in its namespace.
- `kustomization.yaml` (in the same directory): lists this file as a resource of the gateway component.
- `k8s/overlays/kind/kustomization.yaml`: the kind overlay is expected to patch `gatewayClassName` with its controller's class.

## Notes
- Applied without an overlay patch, the Gateway has an invalid class name (`set-by-the-overlay`), so no controller will reconcile it.
- Only port 80 is served, so there is no HTTPS.
