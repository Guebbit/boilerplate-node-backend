---
type: task
audience: [operator]
---

# Two Client Stacks

The silo decision — one client, one stack, one database — is a claim until it is demonstrated. This
page is the demonstration: two independent stacks built and run side by side on the same machine,
from the compose file exactly as shipped.

## Before you start

- A host with Podman or Docker with Compose.
- Two client names, each with its own `.env` and `secrets/` ([Secrets](./first-deploy.md#secrets)).

```mermaid
flowchart TB
    subgraph Host["one host"]
        subgraph Acme["COMPOSE_PROJECT_NAME=acme"]
            AcmeApp["app :3101"] --> AcmeDB[("database\nreplica set rs0")]
        end
        subgraph Brava["COMPOSE_PROJECT_NAME=brava"]
            BravaApp["app :3102"] --> BravaDB[("database\nreplica set rs0")]
        end
    end

    classDef acme fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef brava fill:#fce7f3,stroke:#db2777,color:#111827;
    class AcmeApp,AcmeDB acme;
    class BravaApp,BravaDB brava;
```

Every container, network and volume is namespaced by `COMPOSE_PROJECT_NAME` — the two stacks share
nothing, not even a Docker network, except the `logs` profile's log shipper:
[what it can read](first-deploy-monitoring.md#what-the-log-shipper-can-read). Each stack publishes its own loopback ports (the API's, and the image bucket's `MEDIA_WEB_PORT`, default 3074), so each
needs its own proxy route, which you run yourself, and its own `MEDIA_WEB_PORT` in the client's `.env` and in the
`/images/` snippet of its proxy.

::: warning Read this alongside the compose files
`compose.production.yaml` explains each decision inline. This
page is the walkthrough and the two demonstrations; the compose files are the source of truth.
:::

## Steps

### 1 · Bring up the first stack {#bring-up-the-first-stack}

```bash
mkdir -p clients/acme
cp .env-example clients/acme/.env   # then set real values
# and create clients/acme/secrets/, one file per secret:
# docs/operate/first-deploy.md#secrets
export COMPOSE_PROJECT_NAME=acme
docker compose --env-file "clients/acme/.env" -f compose.yaml -f compose.production.yaml build app
docker compose --env-file "clients/acme/.env" -f compose.yaml -f compose.production.yaml up -d
```

`build app` first, because `setup`, `worker`, `worker-heavy` and `cron` run the image it builds. Then one `up -d` brings up
everything in the right order — `database`'s own entrypoint generates the
replica set's keyFile, `mongo-rs-init` initiates the set, `setup` runs `db:sync`,
`access:bootstrap` and `db:sync-media` once that succeeds, then `app`/`worker`/`worker-heavy`/`cron` start.

**A fresh stack has no admin until the technician makes one**: nobody holds admin rights before then (the steps are under
[The first admin](first-deploy-after-launch.md#the-first-admin)).

## Why the database is a replica set of one

A replica set is what the app needs, not a luxury:

- **The app uses transactions.** `withTransaction` (`src/infrastructure/runtime/database.ts`) wraps
  the outbox write, note writes and the erasure cascade, and MongoDB refuses a
  transaction on a standalone `mongod`.
- **`mongodump --oplog` is not point-in-time recovery.** It gives one dump that is consistent
  ACROSS collections while writes keep arriving; a restore lands on the moment the dump ended, not on any
  minute you choose. Real PITR needs continuous oplog capture
  ([Percona Backup for MongoDB](https://docs.percona.com/percona-backup-mongodb/index.html)), which also
  needs a real replica set, not one node: [When you outgrow this](./backups.md#when-you-outgrow-this).

It is also MongoDB's own documented production topology, and a `mongodump --oplog` that cannot
capture a user without its sessions mid-write. Converting a live standalone to a set later is
a data-bearing migration; starting as a set of one is a handful of compose lines.

**The mechanics, verified against this exact compose file:**

- `database` boots `mongod --replSet rs0 --keyFile ...` under a small entrypoint wrapper
  (`docker/mongo-entrypoint.sh`) that generates the keyFile into a named volume on first boot, with
  the ownership mongod actually needs (the image's `mongodb` user, uid 999) — a host-generated,
  bind-mounted keyFile keeps the host's own uid and mongod refuses to read it.
- The existing `docker/mongo-init.js` needed **no change** for this: the official image always
  boots a temporary, flag-stripped standalone to run `docker-entrypoint-initdb.d/*` and create the
  app user, sharing the same data directory the real, replSet-enabled mongod uses afterward.
- The one genuinely new piece is `rs.initiate()` — `docker/mongo-rs-init.sh`, a one-shot service
  that waits for the real mongod, initiates the set, and waits for PRIMARY before exiting.
  `setup` waits on it finishing before `db:sync`/`access:bootstrap` run.

**Why the keyFile is not its own service.** A sibling one-shot service that `database` depended on
breaks every service depending on `database` under podman-compose 1.6/libpod, which refuses to
start anything that transitively requires an already-exited container. Generating it in
`database`'s own entrypoint avoids the chain (Docker Compose has no such restriction).

## The two demonstrations

**1. A note in `acme` is invisible to `brava`.** With `acme` running and a note created (`$ACME_TOKEN` and `$BRAVA_TOKEN` are each stack's own admin credential):

```bash
export COMPOSE_PROJECT_NAME=brava
docker compose --env-file "clients/brava/.env" -f compose.yaml -f compose.production.yaml up -d
curl -H "Authorization: Bearer $BRAVA_TOKEN" http://127.0.0.1:3102/notes   # {"items":[],...} — brava has never heard of acme
```

Check it against both databases, not just the API: `acme`'s `users` collection holds the
signed-up admin; `brava`'s holds nothing. Two stacks, two databases, zero
shared state.

**2. Deleting `brava` never touches `acme`.**

```bash
docker compose -p brava -f compose.yaml -f compose.production.yaml down -v
curl -H "Authorization: Bearer $ACME_TOKEN" http://127.0.0.1:3101/notes   # acme's note is still there
```

Every one of `brava`'s containers and named volumes is gone; `acme` never noticed. This is also the
GDPR-erasure story for a client relationship ending, demonstrated rather than asserted — silo means
"delete a client's data" is one `down -v`, not a query someone has to get right.

## When Compose stops being the answer

**Not yet.** At twenty clients, Kubernetes adds a control plane, an ingress controller,
cert-manager, a secrets pipeline and a CNI — five more things to patch — to solve a problem Compose
already solves. Several hosts running Compose, one client per machine, each behind its own proxy, is a solved problem.

Any **one** of these flips the answer:

```mermaid
flowchart TD
    T1["A VPS reboot taking every<br/>client down is unacceptable"] --> K
    T2["You deploy often enough that rolling<br/>updates and zero-downtime rollouts pay"] --> K
    T3["A contract demands isolation and resource<br/>guarantees Compose cannot demonstrate"] --> K
    T4["A second engineer joins — declarative<br/>state instead of tribal knowledge"] --> K
    K{"A trigger fired"} --> S["Pick the SHAPE: self-run k3s<br/>on your own VMs, or a managed<br/>control plane"]
    S --> M["Move Mongo to a managed service FIRST"]
```

**k3s is not the hobbyist option.** It is a CNCF-certified conformant Kubernetes distribution,
passing the same conformance suite as any other, shipped by SUSE as its supported edge product and
run by telcos at fleet scale. Its CNCF status is Sandbox, accepted 19 Aug 2020 and never promoted —
read that as governance inertia (it has a corporate owner and does not need CNCF's ladder), not
immaturity. For context, the CNCF 2025 survey puts Kubernetes production use at 82%, with 79% of
users on a managed service; managed share is roughly EKS 42% / GKE 27% / AKS 23%.

The choice is the **shape**, not the vendor — which vendors offer which shape, in which regions,
under which jurisdiction, is [Hosting](./hosting.md)'s capability matrix:

| Shape                        | What you run                              | What you get                               |
| ---------------------------- | ----------------------------------------- | ------------------------------------------ |
| Self-run k3s on your own VMs | The control plane, upgrades, etcd backups | The cheapest option, any provider with VMs |
| A managed control plane      | Only the workloads                        | Upgrades and control-plane HA done for you |

### Every concept here already has a Compose-shaped ancestor

This is why silo maps onto Kubernetes cleanly: the model does not change, only the machinery.

| Compose today                                                                                         | Kubernetes later                                                                              |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `docker compose -p acme`                                                                              | a **namespace** per client                                                                    |
| `clients/acme/.env`                                                                                   | a **Helm** values file per client                                                             |
| "don't let a client hog the box"                                                                      | **ResourceQuota** + **LimitRange** per namespace                                              |
| separate stacks can't reach each other                                                                | **NetworkPolicy**                                                                             |
| secrets as mounted files; Garage's key, and the admin key where there is one, in the untracked `.env` | **Sealed Secrets** or **External Secrets Operator** — per-client secrets that can live in git |
| your proxy's ACME client                                                                              | **cert-manager**                                                                              |
| the app's `GET /livez` healthcheck                                                                    | a **liveness probe** — already there; `GET /readyz` is the **readiness probe**                |
| the one-shot `setup` service                                                                          | a **Job**, or a pre-upgrade Helm hook                                                         |
| the `mongo-data` volume                                                                               | **StatefulSet** + **PersistentVolumeClaim**                                                   |

**The last row is the one that genuinely hurts**, and it is the strongest argument for moving Mongo
to a managed service _before_ moving to Kubernetes, not after. Running stateless app containers on
k8s is ordinary; running stateful databases on it is a discipline of its own.

Sources:
[CNCF 2025 Annual Survey](https://www.cncf.io/announcements/2026/01/20/kubernetes-established-as-the-de-facto-operating-system-for-ai-as-production-use-hits-82-in-2025-cncf-annual-cloud-native-survey/) ·
[CNCF k3s project page](https://www.cncf.io/projects/k3s/) ·
[Rancher k3s](https://www.rancher.com/products/k3s) ·
[k3s networking — Traefik by default](https://docs.k3s.io/networking/networking-services)

## Read next

| You want to                                    | Read                                             |
| ---------------------------------------------- | ------------------------------------------------ |
| Understand the tenancy model this demonstrates | [Tenancy](../understand/tenancy.md)              |
| Back up what a stack holds                     | [Backups](./backups.md)                          |
| Pick a host that can run this                  | [Hosting](./hosting.md)                          |
| See every container in the base compose file   | [Docker & Podman](../build/docker-and-podman.md) |
| Run a single stack, start to finish            | [Getting Started — Production](first-deploy.md)  |
