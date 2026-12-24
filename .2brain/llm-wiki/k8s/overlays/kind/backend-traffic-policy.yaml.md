---
source: k8s/overlays/kind/backend-traffic-policy.yaml
source_sha256: 1f7e61d06c3b675a1f1263d4e803e9d67abbca13c6253dfcbd8fd32e44f0ad24
context_sha256: 9e91d376ce8ba5cf0ed398b81529daedc5c4b26cb20b7dc7eadad9f37ca4238f
generated_at: 2026-12-24T23:18:08.340204+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/overlays/kind/backend-traffic-policy.yaml

## Purpose
An Envoy Gateway `BackendTrafficPolicy` for the kind overlay. It closes the proxy's idle upstream connections to `app` after 4 s. This is shorter than Node's 5 s keep-alive timeout (`NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS`, `src/app/security.ts`). Without it, Envoy can reuse a connection Node has just closed, and the caller gets a 502 "connection termination".

## Key elements
- `kind: BackendTrafficPolicy` (`gateway.envoyproxy.io/v1alpha1`), named `app`.
- `spec.targetRefs`: targets the `HTTPRoute` named `app` in group `gateway.networking.k8s.io`.
- `spec.timeout.http.connectionIdleTimeout: 4s`: the only setting. It is the idle limit for upstream connections.

## Relationships
- `k8s/components/gateway/httproute.yaml`: the policy's `targetRefs` point at the `HTTPRoute` named `app`, which is presumably defined there. The names must match for the policy to attach.
- `k8s/overlays/kind/kustomization.yaml`: the overlay's kustomization is the natural place for this file to be included. Its contents aren't shown here, so that is inferred from the neighbor relationship.

## Notes
- The 4 s value must stay below Node's 5 s keep-alive timeout. If one is changed, change the other with it.
- No retries are configured, on purpose. The header comment says a retry would hide the failure the drill checks for. The same comment says the drill's idle-gap phase (`k8s/drill.ts`) fails without this file.
