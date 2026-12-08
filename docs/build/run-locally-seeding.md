---
type: concept
audience: [developer]
---

# Run locally: the seeded database

Owned by the `users` module's demo accounts: this page goes with them. The shared [Getting Started](./run-locally.md) says how to boot the stack; this page is what a core build adds, a database that is seeded on first boot.

## What the local database holds

`db:bootstrap` builds the indexes **plus** the demo data (the `furnished` scenario, see [the demo profile](./demo-profile.md)), so a fresh clone has demo users and notes rather than empty lists. The accounts it creates have published passwords ([who they are](../modules/users.md#demo-accounts)). Production runs `deploy:setup` instead: indexes plus an empty site row, no seeded accounts at all, and `scenario:apply` is refused on real rows.

## "I destroyed the volumes, and the data was back"

`npm run host -- dev` did not put it there. `compose up` starts two things that matter here — the
`database` container and the `app` container — and `app`'s startup command is
`docker/ensure-deps.sh && npm run db:bootstrap && npm run dev:docker`. The container seeded the fresh volume before it began
serving.

Your host process then connects to that same mongod and finds the furnished demo. Two app processes,
one database.

```bash
podman compose logs app | head -40    # the bootstrap output, before the server starts listening
```

To make the host process the only API running, start the data services alone and seed them
yourself:

```bash
podman compose up database cache queue
npm run host -- db:bootstrap
```

## The seeding is not repeated, and not automatic in production

`db:sync` is idempotent. The seeder is not — it builds its history by driving the real endpoints —
so it **skips a database that already holds anything** and exits 0. That is what keeps the second
`compose up` from giving the demo a second history. `npm run scenario:apply:reset` empties and
rebuilds on purpose.

A deployment never runs any of it: `docker/deploy.sh <client>` starts the stack and its one-shot
`setup` runs `db:sync` and then `access:bootstrap` (the same scripts as `npm run deploy:setup`, started with `node --import tsx` because the image has no npm), which upserts the shop row and
nothing else, and `scenario:apply` refuses outright unless `NODE_ENV` is `development` or `test`.
See [Deploy and rollback](../operate/deploy-and-rollback.md).

| Local                                           | Production                                      |
| ----------------------------------------------- | ----------------------------------------------- |
| `db:bootstrap` — indexes **plus** the demo data | `deploy:setup` — indexes plus an empty site row |
| Demo accounts with published passwords          | No seeded accounts at all                       |
| Wiped and rebuilt freely                        | Real rows; `scenario:apply` is refused          |

What the dataset actually contains, and how the rows inside it are produced rather than written,
is [The demo profile](./demo-profile.md#how-a-scenario-is-built).
