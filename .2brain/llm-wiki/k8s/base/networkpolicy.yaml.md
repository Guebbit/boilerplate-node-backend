---
source: k8s/base/networkpolicy.yaml
source_sha256: a2d1415dcf77247835feaa0d4fdef2a2c2dfdd9a8718f9425ac1ad0e7ff705fa
context_sha256: c4501624f6acbb4fc0e770d868b680d2cbc3cb0188d631a2d3fb3cd2fa219259
generated_at: 2026-12-24T23:16:58.132870+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/networkpolicy.yaml

## Purpose
Defines the namespace's ingress firewall as Kubernetes `NetworkPolicy` objects: everything is denied by default, then specific policies open the data-store ports to the workloads that need them. It covers ingress only. Egress stays open because the app needs the SMTP host, OAuth providers and webhook subscribers. The file's header points to recipe 5 of `docs/operate/deployment-hardening.md` for default-deny egress.

## Key elements
- **`default-deny-ingress`**: has an empty `podSelector` and `policyTypes: [Ingress]`, so every pod in the namespace refuses incoming connections unless another policy allows them.
- **`allow-mongo`**: selects pods named `mongo`. It allows TCP 27017 from pods named `app`, `worker`, `worker-heavy`, `cron`, `setup`, `mongo-init` and `mongo`. Mongo is on the list because a one-member replica set connects to its own address.
- **`allow-cache`**: selects pods named `cache` (the Redis Service). It allows TCP 6379 from `app`, `worker`, `worker-heavy` and `cron`.
- **`allow-media`**: selects pods named `media`. It allows TCP 3900 (the S3 port) from `app`, `worker`, `worker-heavy`, `cron` and `setup`. `setup` is allowed because it switches the bucket's website on and carries in the fixture images.

All matching uses `app.kubernetes.io/name` labels.

## Relationships
- `k8s/base/mongo.yaml`, `k8s/base/cache.yaml` and `k8s/base/media.yaml` define the workloads these policies select. Their `app.kubernetes.io/name` labels must match the values used here.
- `k8s/components/gateway/networkpolicy.yaml` opens the media web port (3902) to the Gateway. This file deliberately does not open it.
- `docs/operate/deployment-hardening.md` holds recipe 5, the default-deny egress recipe, which is the way to restrict egress.

## Notes
- The cluster needs a CNI that enforces `NetworkPolicy`. On one that doesn't (flannel alone, for example) the objects are accepted but do nothing. The header comment says `k8s/drill.ts` checks that the rig's CNI really drops the traffic.
- Only pod-to-pod traffic is filtered. The kubelet's own probes come from the node and are not affected.
- Anything not named in an allow list is blocked by the default deny. A new workload that needs Mongo, Redis or media must have its `app.kubernetes.io/name` added to the relevant list.
