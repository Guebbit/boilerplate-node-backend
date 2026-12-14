---
source: k8s/base/networkpolicy.yaml
generated_at: 2026-12-14T06:58:26.600868+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/base/networkpolicy.yaml

## Purpose
Defines the ingress-only NetworkPolicies for the namespace. It denies all pod-to-pod ingress by default, then allows specific workloads to reach Mongo, Redis (`cache`) and the media bucket. Egress is left open on purpose, because the app needs the SMTP host, OAuth providers and webhook subscribers. The file's header points to recipe 5 of `docs/operate/deployment-hardening.md` for default-deny egress.

## Key elements
- **`default-deny-ingress`**: selects every pod (`podSelector: {}`) with `policyTypes: [Ingress]` and no rules, so all ingress is refused.
- **`allow-mongo`**: lets pods labelled `app.kubernetes.io/name` in `app, worker, worker-heavy, cron, setup, mongo-init, mongo` reach pods labelled `mongo` on TCP 27017. `mongo` is on the list because a one-member replica set connects to its own address. `setup` and `mongo-init` are the two Jobs that run before the app-code workloads.
- **`allow-cache`**: lets `app, worker, worker-heavy, cron` reach `cache` (Redis) on TCP 6379.
- **`allow-media`**: lets `app, worker, worker-heavy, cron, setup` reach `media` on TCP 3900, the S3 port. `setup` switches the bucket's website on and loads the fixture images.

## Relationships
- The selectors match the `app.kubernetes.io/name` label values `app`, `worker`, `worker-heavy`, `cron`, `setup`, `cache`, `media` and `mongo`, which correspond to the workloads in `app.yaml`, `worker.yaml`, `worker-heavy.yaml`, `cron.yaml`, `setup.yaml`, `cache.yaml`, `media.yaml` and `mongo.yaml`. The `mongo-init` value in the allow-mongo list names a Job that is not among the listed neighbors.
- `k8s/components/gateway/networkpolicy.yaml` opens the media web port (3902) to the Gateway. This file does not do that.
- `kustomization.yaml` is in the same base directory and is a graph neighbour. The file content does not show how it is included.

## Notes
- Policies only take effect on a CNI that enforces NetworkPolicy. On one that doesn't (for example flannel alone), the objects are accepted and do nothing. `k8s/drill.ts` checks that the rig's CNI actually drops the traffic.
- Only pod-to-pod traffic is filtered. The kubelet's probes come from the node and are not filtered.
- NetworkPolicies are additive, so a new workload that needs to reach Mongo, cache or media must be added to the matching `values` list. Without that it is blocked by the default deny.
