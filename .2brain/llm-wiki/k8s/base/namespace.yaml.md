---
source: k8s/base/namespace.yaml
source_sha256: 4a51f85471112e53872bf00f3cf02fd7165dcd02fc3ffc67d52e556c6b67ca63
context_sha256: 9a7dabda63cad63611273480d8b0812f2e02cc68b4a7d8d7d7a36ffcb3c156ff
generated_at: 2026-12-14T06:58:14.727312+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/namespace.yaml

## Purpose
Defines the `boilerplate` Kubernetes Namespace that holds the whole stack, and labels it with Pod Security Admission enforcement at the `restricted` level. Keeping everything in one namespace means `kubectl delete namespace boilerplate` removes all of it, including persistent volume claims.

## Key elements
- `kind: Namespace`, `metadata.name: boilerplate`: the single namespace for the stack.
- Label `pod-security.kubernetes.io/enforce: restricted`: the cluster rejects pods that run as root, keep a privilege, lack a seccomp profile, or mount a host path.
- No version label is set, so the `restricted` policy version defaults to the cluster's own.

## Relationships
- `app.yaml`: the namespace's `restricted` enforcement backs up the hardening described there. A manifest edit that drops that hardening is rejected at admission instead of drifting silently.
- `kustomization.yaml`: the kustomization is the base's entry point. This file is a standard resource for it to include so the namespace exists before the workloads.

## Notes
- The label uses `enforce`, so violating pods are rejected, not just warned about or audited.
- Deleting the namespace is destructive. It also deletes the claims, and so any persistent data.
