---
source: k8s/base/networkpolicy.yaml
source_sha256: a2d1415dcf77247835feaa0d4fdef2a2c2dfdd9a8718f9425ac1ad0e7ff705fa
context_sha256: 6258304c8b167a798435651de97e798cf7babd32219d22eb0503c7e2fc7c4670
generated_at: 2026-12-19T04:22:33.017711+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/networkpolicy.yaml

## Purpose
Defines the namespace's ingress firewall as Kubernetes `NetworkPolicy` objects: deny all pod-to-pod ingress by default, then allow specific workloads to reach Mongo, the cache and the media bucket. Egress is left open (the app needs SMTP, OAuth providers and webhook subscribers). The file points to recipe 5 of `docs/operate/deployment-hardening.md` for default-deny egress.

## Key elements
- **`default-deny-ingress`**: empty `podSelector` with `policyTypes: [Ingress]`, so every pod in the namespace refuses incoming connections unless another policy allows them.
- **`allow-mongo`**: selects pods labeled `app.kubernetes.io/name: mongo`. Allows TCP 27017 from pods named `app`, `worker`, `worker-heavy`, `cron`, `setup`, `mongo-init` and `mongo`. Mongo is on the list because a one-member replica set connects to its own address.
- **`allow-cache`**: selects pods labeled `app.kubernetes.io/name: cache` (Redis). Allows TCP 6379 from `app`, `worker`, `worker-heavy` and `cron`.
- **`allow-media`**: selects pods labeled `app.kubernetes.io/name: media`. Allows TCP 3900 (the S3 port) from `app`, `worker`, `worker-heavy`, `cron` and `setup`. `setup` switches the bucket's website on and carries in the fixture images.

## Relationships
- The `from` selectors match the workload names used by `app.yaml`, `worker.yaml`, `worker-heavy.yaml`, `cron.yaml` and `setup.yaml`. The targets are `mongo.yaml` (including the `mongo-init` Job), `cache.yaml` and `media.yaml`. Renaming a workload or adding one that needs one of these backends means editing the matching `values` list here.
- `k8s/components/gateway/networkpolicy.yaml` opens the media web port (3902) to the Gateway. This file does not do that.
- `kustomization.yaml` is the base kustomization listed as a neighbor of this file.

## Notes
- The policies only take effect on a CNI that enforces `NetworkPolicy`. On one that doesn't (flannel alone, for example) the objects are accepted and do nothing. The file's header says `k8s/drill.ts` checks that the rig's CNI really drops the traffic.
- Kubelet probes come from the node and are not filtered.
- Only ingress is restricted, so egress stays open.
- The policies are additive: any pod matched by one of the allow policies is reachable only from the sources it lists. No `allow-*` policy covers `app`, `worker`, `worker-heavy`, `cron` or `setup`, so the default deny applies to them. Any ingress they need comes from elsewhere, such as the gateway component.
- Only TCP is allowed, and only on the ports listed: 27017, 6379 and 3900.
