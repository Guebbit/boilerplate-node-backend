---
source: k8s/components/gateway/networkpolicy.yaml
source_sha256: b24bd5267efeef7659279273eaf49e558c6992a1c445e8508167fe242d17319f
context_sha256: 9bc552405e43b12e4c5cc4b57bc878e2ceb0648bbfbf61b7544c2e3bb38c7821
generated_at: 2026-12-14T09:47:28.108105+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/components/gateway/networkpolicy.yaml

## Purpose
Defines two NetworkPolicies that let the Gateway's proxy pods reach the `app` and `media` workloads. A base policy elsewhere denies all other ingress to them. The proxy runs in the Gateway controller's namespace with controller-chosen labels, so this file deliberately names none of them. Each overlay must patch in the real selectors.

## Key elements
- **`allow-gateway`** (NetworkPolicy): selects pods labelled `app.kubernetes.io/name: app`. It allows Ingress over TCP port `3000` from the proxy pods.
- **`allow-gateway-media`** (NetworkPolicy): selects pods labelled `app.kubernetes.io/name: media`. It allows Ingress over TCP port `3902`, the media bucket's web port, which serves `/images/*`.
- **Placeholder selectors**: both policies have a `from` entry with `namespaceSelector` (`kubernetes.io/metadata.name: set-by-the-overlay`) and `podSelector` (`set-by-the-overlay: set-by-the-overlay`). These values are not valid for any real cluster until patched.

## Relationships
- `k8s/base/app.yaml` and `k8s/base/media.yaml`: these define the workloads the `podSelector`s target through the name labels (`app`, `media`). The ports `3000` and `3902` are meant to match their HTTP ports.
- `k8s/components/gateway/kustomization.yaml`: this is the component that includes this file.

## Notes
- Each policy's `from` entry holds `namespaceSelector` and `podSelector` together, so they combine with AND and match only the proxy pods in that namespace. Splitting them into two entries would be OR. That would admit every pod in the namespace plus every pod elsewhere with those labels. Keep them in one entry when patching.
- Any overlay that uses this component and does not patch both policies leaves them matching nothing real, so the Gateway cannot reach the backends.
- Only `Ingress` is governed (`policyTypes: [Ingress]`).
- The file's comments say the overlay at `k8s/overlays/kind/` patches the selectors for Envoy Gateway, and that `k8s/base/networkpolicy.yaml` holds the deny baseline.
