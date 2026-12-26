---
source: k8s/components/gateway/httproute.yaml
source_sha256: 8006c522630ee4fcce6fa8d5dc13ecb133eb07665c90d7964b098d1f2a545469
context_sha256: 4dbc3629d311d4192591eea522cee2b1a08414fe6337ce7c240e06507b7a8f10
generated_at: 2026-12-24T23:26:40.552919+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/components/gateway/httproute.yaml

## Purpose
Gateway API `HTTPRoute` named `app` that routes traffic arriving at the gateway. Requests under `/images/` go to the media bucket's web endpoint. Everything else goes to the `app` Service. It also rewrites the Host header and adds response headers so images served from the bucket can be loaded by the frontend from another origin.

## Key elements
- **`parentRefs: app`**: attaches the route to the Gateway named `app`.
- **Images rule**: matches `PathPrefix /images/` and applies two filters:
  - `URLRewrite` sets the hostname to `media.web.garage`. The bucket is selected by Host header (`<bucket>.web.garage`, per `k8s/base/garage.toml`).
  - `ResponseHeaderModifier` sets `Cross-Origin-Resource-Policy: cross-origin` and `X-Content-Type-Options: nosniff`.
  - The backend is Service `media` on port `3902`.
- **Default rule**: has no match, so it catches all other requests. The backend is Service `app` on port `3000`.

## Relationships
- `k8s/base/app.yaml`: presumably defines the `app` Service that the default rule targets (port 3000).
- `k8s/base/media.yaml`: presumably defines the `media` Service that the images rule targets (port 3902).
- `k8s/components/gateway/gateway.yaml`: presumably defines the Gateway that `parentRefs: app` refers to.
- `k8s/components/gateway/kustomization.yaml`: presumably includes this file in the gateway component.
- `k8s/overlays/kind/backend-traffic-policy.yaml`: a neighbor in the graph. Its contents aren't shown here, so how it interacts with this route is unknown.

## Notes
- Only Ready pods are in a Service's endpoints, and the controller reads those endpoints. A pod whose `/readyz` returns 503 is dropped from the route.
- The CORP and nosniff headers match what `src/app/static-assets.ts` sets for local images. Garage doesn't set them, so the route adds them.
- The Host rewrite is required for bucket selection. Without it, Garage can't map the request to the `media` bucket.
