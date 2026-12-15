---
source: k8s/components/gateway/httproute.yaml
source_sha256: 8006c522630ee4fcce6fa8d5dc13ecb133eb07665c90d7964b098d1f2a545469
context_sha256: 77282c36a3975bdb26ec3fbec27f8a54809946296e17a9bd9542b2d89a514475
generated_at: 2026-12-14T09:47:17.780896+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/components/gateway/httproute.yaml

## Purpose
Gateway API `HTTPRoute` named `app` that routes traffic arriving at the gateway. Requests under `/images/` go to the media bucket's web endpoint. Everything else goes to the `app` Service.

## Key elements
- **`parentRefs: app`**: attaches the route to the Gateway named `app`.
- **Images rule** (`PathPrefix /images/`):
  - `URLRewrite` sets the hostname to `media.web.garage`. The bucket is selected by the Host header (`<bucket>.web.garage`, per `k8s/base/garage.toml`).
  - `ResponseHeaderModifier` sets `Cross-Origin-Resource-Policy: cross-origin` and `X-Content-Type-Options: nosniff`.
  - Backend: Service `media`, port `3902`.
- **Default rule** (no matches): backend Service `app`, port `3000`.

## Relationships
- `k8s/base/app.yaml`: defines the `app` Service that receives the default rule's traffic on port 3000.
- `k8s/base/media.yaml`: defines the `media` Service targeted by the images rule on port 3902.
- `k8s/components/gateway/gateway.yaml`: defines the Gateway that `parentRefs` points to by name (`app`).
- `k8s/components/gateway/kustomization.yaml`: includes this file in the gateway component.

## Notes
- Backends are the Ready pods of each Service, which is what the controller reads. A pod whose `/readyz` returns 503 is dropped from the route.
- The CORP and nosniff headers are added because Garage does not set them. The comment says `src/app/static-assets.ts` sets them on a local image, and the frontend loads images from another origin.
- The hostname rewrite is required for the bucket lookup. Without it, Garage would not resolve the bucket from the original Host header.
