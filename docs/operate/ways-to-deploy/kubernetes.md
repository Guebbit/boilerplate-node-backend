---
type: concept
audience: [architect, operator]
---

# Kubernetes

Not a supported deployment target: this repo runs one host per stack by decision. It does ship a **starting point**,
`k8s/`, whose only tested home is a kind cluster, on a developer machine and weekly in CI ([Kubernetes testing](../../build/kubernetes-testing.md)).
Read it as the answer to "what would the app need on Kubernetes", not as a chart to install. This page says what is
there, what is yours to add, and when to revisit.

```mermaid
flowchart LR
    Client["client"] --> Gateway["Gateway + HTTPRoute\n(component, optional)"]
    Gateway --> Svc["Service app"]
    Svc --> App["Deployment app × 3\nstartup / liveness / readiness"]
    Setup["Job setup\nindexes + media bucket"] --> DB[("Mongo\nStatefulSet rs0")]
    App --> DB
    App --> Redis[("Redis\nnoeviction")]
    App --> Vol[("one RWO claim\nimages, storage, quarantine")]
    Worker["Deployment worker × 1\nqueue consumers"] --> DB
    Worker --> Vol
    WorkerHeavy["Deployment worker-heavy × 1\nCPU/memory-bound jobs"] --> DB
    WorkerHeavy --> Vol
    Cron["Deployment cron × 1\nsupercronic"] --> DB
    Cron --> Vol
```

## What `k8s/` ships, and what a real cluster changes

| Piece              | In `k8s/base`                                                                                                                                                                           | On a real cluster                                                                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| App                | `Deployment` × 3, hardened like compose, startup/liveness/readiness                                                                                                                     | Your replica count, requests and limits                                                                                                                            |
| Config and secrets | A generated `ConfigMap`; secrets are `NODE_*_FILE` mounts of a Secret                                                                                                                   | The Secret from your own store; `edge-env` with your real URL                                                                                                      |
| Mail               | No mail settings: the kind overlay sets placeholders for the rig                                                                                                                        | `NODE_SUPPORT_EMAIL` (the app does not start without it), `NODE_SMTP_HOST`, `_USER`, `_SENDER`, and the `smtp_password` secret                                     |
| Operator identity  | No `NODE_LEGAL_*`, and the app starts without; the kind overlay invents one for the rig                                                                                                 | Your `NODE_LEGAL_NAME`, `_STREET`, `_CITY`, `_ZIP`, `_COUNTRY`; unset, the [legal pages](../../modules/site.md#operator-identity) show a missing-text box          |
| Proxy hops         | `NODE_TRUST_PROXY_HOPS=1`, for the Gateway's proxy                                                                                                                                      | The number of proxies in front. With none, set `0`, or a caller can [forge its address](../../understand/security.md#trust-proxy-and-the-two-ways-to-get-it-wrong) |
| Redis              | One `cache` Deployment for the cache and the rate-limit counters, no password, nothing kept across a restart                                                                            | Your own Redis with a password, the counters on a separate instance, as `compose.production.yaml` does                                                             |
| Database           | A one-member Mongo `StatefulSet` with no TLS or auth                                                                                                                                    | A managed MongoDB: set `NODE_DB_URI`, drop `k8s/base/mongo.yaml`                                                                                                   |
| Queue consumers    | `worker` (light and external jobs) and `worker-heavy` (image and export jobs, memory-capped) Deployments (`src/worker.ts`), 1 replica each; the kind overlay sets both to 0 (no broker) | Your replica count; needs a broker (`NODE_RABBITMQ_URL`) to do anything                                                                                            |
| Scheduled jobs     | One `cron` Deployment (supercronic), 1 replica, `Recreate`                                                                                                                              | The same, or one `CronJob` per `docker/crontab` line                                                                                                               |
| Network rules      | `NetworkPolicy`: default-deny ingress, then Mongo and Redis open to the app-code pods only; `components/gateway` adds the Gateway's proxy → `app`                                       | A CNI that enforces it, and an allow rule for your own Ingress controller and your metrics scraper ([recipe 6](../deployment-hardening.md#on-kubernetes))          |
| Public traffic     | None in `base`; `components/gateway` is a Gateway API Gateway + route                                                                                                                   | Your Gateway or Ingress, with TLS                                                                                                                                  |
| Uploads            | The `media` StatefulSet (Garage, one `ReadWriteOnce` claim) holds the images; the `data` claim keeps only the stored files and the quarantine                                           | An S3-compatible `ImageStore` or a `ReadWriteMany` class                                                                                                           |
| Packaging          | Kustomize: `base`, a gateway component, a `kind` overlay                                                                                                                                | Your own overlay (or a Helm chart)                                                                                                                                 |

`cron` is a Deployment, not a `CronJob` per schedule: supercronic already is the scheduler, and one container gives every
job the same environment, volumes and health check as the compose `cron` service. The crontab is generated into
`k8s/base/crontab` by `npm run regenerate`, so it cannot drift from `docker/crontab`.

## When to revisit

The decision to stay on one host has a trigger list: [Tenancy § when to revisit](../../understand/tenancy.md#_9-·-when-to-revisit-this-decision).

## Read next

- [Ways to deploy](./index.md)
- [Docker server](./docker-server.md)
