---
type: task
audience: [operator, developer]
---

# The dependency drill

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
    Answer --> Start["start the service"]
    Start --> Back["/readyz 200, read and write work"]
```

| Service    | `/readyz` while it is down | A read (`GET /notes`)      | A write (`POST /notes`) |
| ---------- | -------------------------- | -------------------------- | ----------------------- |
| `database` | 503                        | 503 in about 5 s           | 503 in about 5 s        |
| `cache`    | 200                        | 200 (the cache fails open) | 201                     |
| `queue`    | 200                        | 200                        | 201                     |
| `limits`   | 200                        | 200                        | 201                     |

- **Both calls are signed in as an admin.** The drill generates the credential for its throwaway client and writes it into that client's `.env` ([The first admin](./first-deploy-after-launch.md#the-first-admin)).
- **The 5 s** is the server-selection limit the web process gives Mongo ([MongoDB and Mongoose](../understand/mongodb-mongoose.md)); the drill allows a second more for the round trip.
- **`/readyz` stays 200** for the cache, the broker and the rate-limit Redis on purpose: it reads the Mongo connection only ([Health checks](./health-checks.md#liveness-and-readiness)).
- **No mail is checked.** A note write sends nothing, so there is no held job for the broker case to show; a module that queues mail adds its own probe.

## A finding is a card

The drill reports every surprise as a `FINDING:` line, counts them, and exits 1. A finding is a
question for the owner of that behaviour, never something the drill or its author patches on the
spot: write it up as a card.

## While `limits` is down

The rate-limit Redis holds the budgets' counters and the single-use claims. With it down the app answers
instead of refusing: budgets fall back to a counter in each process's memory, so a limit still holds, per
process rather than per deployment.

The drill proves it after the four dependencies: it restarts the app with `NODE_NOTE_RATE_LIMIT_MAX=3`, stops
`limits`, and sends four note creates. The first three answer 201, the fourth 429 with a `Retry-After`. The
restart is what gives the in-memory counter a clean start, and what lets the earlier phases write freely.

## Where it runs

| Where   | How                                                                                                                                                                                                                                 |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| By hand | `npm run dependency:drill`. Port 3997 (API) on loopback; `DEPENDENCY_DRILL_PORT` changes it                                                                                                                                         |
| In CI   | `.github/workflows/dependency-drill.yml`: Tuesday at 02:27 UTC (core at 02:57) and on demand. It is outside the `ci` job's `needs:`, so a red run gates no merge; a red scheduled run opens or updates one issue (`notify-failure`) |

It builds the production image once, starts the stack through `docker/deploy.sh` (so the stack is
healthy before the first stop), and removes the project, its volumes, the image and the client directory at the end,
whatever happened. Every container carries `crew=boilerplate` ([Deploy and rollback](./deploy-and-rollback.md#the-drill)).

## Read next

- [Deploy and rollback](./deploy-and-rollback.md#the-drill): the deploy drill this one shares its client and labels with
- [Health checks](./health-checks.md): what `/livez` and `/readyz` each answer
