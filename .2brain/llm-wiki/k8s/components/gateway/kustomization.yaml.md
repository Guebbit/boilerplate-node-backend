---
source: k8s/components/gateway/kustomization.yaml
source_sha256: c68eb902b756a65f83190e36b7a79f164e76d4f178bcde0c860a5760ff27bbda
context_sha256: a94d9a7019af9410c61f9d136354dae8c0351552ed13f70435588143e04dcb2f
generated_at: 2026-12-24T23:17:51.093257+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/components/gateway/kustomization.yaml

## Purpose
A Kustomize `Component` that bundles public-traffic routing through the Kubernetes Gateway API: a Gateway (entry point) and an HTTPRoute (which Service gets which path). Any conforming Gateway API controller reads the same objects. It is a component rather than part of `base`, so `base` still applies on clusters without Gateway API CRDs. An overlay opts in and names the GatewayClass.

## Key elements
- `kind: Component` (`kustomize.config.k8s.io/v1alpha1`): the file is opt-in and is pulled in by an overlay. It is not a standalone build root.
- `resources`:
  - `gateway.yaml`
  - `httproute.yaml`
  - `networkpolicy.yaml`

## Relationships
- `gateway.yaml`, `httproute.yaml` and `networkpolicy.yaml` are listed under `resources`, so enabling the component adds all three.
- `k8s/overlays/kind/kustomization.yaml` is the overlay neighbor. Per the header comment, an overlay switches this component on and names the GatewayClass. The component itself does not set the GatewayClass.

## Notes
- Because this is a Component, an overlay must list it under `components:`, not `resources:`.
- Including the component also adds the NetworkPolicy, which the header comment does not mention.
