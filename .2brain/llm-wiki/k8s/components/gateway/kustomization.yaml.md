---
source: k8s/components/gateway/kustomization.yaml
source_sha256: c68eb902b756a65f83190e36b7a79f164e76d4f178bcde0c860a5760ff27bbda
context_sha256: a0b88d70d1440efee8970e6ea331404c69d8a2ada574d04d9f6fdb9575c6d91d
generated_at: 2026-12-14T06:59:24.300169+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/components/gateway/kustomization.yaml

## Purpose
A Kustomize `Component` that bundles public-traffic routing through the Kubernetes Gateway API: a Gateway (the entry point) and an HTTPRoute (which Service gets which path), plus a network policy. It is a component rather than part of `base` so that `base` still applies on clusters without Gateway API CRDs. An overlay opts in by including this component and naming the GatewayClass.

## Key elements
- `kind: Component` (`kustomize.config.k8s.io/v1alpha1`): marks this as an opt-in, reusable overlay piece instead of a standalone kustomization.
- `resources`: lists the three manifests that make up the component:
  - `gateway.yaml`
  - `httproute.yaml`
  - `networkpolicy.yaml`

## Relationships
- `gateway.yaml`: the Gateway object, the entry point for public traffic.
- `httproute.yaml`: the HTTPRoute that maps paths to Services.
- `networkpolicy.yaml`: a network policy shipped alongside the two Gateway API objects.
- All three are pulled in only through this file's `resources` list. An overlay that includes the component applies all three together.

## Notes
- The header comment says any conforming Gateway API controller reads the same two objects (Gateway and HTTPRoute), so the component is not tied to one controller.
- The GatewayClass is not set here. The overlay that enables the component names it.
- Because it is a component, it must be referenced from an overlay's `components:` list, not from `resources:`.
