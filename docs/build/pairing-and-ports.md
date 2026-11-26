---
type: concept
audience: [developer]
---

# Pairing & Ports

How this API and the paired frontend run side by side, and which host port everything claims.

## The integration contract is two disjoint port blocks

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 45, 'rankSpacing': 55}}}%%
flowchart TD
    B["Browser<br/>on the host"]
    B -->|"localhost:8080"| FE["Frontend stack<br/>8080–8099"]
    B -->|"localhost:3000"| API["API stack<br/>3000–3099"]
    B -->|"localhost:12347"| ALLOY["Alloy · Faro receiver"]
    B -->|"localhost:3080"| UMAMI["Umami"]

    subgraph S1["compose project: frontend"]
        FE
    end
    subgraph S2["compose project: api"]
        API
        ALLOY
        UMAMI
    end

    classDef browser fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef fe fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef be fill:#dcfce7,stroke:#16a34a,color:#111827;
    class B browser;
    class FE fe;
    class API,ALLOY,UMAMI be;
```

The two stacks stay **independent** — separate compose projects, separate networks, nothing to
join. The only thing crossing the boundary is the user's browser, which runs on the host: it
resolves the frontend's `VITE_API_URL` itself, so the frontend always addresses this API through a
**host** port (`http://localhost:3000`), never a compose service name.

That is the whole reason the port blocks must not overlap, and it is why there is no shared
network anywhere in either compose file.

**Start this stack first.** It owns the API, plus the Alloy Faro receiver and Umami that the
frontend's browser code posts to.

## What has to line up

| This repo (`.env`)                                                                                                  | Frontend (`.env`)                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NODE_PORT=3000`                                                                                                    | `VITE_API_URL=http://localhost:3000`                                                                                                                         |
| `NODE_CORS_ORIGIN` contains `:8080`, `:8085`                                                                        | dev server `8080`, e2e server `8085`                                                                                                                         |
| `ALLOY_FARO_PORT=12347`                                                                                             | `VITE_FARO_URL=…:12347/collect`                                                                                                                              |
| `UMAMI_PORT=3080`                                                                                                   | `VITE_UMAMI_SRC=…:3080/script.js`                                                                                                                            |
| `UMAMI_WEBSITE_ID`                                                                                                  | `VITE_UMAMI_WEBSITE_ID` (same UUID)                                                                                                                          |
| compose image repositories: `redis`, `rabbitmq`, `webhook-tester`, `postgres`, `mailpit`, `umami`, `mongo`, `caddy` | `boilerplate-vue-frontend/.github/workflows/e2e-live.yml` reads each by repository, first match; one removed or swapped fails its run with a named `::error` |

The shipped defaults on both sides already match; the table is for when you move a port.

## Host port map

This repo owns **`3000–3099`**, plus the well-known ports of the infrastructure images it runs.
The paired frontend owns **`8080–8099`**.

| Service                       | Host port         | Env var                                           |
| ----------------------------- | ----------------- | ------------------------------------------------- |
| API                           | `3000`            | `NODE_PORT`                                       |
| Grafana                       | `3001`            | `GRAFANA_PORT`                                    |
| webhook-tester (https proxy)  | `3070`            | `WEBHOOK_TESTER_PORT`                             |
| Gatus (heartbeat status UI)   | `3071`            | `GATUS_PORT`                                      |
| Kubernetes rig (kind edge)    | `3072`            | `K8S_RIG_PORT`                                    |
| ntfy (local push server)      | `3073`            | `NTFY_PORT`                                       |
| Media bucket web (production) | `3074`            | `MEDIA_WEB_PORT`                                  |
| Mailpit (SMTP / inbox UI)     | `1025` / `8025`   | `MAILPIT_SMTP_PORT` / `MAILPIT_UI_PORT`           |
| Umami dashboard / tracker     | `3080`            | `UMAMI_PORT`                                      |
| Zammad (helpdesk profile)     | `3060`            | `ZAMMAD_PORT`                                     |
| Docs (VitePress + Nginx)      | `3090`            | `DOCS_PORT`                                       |
| Loki                          | `3100`            | `LOKI_PORT`                                       |
| OTel Collector (HTTP / gRPC)  | `4318` / `4317`   | `OTEL_OTLP_HTTP_PORT` / `OTEL_OTLP_GRPC_PORT`     |
| RabbitMQ (AMQP / management)  | `5672` / `15672`  | `RABBITMQ_AMQP_PORT` / `RABBITMQ_MANAGEMENT_PORT` |
| Redis                         | `6379`            | `NODE_REDIS_PORT`                                 |
| Prometheus                    | `9090`            | `PROMETHEUS_PORT`                                 |
| Alertmanager                  | `9093`            | `ALERTMANAGER_PORT`                               |
| Alloy (Faro receiver / UI)    | `12347` / `12345` | `ALLOY_FARO_PORT` / `ALLOY_UI_PORT`               |
| MongoDB                       | `27017`           | `NODE_MONGODB_PORT`                               |
| Redis (rate-limit counters)   | `6380`            | `NODE_LIMITS_REDIS_PORT`                          |

The [backup server](../operate/backup-server.md) publishes `8000` (`BACKUP_SERVER_PORT`) too, but on the **second
machine**, not beside a stack, so it needs no slot in this map.

New services belong inside `3000–3099`. Every entry is overridable through the env var in the
right-hand column if a port is already taken.

::: danger `DOCS_PORT` must never go back to `4173`
That is VitePress's own `preview` default, which the paired frontend uses on the host. The two
docs containers and the frontend's e2e Vite server all collided there once; this port map exists
because of it.
:::

## Keeping the pair in step

`openapi.yaml` is the canonical contract for **both** repositories, and this one produces it.

- After any contract edit, run `npm run regenerate`: it bundles, generates and hands the shared
  documents to the frontend checkout. `api.generated/` and `openapi.yaml` are gitignored, so there is nothing
  generated to commit there — see [Regenerating After a Change](regenerating.md).
- Keep paired branches aligned before merging a contract change: a backend branch and the frontend
  branch that consumes it are one change in two repositories.
- `npm run check` is the guard. It reports the shared bundles as forked when the two
  sides disagree, which is exactly what you want to see before a merge rather than after.

### `FORKED` usually means _behind_

The check compares two working copies, and it cannot tell "someone edited the contract" from "this
checkout has not pulled". A second clone of this repo — `boilerplate-node-backend-2` and the like,
same `origin`, different directory — will report `FORKED` the moment either one is a few commits
stale, and the frontend's copy will look like it belongs to the _other_ backend.

So pull both sides before concluding anything about pairing. A genuine fork is rare; a stale
checkout is the ordinary explanation, and the two are indistinguishable from the message alone.

### Which frontend a script means

Every pairing script (`sync:frontend`, the spec-identity check, `regenerate`, the docs reference
check) asks one resolver, `scripts/pairing/paired-frontend-path.ts`. The first non-empty value
wins:

1. `FRONTEND_PATH` in the shell — a one-off run, or CI;
2. `FRONTEND_PATH` in `.env`;
3. `../boilerplate-vue-frontend`, the sibling checkout.

The resolver reads `.env` itself, because `npm run` does not. That way no script can quietly skip
the file and aim at a different frontend than the others.

### Worktrees sync into their own pair

A backend branch in a linked `git worktree` pairs with a frontend worktree of its own. Point that
worktree's `.env` at it:

```sh
FRONTEND_PATH=../../../../boilerplate-vue-frontend/.claude/worktrees/<lane>
```

`sync:frontend` refuses to write into the frontend's **main** checkout from a linked worktree.
Frontend main takes a contract only from backend main, right after the merge it mirrors. Otherwise
a branch's contract reaches frontend main before the backend code does, and the two mains disagree
until the merge catches up. `--dry` still runs, since it writes nothing.

```mermaid
flowchart TD
    A[npm run sync:frontend] --> B{This checkout is a<br/>linked worktree?}
    B -- no: backend main --> W[Write into the resolved frontend]
    B -- yes --> C{Resolved frontend is<br/>a main checkout?}
    C -- no: its paired worktree --> W
    C -- yes --> R[Refuse: point FRONTEND_PATH at the<br/>paired worktree, or sync after merging]
```

### Seed credentials are published, not copied

`NODE_SEED_ADMIN_PASSWORD` / `NODE_SEED_USER_PASSWORD` / `NODE_SEED_EDITOR_PASSWORD` /
`NODE_SEED_MODERATOR_PASSWORD` (and the persona and staff overrides, see
[Demo profile](./demo-profile.md#the-persona-accounts)) are resolved here and SERVED: the demo
profile's `GET /__test/scenario` answers with every seeded login, and the frontend's
`boilerplate-vue-frontend/tests/support/e2e/scenario.ts` reads them rather than keeping literals
of its own. Override a
password here and the paired suite follows on its next run, with nothing to edit on the other side.

A deployed backend mounts no `/__test/*`; only the `scenarios/` entries do. The live e2e entry
(`npm run e2e:live`) is one of them, so the frontend's `LIVE_RESET_COMMAND` asks it the same two
questions the demo is asked (`POST /__test/restore`, then `GET /__test/scenario`) and writes the
answer to `{describeTo}`. The antibot run keeps the old path: `scenario:apply --describe-to=<file>`
writes exactly what the route serves.

See [Demo profile](./demo-profile.md#how-a-scenario-is-built).

## The shared-file list, and what earns a place on it

`scripts/pairing/spec-identity.ts` holds the files that must be **byte-identical** in both checkouts. The
test for membership is not "are these the same today" — a dozen more files happen to match, from
favicons to `.prettierrc` — but **"does a fork cause a silent bug?"** Everything on the list fails
quietly: both sides keep building, keep passing their own suites, and disagree only in production
or in a live-API run.

Eight files are on it, and the rule is one line: **produced here, copied there.** Each one is an
_output_ on the frontend's side, which is what makes a fork answerable — there is one correct
resolution, and `npm run sync:frontend` applies it without asking. Editing the copy is the failure
this list is worst at describing and best at catching: the next regeneration reverts it, and the
diff looks like the backend broke something.

| Produced here                                          | Lands over there as                                                                                                                                                                                               |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `openapi.yaml`                                         | `openapi.yaml`                                                                                                                                                                                                    |
| `asyncapi.public.yaml`                                 | `asyncapi.yaml` — the shared subset is the whole of the async contract as far as that repo is concerned                                                                                                           |
| `shared/authorization-keys.generated.yaml`             | `<frontend>/contracts/authorization-keys.generated.yaml` — read there only for `actions:`, see [Permission Vocabulary](../reference/permission-vocabulary.md)                                                     |
| `shared/rules/frontend-links.yaml`                     | `<frontend>/contracts/frontend-links.yaml` — the paths mail and sitemap links point at; the frontend's router spec walks every one, so a renamed route fails there instead of as a 404 in an inbox                |
| `shared/rules/cookies.yaml`                            | `<frontend>/contracts/cookies.yaml` — every cookie the backend sets; the frontend's browser-storage inventory is built from it and its own file, and the build fails when a row has no place in the display order |
| `scenarios/support/tls/webhook-sink-{ca,cert,key}.pem` | `<frontend>/scripts/e2e/tls/` — the demo webhook sink's test CA and leaf: this side trusts the CA, the frontend's Cypress sink serves the leaf. See [HTTPS in the demo](../modules/webhooks.md#https-in-the-demo) |

There is no analytics event catalogue on the list: pageviews are automatic and everything with a
request behind it is reported from the handler here that decided it. See
[Product Analytics](../understand/analytics.md#one-namespace-two-repositories).

**A the spec-identity check failure right after switching which backend you're pairing with is usually
not a new defect.** The frontend compares against whichever backend its own `.env` names in
`BACKEND_PATH` — not whichever one last ran `sync:frontend` — so the fix is to point that at this
backend (unset, or `../boilerplate-node-backend`, is the default) and then run `sync:frontend` from
here, in that order. The two backends' bundles are NOT function-identical — the PHP twin trails this
one by dozens of operations at any given time — and this one bundles byte-stably; the PHP twin does
not, which is why the frontend's own check compares YAML parsed rather than as raw bytes. See the
frontend's
`boilerplate-vue-frontend/docs/reference/contracts.md#keeping-the-pair-in-step` for the full
mechanism.

Deliberately **not** on it: `public/favicon/*`, `.prettierrc`, `.dockerignore`, `.husky/*`,
`docker/nginx.docs.conf`, `docs/.vitepress/theme/*`. They are identical by convention, not by
requirement — either repo may legitimately change its own icon or formatting width, and a gate that
fails on that trains people to ignore it.

### Convenience is not necessity

Files both repos maintain by hand and keep identical for convenience are not on the list —
`shared/contracts/spectral.yaml` and a few shared scripts, for example. A fork in one of those is a
question no script could answer, so `sync:frontend` could only report it and walk away.

Nothing breaks _silently_ when two repos lint under rulesets that have drifted apart — one job is
simply stricter, and it says so on the run. A gate that cannot resolve what it reports is a gate
people learn to skip, and every entry on this list costs a manual step per contract change. Nothing
compares those files, and nothing needs to.

### Nothing regenerable belongs on it

A copy that either repo can rebuild from a file already listed carries no fact the list does not
already compare, and every entry costs a manual step per contract change. Two things are out for
exactly that reason:

| Excluded                          | Why                                                                                                                                                                                                                       | Guarded instead by                                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `src/types/asyncapi.generated.ts` | An output of `gen:asyncapi`, whose every input is compared already. The two outputs are **not** identical and are not meant to be — this repo's is generated from the full contract and carries the queue payloads.       | Nothing — it's gitignored, never committed, regenerated by postinstall and the pre-commit hook before anything else runs |
| `contract.<tool>.*`               | Generated from `openapi.yaml`, which is compared above. Identical spec plus deterministic generator means a frontend copy could never disagree without the spec disagreeing first — so the frontend holds no copy at all. | `contract-bundles.test.ts`                                                                                               |

### It treats the symptom

Identity, not equivalence — two specs that mean the same thing but differ in key order are still a
fork in the making, because the next person to regenerate gets a diff nobody asked for. The cure is
one source of truth: a package both repos consume, or a third repo. That is a bigger decision than
a CI job, and until it is made this fails the build on the commit that forks a shared file rather
than on the release that ships the mismatch.

## Reaching the stack from another device on the Wi-Fi

Set `NODE_HOST=0.0.0.0` in `.env`, so the API (and the Faro telemetry receiver, which a phone's
frontend posts to) publish to every interface rather than to loopback, then reach the host by its
LAN address. Nothing else follows it: Mongo, Redis, RabbitMQ and every dashboard (Grafana, Prometheus,
Umami, the Alloy UI, the docs) bind `127.0.0.1` in `compose.override.yaml`, hard-coded, because several
have no login at all and Grafana is an anonymous Admin.

```bash
podman ps                      # confirm the mapping is 0.0.0.0:3000->8080/tcp (the dev `edge`)
ip -4 addr | grep inet          # find the host's LAN address
```

Two things usually block it after that: the host firewall, and `NODE_CORS_ORIGIN` — a phone
browsing `http://192.168.1.x:8080` is a different origin from `http://localhost:8080`, so the API
rejects it until that origin is added.

::: warning Only on a network you trust
The shipped `.env` is a development configuration: permissive CORS, seeded demo credentials, and
datastores with default passwords. Do not do this on a public or shared network.
:::

## Read next

- [Getting Started](./run-locally.md)
- [Start a New Project](./new-project.md)
- [Docker & Podman](./docker-and-podman.md)
