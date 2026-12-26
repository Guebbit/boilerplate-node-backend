---
source: k8s/components/gateway/networkpolicy.yaml
source_sha256: b24bd5267efeef7659279273eaf49e558c6992a1c445e8508167fe242d17319f
context_sha256: d71720a96b3af153a1d9d021420d5d4695b243f73a09b2edd93466b53dc72939
generated_at: 2026-12-24T23:26:50.995976+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/components/gateway/networkpolicy.yaml

## Purpose
Defines two Kubernetes `NetworkPolicy` objects that let the Gateway's proxy pods reach the `app` and `media` workloads. A separate base policy denies everything else. The proxy runs in the gateway controller's namespace with labels the controller chooses, so this file names none of them. Each overlay patches in the real values.

## Key elements
- **`allow-gateway`**
  - Selects pods labeled `app.kubernetes.io/name: app`.
  - Ingress-only.
  - Allows TCP 3000 from the proxy pods.
- **`allow-gateway-media`**
  - Selects pods labeled `app.kubernetes.io/name: media`.
  - Ingress-only.
  - Allows TCP 3902, the media bucket's web port, which serves `/images/*`.
- **Placeholder selectors**
  - Each policy's single `from` entry has a `namespaceSelector` with `kubernetes.io/metadata.name: set-by-the-overlay`.
  - It also has a `podSelector` with the label `set-by-the-overlay: set-by-the-overlay`.
  - Both are deliberately invalid stand-ins that overlays must replace.

## Relationships
- `k8s/base/app.yaml` and `k8s/base/media.yaml` define the workloads these policies target. The pod selectors match their workload name labels. The ports 3000 and 3902 correspond to their HTTP ports.
- `k8s/components/gateway/kustomization.yaml` presumably includes this file in the gateway component.
- `k8s/overlays/kind/kustomization.yaml` patches the placeholder selectors in both policies for Envoy Gateway.

## Notes
- The `namespaceSelector` and `podSelector` sit in one `from` entry, so they combine with AND. The result is only the proxy pods in that namespace. Splitting them into two entries would be OR. It would allow every pod in the namespace plus every pod with those labels, from any namespace.
- An overlay that doesn't patch both policies leaves the placeholder selectors in place. They match nothing, so the Gateway is blocked.
- Any new overlay for a different gateway controller must patch the selectors in both documents.
