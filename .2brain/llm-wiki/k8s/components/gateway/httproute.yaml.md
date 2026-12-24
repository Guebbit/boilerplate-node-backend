---
source: k8s/components/gateway/httproute.yaml
source_sha256: 8006c522630ee4fcce6fa8d5dc13ecb133eb07665c90d7964b098d1f2a545469
context_sha256: 4dbc3629d311d4192591eea522cee2b1a08414fe6337ce7c240e06507b7a8f10
generated_at: 2026-12-24T23:17:47.219463+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/components/gateway/httproute.yaml

## Purpose
Gateway API `HTTPRoute` named `app` that routes traffic arriving at the gateway. Requests under `/images/` go to the media bucket's web endpoint, and everything else goes to the `app` Service. It also adjusts the host and response headers on the images path so the bucket serves images that the frontend can load from another origin.

## Key elements
- **`parentRefs: app`**: attaches the route to the Gateway named `app`.
- **Images rule**: matches `PathPrefix /images/` and sends it to Service `media` on port 3902.
  - `URLRewrite` sets the hostname to `media.web.garage`. Garage picks the bucket from the Host header (`<bucket>.web.garage`, defined in `k8s/base/garage.toml`).
  - `ResponseHeaderModifier` sets `Cross-Origin-Resource-Policy: cross-origin` and `X-Content-Type-Options: nosniff`.
- **Default rule**: has no match, so it catches all other requests and sends them to Service `app` on port 3000.

## Relationships
- `k8s/components/gateway/gateway.yaml`: defines the Gateway that `parentRefs` points to.
- `k8s/base/app.yaml`: presumably defines the `app` Service that the default rule targets (port 3000).
- `k8s/base/media.yaml`: presumably defines the `media` Service that the images rule targets (port 3902).
- `k8s/components/gateway/kustomization.yaml`: bundles this file into the gateway component.
- `k8s/overlays/kind/backend-traffic-policy.yaml`: a neighbor in the graph, but the route itself contains nothing that references it.

## Notes
- The header comment says the controller reads each Service's endpoints, which include only Ready pods. A pod whose `/readyz` returns 503 is therefore dropped from the route.
- The two response headers are the ones `src/app/static-assets.ts` sets on locally served images and Garage does not. They are needed because the frontend loads images from another origin.
- The hostname rewrite is required for the bucket lookup. Without it, Garage would not know which bucket to serve.
