---
source: k8s/components/gateway/httproute.yaml
source_sha256: 8006c522630ee4fcce6fa8d5dc13ecb133eb07665c90d7964b098d1f2a545469
context_sha256: 77282c36a3975bdb26ec3fbec27f8a54809946296e17a9bd9542b2d89a514475
generated_at: 2026-12-14T06:59:19.842319+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/components/gateway/httproute.yaml

## Purpose
Gateway API `HTTPRoute` named `app` that routes traffic arriving at the gateway. Requests under `/images/` go to the media bucket's web endpoint, and all other requests go to the `app` Service.

## Key elements
- **`parentRefs: app`**: attaches the route to the Gateway named `app`.
- **Images rule**: matches `PathPrefix /images/` and sends it to backend `media` on port `3902`. It has two filters:
  - `URLRewrite` sets the hostname to `media.web.garage`.
  - `ResponseHeaderModifier` sets `Cross-Origin-Resource-Policy: cross-origin` and `X-Content-Type-Options: nosniff`.
- **Default rule**: has no matches and sends everything else to backend `app` on port `3000`.

## Relationships
- **`k8s/base/app.yaml`**: the `app` backend on port 3000 is the Service this route targets for non-image traffic.
- **`k8s/base/media.yaml`**: the `media` backend on port 3902 is the Service for the bucket's web endpoint.
- **`k8s/components/gateway/gateway.yaml`**: defines the Gateway that `parentRefs: app` points to.
- **`k8s/components/gateway/kustomization.yaml`**: the component's Kustomization, which includes this resource.

## Notes
- The bucket is picked by the Host header (`<bucket>.web.garage`), so the rewrite to `media.web.garage` is required for the images rule to work. The file's header comment cites `k8s/base/garage.toml` for this convention.
- The two response headers match what `src/app/static-assets.ts` sets on a local image and Garage does not. They are needed because the frontend loads images from another origin.
- A Service's endpoints include only Ready pods. A pod whose `/readyz` returns 503 is dropped from the route.
