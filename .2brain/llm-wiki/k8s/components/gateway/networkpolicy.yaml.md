---
source: k8s/components/gateway/networkpolicy.yaml
source_sha256: b24bd5267efeef7659279273eaf49e558c6992a1c445e8508167fe242d17319f
context_sha256: cb0480787b994e0fb64bf62ba9512c5841c97298f52565c5d3a8056d00588966
generated_at: 2026-12-14T06:59:35.329428+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/components/gateway/networkpolicy.yaml

## Purpose
A Kustomize component file that defines two NetworkPolicies allowing the Gateway's proxy pods to reach the `app` and `media` workloads. The base policy (`k8s/base/networkpolicy.yaml`) denies all other ingress to them. The proxy runs in the Gateway controller's namespace with controller-chosen labels, so this file deliberately names none and leaves placeholders for each overlay to patch.

## Key elements
- **`allow-gateway`**: selects pods labelled `app.kubernetes.io/name: app`. It allows ingress over TCP port 3000 from the proxy pods.
- **`allow-gateway-media`**: selects pods labelled `app.kubernetes.io/name: media`. It allows ingress over TCP port 3902 from the proxy pods. That is the media bucket's web port, which serves `/images/*`.
- **Placeholder selectors**: each policy's `from` entry has a `namespaceSelector` (`kubernetes.io/metadata.name: set-by-the-overlay`) and a `podSelector` (`set-by-the-overlay: set-by-the-overlay`). Overlays must replace these values.

## Relationships
- `k8s/base/networkpolicy.yaml`: supplies the deny that these policies punch exceptions through.
- `k8s/base/app.yaml` and `k8s/base/media.yaml`: define the workloads that the policies target through their `app` and `media` name labels.
- `k8s/components/gateway/kustomization.yaml`: the component that includes this file.
- `k8s/overlays/kind/envoyproxy.yaml`: the kind overlay's Envoy Gateway setup. According to the file's header comment, `k8s/overlays/kind/` patches the two selectors for Envoy Gateway.

## Notes
- Both selectors sit in a single `from` entry, so they combine with AND. This matches only the proxy pods in that namespace. Two separate entries would combine with OR, which would match every pod in the namespace plus every pod with those labels.
- An overlay that doesn't patch the placeholders leaves the policies pointing at `set-by-the-overlay`, so they match nothing real.
- Both policies must be patched. The `allow-gateway-media` policy has its own selectors.
