# boilerplate-node-api-mongodb-mongoose

> Express 5 + TypeScript + Mongoose REST API. Contract-first, modular, observable.
> Paired with [`boilerplate-vue-frontend`](https://github.com/Guebbit/boilerplate-vue-frontend).

**📚 The documentation is the real reference — this file is only the door.**
Run `npm run docs:dev` (or open `:3090` once the stack is up), or read `docs/`.

::: tip Uploaded images live in a bucket
`imageStore` (`src/infrastructure/adapters/image-store.ts`) keeps promoted images in an S3-compatible
bucket: Garage in both compose stacks and in `k8s/base`, any S3 server by setting `NODE_MEDIA_S3_*`. Every
replica and worker shares it, and a rebuilt container loses nothing. The default `NODE_MEDIA_DRIVER=local`
(a plain checkout without compose) still writes to the container's own filesystem, where a rebuild loses
every upload. [Image processing](docs/understand/image-processing.md) has the whole story.
:::

---

## This repository: the empty tier

This is `boilerplate-node-backend`, the empty tier: the kernel, one example domain to copy (`notes`),
`admin-key`, one shared key to sign in with, and `site`, who runs the site. There are no accounts, no users, no roles screen, no mail
and no webhooks. **It is a skeleton, not a legal or working site**: the privacy and legal pages and the
operator slot ship, but their text and the operator are yours to write for your own project.

Two more tiers build on this one:

- the `core` branch of this repository: this tier plus accounts, access, users, api keys, audit logs, locales,
  webhooks and observability.
- `poc-shop-backend`: core plus the shop.

How the three relate, and where a fix lands: [Branches and forks](docs/understand/branches-and-forks.md).

### The admin key

Nobody can sign in until you set a key. It is optional on purpose: it is the one way to sign in on this
tier, and a fork that adds real accounts removes it (two sign-in modules refuse to start together).

```bash
openssl rand -hex 32       # put the output in .env as NODE_ADMIN_KEY=
```

A request with `Authorization: Bearer <the key>` is the administrator of the site, with every right. Check
the key and decide whether you want it: it is shared, it has no second factor, and it never expires.
Without it every guarded route answers 401. See [admin-key](docs/modules/admin-key.md).

### Switch on

The empty tier ships everything below switched off. One line and one command or variable each:

- **Sign-in (the admin key)** — `openssl rand -hex 32`, then `NODE_ADMIN_KEY=<the output>` in `.env`. Send
  `Authorization: Bearer <the key>`; in a dev or e2e build of the paired frontend, its key screen asks
  for it once per tab; a production frontend has no key screen.
  [admin-key](docs/modules/admin-key.md)
- **Umami analytics** — `npm run compose:up:full` starts the `analytics` profile, and `NODE_ANALYTICS_PROVIDER=umami`
  in `.env` makes the app send to it (compose defaults to `none`). The frontend's `VITE_UMAMI_SRC` and
  `VITE_UMAMI_WEBSITE_ID` name the tracker. [Product analytics](docs/understand/analytics.md)
- **OpenTelemetry tracing** — set `OTEL_EXPORTER_OTLP_ENDPOINT`, e.g. `http://localhost:4318`. Unset, no trace
  leaves the app. [OpenTelemetry](docs/operate/opentelemetry.md)
- **Browser crash reports (Faro)** — set the frontend's `VITE_FARO_URL` to a Faro receiver's collect URL. The empty
  tier ships no receiver: it comes from core. [Add the app layer from core](docs/operate/add-monitoring-from-core.md)
- **Host monitoring and alerts** — `COMPOSE_PROFILES=bundled,monitoring` for Prometheus, Alertmanager and node_exporter,
  `bundled,monitoring,logs` to add Loki and Alloy; the `ALERT_*` knobs in `.env` say who is told.
  [Monitoring and alerts](docs/operate/first-deploy-monitoring.md)
- **The app layer** (the metrics route and the app's alert rules, Grafana, Tempo, the Faro receiver) — not in this tier.
  [Add the app layer from core](docs/operate/add-monitoring-from-core.md) lists what to copy from core.

---

## Start here

This stack is **container-first**: the shipped `.env` uses compose service hostnames.

```bash
npm install
npm run setup              # creates .env from .env-example, fills every secret it refuses to boot without
npm run compose:up         # podman by default, CONTAINER_ENGINE=docker for Docker — 10 containers: app, worker, worker-heavy, cron, edge, database, cache, limits, queue, media
```

That is the whole setup. The `app` container runs `npm run db:bootstrap` before starting, so the
database is indexed and seeded on first boot — you get demo notes rather than empty lists.

```bash
curl http://localhost:3000/            # health probe, with trace headers
```

Umami analytics and the docs site are opt-in, a weight most machines don't want running by default:

```bash
npm run compose:up:full   # adds analytics + the docs site
```

`compose:restart` and `compose:rebuild` honour the same profiles: set `COMPOSE_PROFILES` in `.env`
once to keep the full stack across restarts, instead of passing `:full` every time.

→ Host mode, the collections, the pre-commit gate: **[Getting Started](./docs/build/run-locally.md)**
→ Ports and running the pair: **[Pairing & Ports](./docs/build/pairing-and-ports.md)**
→ What to set up by hand before it is yours (accounts, keys, domain, legal): **[INSTALL.md](./INSTALL.md)**

---

## What this is

```mermaid
flowchart LR
    REQ["Request"] --> MW["kernel middlewares<br/>auth · locale · rate limit"]
    MW --> CTRL["module controller"]
    CTRL --> SVC["service"]
    SVC --> REPO["repository"]
    REPO --> DB[("MongoDB")]
    SVC -.-> EV["domain events"]
    SVC --> CACHE[("Redis")]
    CTRL --> OTEL["traces · metrics · audit"]

    classDef edge fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef mod fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef store fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef obs fill:#ede9fe,stroke:#7c3aed,color:#111827;
    class REQ,MW edge;
    class CTRL,SVC,REPO,EV mod;
    class DB,CACHE store;
    class OTEL obs;
```

It is a **Silo** deployment: one deployment per client, and **one client per machine is the supported
shape**. See [tenancy](docs/understand/tenancy.md); the manual alternative (several stacks on one host,
each on its own loopback port, your own proxy) is in [Two Client Stacks](docs/operate/two-client-stacks.md).

Four ideas carry the whole repository:

1. **A module is a value, not a convention.** Every domain declares what it needs — routes,
   locales, event subscriptions, contract fragments — in one typed object. `src/modules.generated.ts`
   (generated from the folders) lists them, and the registry refuses to boot on missing or placeholder config rather than
   failing at the first request. See [Adding & removing a module](docs/build/module-lifecycle.md)
   for what a domain actually costs to add or remove.
2. **The contract is an output, not a document.** `openapi.yaml` is assembled from per-module
   fragments and generates the typed client and Zod schemas that both repositories import.
3. **Layers stay honest.** `kernel` knows no domain, `infrastructure` knows no domain,
   `modules/*` know each other only through declared dependencies or domain events.
4. **Observability is wired, not planned.** OpenTelemetry traces, Prometheus metrics, Winston to
   Loki, an audit trail, and Grafana dashboards, all running in the dev stack.

---

## Where things live

The tiers, their folders and their main job are one table: [Layers](./docs/understand/layers.md#quick-map).
The domains are `src/modules/*` (each one deletable; `src/modules/notes` is the one to copy for a new
domain), the contract and everything generated from it is `api.generated/`, and `shared/` holds what both backends
read (`rules/`, `cases/`, `locales/`, `scenarios/`, `templates/`, the authorization keys). The demo records
are `scenarios/`, outside `src/` entirely; index sync and the one-off data scripts are `scripts/db/`.

---

## The map

| You want to                         | Read                                                                                                                                |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Get it running                      | [Getting Started](./docs/build/run-locally.md)                                                                                      |
| **Read the code, first time**       | **[Reading Path](./docs/understand/reading-path.md)** — nine files, in order                                                        |
| Look up a folder, a route or a term | [Reference](./docs/reference/start.md) — one hop to an answer                                                                       |
| Understand the shape                | [Architecture](./docs/understand/architecture.md) · [Layers](./docs/understand/layers.md) · [Modules](./docs/understand/modules.md) |
| Add or remove a domain              | [Adding & Removing a Module](./docs/build/module-lifecycle.md)                                                                      |
| Change an endpoint                  | [OpenAPI Workflow](./docs/build/openapi-workflow.md) · [Regenerating](./docs/build/regenerating.md)                                 |
| Run the pair                        | [Pairing & Ports](./docs/build/pairing-and-ports.md)                                                                                |
| Look up a script                    | [Package Scripts](./docs/reference/package-scripts.md)                                                                              |
| Catch an outbound mail              | [Docker & Podman](./docs/build/docker-and-podman-reference.md#integrations-opt-in) — the `integrations` profile                     |
| Understand a dependency             | [Tools Explained](./docs/understand/tools-explained.md)                                                                             |
| Test something                      | [Testing overview](./docs/build/testing-and-docs.md)                                                                                |
| Deploy it                           | [Getting Started — Production](./docs/operate/first-deploy.md)                                                                      |

---

## Before you commit

```bash
npm run complete    # build + all tests + lint + format check — several minutes
```

The pre-commit hook (also run on a conflict-free merge) runs a lighter slice of it (lint-staged fixes the staged files, then `complete:light:gates` and `test:staged`);
`npm run complete:fix` is the full gate with lint and
formatting fixed rather than reported. Outside it, by hand: `npm run complete:manual`
(`test:prism`), `npm run mutation`, `npm run test:fuzz`, and `npm run bench`.

---

## License

AGPL-3.0-or-later. See [LICENSE](./LICENSE).

Copyright (C) 2023-2026 Andrea Guerzoni. This program is free software: you can redistribute it
and/or modify it under the terms of the GNU Affero General Public License as published by the Free
Software Foundation, either version 3 of the License, or (at your option) any later version. It is
distributed WITHOUT ANY WARRANTY; see the GNU Affero General Public License for details.

Every site built on this backend is a network service, so AGPL §13 applies: if you modify it, you
must offer everyone who interacts with it remotely a way to get the Corresponding Source of your
modified version — not just to someone you hand a copy to. The paired frontend is shipped straight
to browsers, so the same obligation covers it and the AGPL toolkits it bundles
(`@guebbit/vue-toolkit`, `@guebbit/js-toolkit`).

This binds _you_, the operator, not your users. It is not legal advice — some organisations forbid
AGPL dependencies outright; check before adopting.

The dev/production containers this repo composes carry their own licences, independent of the
above: `mongo` (SSPL), `redis` (RSAL/SSPL), and Grafana Labs' own images — Grafana, Loki, Tempo,
Alloy (AGPL). Prometheus and Alertmanager are unrelated CNCF projects, Apache-2.0.
