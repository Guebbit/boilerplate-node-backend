---
source: k8s/base/networkpolicy.yaml
source_sha256: a2d1415dcf77247835feaa0d4fdef2a2c2dfdd9a8718f9425ac1ad0e7ff705fa
context_sha256: d4cb4ef5049fabd97ce9ac7ddeafaac4f092db314513cee791b8566439e733d3
generated_at: 2026-12-19T05:59:42.622628+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/networkpolicy.yaml

## Purpose
Defines the namespace's ingress network policy: a default-deny rule plus three allow rules that open only the ports each backing service needs. Egress is left open (the app needs SMTP, OAuth providers and webhook subscribers). The file notes that default-deny egress is covered in recipe 5 of `docs/operate/deployment-hardening.md`.

## Key elements
- **`default-deny-ingress`**: empty `podSelector` selecting every pod, `policyTypes: [Ingress]` with no ingress rules, so all inbound pod-to-pod connections are refused unless another policy allows them.
- **`allow-mongo`**: selects pods labelled `app.kubernetes.io/name: mongo`. Allows TCP 27017 from `app`, `worker`, `worker-heavy`, `cron`, `setup`, `mongo-init` and `mongo`. `mongo` is included because a one-member replica set connects to its own address.
- **`allow-cache`**: selects `cache` (Redis). Allows TCP 6379 from `app`, `worker`, `worker-heavy` and `cron`.
- **`allow-media`**: selects `media`. Allows TCP 3900 (S3 port) from `app`, `worker`, `worker-heavy`, `cron` and `setup`. `setup` enables the bucket's website and loads the fixture images.

## Relationships
- `mongo.yaml`, `cache.yaml` and `media.yaml` define the workloads that the `mongo`, `cache` and `media` selectors target. The ports opened here (27017, 6379, 3900) are the ones those services serve.
- `kustomization.yaml` is the neighbor that pulls this file into the base.
- The media web port (3902) is not opened here. The file says the gateway component opens it to the Gateway.

## Notes
- Sources are matched only by label (`app.kubernetes.io/name`) within the same namespace. A new workload that needs one of these services must have its name added to the relevant `values` list.
- Policies only take effect on a CNI that enforces NetworkPolicy. On one that doesn't (e.g. flannel alone) they are accepted and do nothing. `k8s/drill.ts` checks that the rig's CNI really drops the traffic.
- The policies cover pod-to-pod traffic only. Kubelet probes come from the node and are not filtered.
