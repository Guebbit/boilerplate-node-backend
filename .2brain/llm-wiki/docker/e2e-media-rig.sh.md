---
source: docker/e2e-media-rig.sh
generated_at: 2026-12-14T09:38:27.859149+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/e2e-media-rig.sh

## Purpose
A standalone Bash script that runs the frontend's Cypress image specs against the backend on the S3 media path. It starts Garage as the bucket, a Caddy dev edge on `:3000`, the backend on `:3001` with `NODE_MEDIA_DRIVER=s3`, and its workers. It then runs the frontend specs and tears everything down. The compose stack proves this path on its own. This script proves it against the frontend's Cypress journeys.

## Key elements
- **Config block**: resolves `CONTAINER_ENGINE` (default `podman`) and the paired frontend path. The frontend path comes from `FRONTEND_PATH`, else `.env`, else `../boilerplate-vue-frontend`. It also resolves `E2E_APP_PORT` (default 8085), `E2E_MEDIA_RIG_LOGS` (default a temp dir) and `E2E_SPEC`. The default specs are two image specs in the frontend, an upload spec and a "my details and my picture" journey spec.
- **`image_in`**: reads the pinned image for a given name out of a compose file with `sed`.
- **`teardown`** (trapped on `EXIT`): kills the process groups of the backend and workers, then force-removes the containers by exact name. It never prunes.
- **`die`** / **`wait_for`**: fail with a message, and poll a command for up to N seconds.
- **Port preflight**: refuses to start if any of the live stack's ports is busy (27017, 6379, 5672, 15672, 1025, 8025, 3000, 3001, 3900, 3902, 3010, 3011, and the app port).
- **Backing services**: containers for Mongo (single-node replica set `rs0`, initiated with `mongosh`), Redis, RabbitMQ and Mailpit.
- **Garage**: runs `--single-node --default-bucket` with a mounted config file. The bucket is `media` and the key is a throwaway dev pair.
- **Exported `NODE_*` env**: sets up the S3 driver, CORS and frontend URLs, RabbitMQ, rate limits, SMTP to Mailpit and the webhook sink. Backend, workers and the frontend reset all read it.
- **Fixture sync**: `npm run host -- db:sync-media` uploads `public/images/system/*` into the bucket.
- **Edge**: Caddy on the host network, bound to `127.0.0.1:3000`, using a mounted dev Caddyfile.
- **Backend and workers**: starts `e2e:live`, `e2e:worker` and `e2e:worker:heavy` via `setsid npm run host --`. It then waits up to 300s for `/livez` through the edge.
- **Proof step**: fetches `/images/system/pending.png` through the edge (the fixture is `public/images/system/pending.png`) and checks four things.
  - The response is a 200.
  - The bytes match the fixture file in `public/`.
  - The response has no `x-request-id` header, so it came from the bucket and not the app.
  - The edge refuses connections on the host's LAN address.
- **Frontend run**: `cd`s into the frontend, sets `LIVE_RESET_COMMAND` to go through the edge (`/__test/restore`, `/__test/scenario`) and `MAILPIT_URL`, then runs `npm run test:e2e:live`.

## Relationships
No graph neighbors. By reading, it uses these things outside the graph:
- Compose files, for image pins.
- A Garage config and a dev Caddyfile, which are mounted into the containers.
- `.env`, for `FRONTEND_PATH` and `E2E_APP_PORT`.
- The backend npm scripts `host`, `e2e:live`, `e2e:worker`, `e2e:worker:heavy` and `db:sync-media`.
- The paired frontend repo's `test:e2e:live` script.

## Notes
- Run it alone, since it takes the live stack's ports and aborts if any is busy.
- Every container is named `boilerplate-e2e-*` and labelled `crew=boilerplate`. Teardown removes only those exact names, so a storage suite's Garage can keep running.
- Logs go to `$LOGS`, and the path is printed on teardown.
- Everything is bound to loopback. The Garage S3 API is on 3900 and its web endpoint on 3902.
- The proof step's `x-request-id` check relies on the app setting that header on all its responses and Garage not setting it.
- Needs `ss`, `curl`, `sha256sum` and `ip`, and a container engine (podman by default).
