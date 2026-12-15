---
source: k8s/base/networkpolicy.yaml
generated_at: 2026-12-14T09:46:27.889890+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/networkpolicy.yaml

## Purpose
Defines the ingress-only NetworkPolicies for the namespace: a default deny for all pods, plus narrow allow rules for Mongo, the cache (Redis), and the media bucket. Egress is deliberately left open (the app needs the SMTP host, OAuth providers and webhook subscribers). Default-deny egress is left to recipe 5 of `docs/operate/deployment-hardening.md`.

## Key elements
- **`default-deny-ingress`**: `podSelector: {}` with `policyTypes: [Ingress]` and no rules, so every pod in the namespace refuses incoming connections unless another policy allows them.
- **`allow-mongo`**: selects pods labelled `app.kubernetes.io/name: mongo`. It allows TCP 27017 from `app`, `worker`, `worker-heavy`, `cron`, `setup`, `mongo-init` and `mongo` itself. The self-entry is there because a one-member replica set connects to its own address.
- **`allow-cache`**: selects `app.kubernetes.io/name: cache` (Redis). It allows TCP 6379 from `app`, `worker`, `worker-heavy` and `cron`.
- **`allow-media`**: selects `app.kubernetes.io/name: media`. It allows TCP 3900 (S3 port) from `app`, `worker`, `worker-heavy`, `cron` and `setup`. `setup` switches the bucket's website on and loads the fixture images.

## Relationships
- `mongo.yaml`, `cache.yaml` and `media.yaml` define the workloads that the `allow-*` policies select through their `app.kubernetes.io/name` labels (`mongo`, `cache`, `media`). The label values must match.
- `kustomization.yaml` lists this file as a base resource so the policies are applied with the rest of the namespace.

## Notes
- The policies only take effect on a CNI that enforces NetworkPolicy. On one that does not (flannel alone, for example) they are accepted and do nothing.
- The policies cover pod-to-pod traffic only. Kubelet probes come from the node and are not filtered.
- The media web port (3902) is not opened here. The gateway component opens it to the Gateway.
- Sources are matched by `podSelector` alone, so they must be in the same namespace. All `allow-*` policies use `matchExpressions` with `In` on the same label key.
- A new workload that needs to reach Mongo, Redis or media must be added to the matching `values` list, or it will be blocked by the default deny.
