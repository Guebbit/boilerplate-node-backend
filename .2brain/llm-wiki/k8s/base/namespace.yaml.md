---
source: k8s/base/namespace.yaml
source_sha256: 4a51f85471112e53872bf00f3cf02fd7165dcd02fc3ffc67d52e556c6b67ca63
context_sha256: 9a7dabda63cad63611273480d8b0812f2e02cc68b4a7d8d7d7a36ffcb3c156ff
generated_at: 2026-12-14T09:46:16.766530+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/namespace.yaml

## Purpose
Defines the `boilerplate` Kubernetes Namespace that holds the whole stack, and applies the Pod Security Admission `restricted` profile to it. Keeping everything in one namespace means `kubectl delete namespace boilerplate` removes all resources, including persistent volume claims.

## Key elements
- `kind: Namespace`, `metadata.name: boilerplate`: the single namespace for the stack.
- Label `pod-security.kubernetes.io/enforce: restricted`: the cluster rejects pods that run as root, keep privileges, lack a seccomp profile, or mount host paths.
- No `enforce-version` label is set, so the policy version defaults to the cluster's own.

## Relationships
- `k8s/base/app.yaml`: the workload is subject to this namespace's `restricted` enforcement. The file's comments say the label exists so manifest edits cannot drift away from the hardening in `app.yaml`.
- `k8s/base/kustomization.yaml`: the neighbor that assembles the base. The namespace file itself contains no reference to it.

## Notes
- Only `enforce` is set, so violating pods are rejected outright. No `audit` or `warn` modes are configured.
- Deleting the namespace is destructive. It also deletes claims, so persistent data is lost.
