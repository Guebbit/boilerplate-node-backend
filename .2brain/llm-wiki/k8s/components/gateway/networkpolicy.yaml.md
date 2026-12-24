---
source: k8s/components/gateway/networkpolicy.yaml
source_sha256: b24bd5267efeef7659279273eaf49e558c6992a1c445e8508167fe242d17319f
context_sha256: 9aa99620021f9ed68db70726d76881d0128a29863d4aebce10b7d3b1e0844bb8
generated_at: 2026-12-24T23:18:00.459669+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/components/gateway/networkpolicy.yaml

## Purpose
A Kustomize component that defines two NetworkPolicies allowing the Gateway's proxy pods to reach the `app` and `media` workloads. The base policy denies other ingress, so these are the only permitted paths in. The proxy runs in the Gateway controller's namespace with controller-chosen labels, so the file deliberately names none of them. Each overlay must patch them in.

## Key elements
- **`allow-gateway`**: selects pods labelled `app.kubernetes.io/name: app`. It allows Ingress from the proxy pods on TCP 3000.
- **`allow-gateway-media`**: selects pods labelled `app.kubernetes.io/name: media`. It allows Ingress from the proxy pods on TCP 3902, the media bucket's web port, which serves `/images/*`.
- **Placeholder selectors**: each policy's `from` entry has a `namespaceSelector` (`kubernetes.io/metadata.name: set-by-the-overlay`) and a `podSelector` (`set-by-the-overlay: set-by-the-overlay`). These values are not usable as written.

## Relationships
- `k8s/base/networkpolicy.yaml`: denies the rest of the traffic to these pods, so these policies add the Gateway exceptions.
- `k8s/base/app.yaml` and `k8s/base/media.yaml`: the `app` and `media` workloads that the policies target. The ports 3000 and 3902 are the ones the policies open.
- `k8s/components/gateway/kustomization.yaml`: the component that includes this file.
- `k8s/overlays/kind/kustomization.yaml`: patches the placeholder selectors for Envoy Gateway, per the file's header comment.

## Notes
- Each policy's `from` entry holds the `namespaceSelector` and `podSelector` together, so they combine with AND and match only the proxy pods in that namespace. Splitting them into two entries would be OR, which would allow every pod in the namespace plus every pod with those labels.
- Every overlay that uses this component must patch the selectors in both policies. Otherwise the placeholders match nothing real.
