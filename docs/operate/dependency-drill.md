---
type: task
audience: [operator, developer]
---

# The dependency drill

::: warning The probes are core's
`docker/dependency-drill.sh` still drives a signup and a `/locales` read, routes the empty tier does not have, so it does not run here until its probes are a `POST /notes` with the admin key and a `GET /notes`. The page describes the drill as core runs it.
:::

What does the app do while its database, cache, broker or rate-limit Redis is down? This drill stops each one, looks,
starts it again and checks the app came back. It runs on the real production compose file with a
throwaway client, so it proves what an operator would see, not what a mock says.

```sh
npm run dependency:drill        # Docker or Podman; set CONTAINER_ENGINE=docker for Docker
```

## What it checks, per dependency

```mermaid
flowchart LR
    Base["baseline<br/>/readyz 200, a read and a write work"] --> Stop["stop the service"]
    Stop --> Ready["/readyz"]
    Ready --> Answer["a read and a write<br/>answer inside 6 s"]
    Answer --> Mail["a signup made now<br/>queues its mail"]
    Mail --> Start["start the service"]
    Start --> Back["/readyz 200, read and write work,<br/>the mail reaches the sink"]
```

| Service    | `/readyz` while it is down | A read                     | A write (signup) | The mail queued meanwhile            |
| ---------- | -------------------------- | -------------------------- | ---------------- | ------------------------------------ |
| `database` | 503                        | 503 in about 5 s           | 503 in about 5 s | none: nothing could be written       |
| `cache`    | 200                        | 404 (the cache fails open) | 201              | sent: the cache is not on its path   |
| `queue`    | 200                        | 404                        | 201              | held, then delivered on recovery     |
| `limits`   | 200                        | 404                        | 201              | sent: the limiter is not on its path |

- **The 5 s** is the server-selection limit the web process gives Mongo ([MongoDB and Mongoose](../understand/mongodb-mongoose.md)); the drill allows a second more for the round trip.
- **The read** asks for the messages of a language that does not exist (`GET /locales/qaa-x-drill<n>/messages`, a new tag each time). The 404 is the healthy answer: the database was asked and said no, and a 404 is never cached. With the database down it is a 503.
- **`/readyz` stays 200** for the cache, the broker and the rate-limit Redis on purpose: it reads the Mongo connection only ([Health checks](./health-checks.md#liveness-and-readiness)).
- **The mail** goes to a [mailpit](https://mailpit.axllent.org/) sink the drill adds to its own project. It never sends real mail.
- **The broker** case shows the held job: the signup answers 201, the mail waits in the `jobs` collection, and a worker sends it once the broker is back ([When the broker is down](../understand/rabbitmq.md#when-the-broker-is-down)).

## A finding is a card

The drill reports every surprise as a `FINDING:` line, counts them, and exits 1. A finding is a
question for the owner of that behaviour, never something the drill or its author patches on the
spot: write it up as a card.

## While `limits` is down

The rate-limit Redis holds the budgets' counters and the single-use claims. With it down the app answers
instead of refusing:

- **Budgets** fall back to a counter in each process's memory, so a limit still holds, per process rather than per deployment. The drill reads `rate_limit_store_fallback_total` before the stop and after the request made meanwhile; it must have risen.
- **ALTCHA's single-use rule** holds per process only: a solved challenge is still claimed in the process that took it, but a second replica no longer sees the claim. The drill leaves the ALTCHA secret empty, so it does not exercise this path.

The drill makes twelve signups from loopback in all, under the per-address signup limit of 15.

## Where it runs

| Where   | How                                                                                                                                                                                                           |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| By hand | `npm run dependency:drill`. Ports 3997 (API) and 3998 (the sink's inbox) on loopback; `DEPENDENCY_DRILL_PORT` and `DEPENDENCY_DRILL_MAIL_PORT` change them                                                    |
| In CI   | `.github/workflows/dependency-drill.yml`: Monday morning and on demand. It is outside the `ci` job's `needs:`, so a red run gates no merge; a red scheduled run opens or updates one issue (`notify-failure`) |

It builds the production image once, starts the stack through `docker/deploy.sh` (so the stack is
healthy before the first stop), and removes the project, its volumes, the image and the client directory at the end,
whatever happened. Every container carries `crew=boilerplate` ([Deploy and rollback](./deploy-and-rollback.md#the-drill)).

## Read next

- [Deploy and rollback](./deploy-and-rollback.md#the-drill): the deploy drill this one shares its client and labels with
- [Health checks](./health-checks.md): what `/livez` and `/readyz` each answer
- [RabbitMQ](../understand/rabbitmq.md): the held-job path
