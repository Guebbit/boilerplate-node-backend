---
source: k8s/base/namespace.yaml
source_sha256: 4a51f85471112e53872bf00f3cf02fd7165dcd02fc3ffc67d52e556c6b67ca63
context_sha256: cbeb4517c5757dbdebd22bec5349ef6f13bab1593904cf6c875bc28c71f17488
generated_at: 2026-12-24T23:16:46.979385+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/namespace.yaml

## Purpose
Defines the `boilerplate` Kubernetes Namespace that holds the whole stack, and turns on Pod Security Admission at the `restricted` level for it. Keeping everything in one namespace means deleting it removes every resource in it, including persistent volume claims.

## Key elements
- `kind: Namespace`, `metadata.name: boilerplate`: the single namespace for the stack.
- Label `pod-security.kubernetes.io/enforce: restricted`: the cluster rejects pods that run as root, keep privileges, lack a seccomp profile, or mount host paths. The Pod Security Standards version is not pinned, so it defaults to the cluster's own.

## Relationships
- `k8s/base/app.yaml`: the app's workloads are admitted into this namespace and so must meet the `restricted` profile. The file's comments say this keeps manifest edits from drifting away from the hardening already in `app.yaml`.

## Notes
- `kubectl delete namespace boilerplate` is destructive. It removes all resources in the namespace, claims included.
- Only `enforce` is set. No `audit` or `warn` labels are present.
- Violations are rejected at admission time. A non-compliant pod spec fails to create rather than running with warnings.
