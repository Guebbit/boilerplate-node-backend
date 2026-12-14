---
source: docker/e2e-media-rig.sh
source_sha256: 78a5fa0203c510a9cd472b400513d4e8e409c01d4d263f39facdf85d5ebacc0e
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T06:51:38.060577+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/e2e-media-rig.sh

## Purpose
A one-shot live end-to-end rig for the S3 image path. It starts Garage as the bucket, the dev edge (Caddy) on `:3000`, and the backend on `:3001` with `NODE_MEDIA_DRIVER=s3`. It then runs the paired frontend's Cypress image specs against that stack. The compose stack proves the S3 path by itself, and this script proves it against the frontend's journeys.

## Key elements
- **Config block**: reads `CONTAINER_ENGINE` (default `podman`) and finds the frontend from `FRONTEND_PATH`, then `.env`, then `../boilerplate-vue-frontend`. It reads `E2E_APP_PORT` the same way (default 8085) and exports it. `E2E_MEDIA_RIG_LOGS` sets the log directory (default: a temp dir). `E2E_SPEC` overrides the specs. The default is the frontend's upload spec and its "my details and my picture" journey spec.
- `image_in file name`: picks the pinned image for a `docker.io/<name>` entry out of a compose file, so the rig uses the same images as compose.
- `teardown` (EXIT trap): kills the backend and worker process groups. It then removes the containers by exact name with `rm -f -v`. It never prunes.
- `die`: prints `E2E MEDIA RIG FAILED: ...` and exits 1.
- `wait_for secs cmd...`: polls once a second until the command succeeds or the time runs out.
- **Port preflight**: refuses to start if any of the rig's ports is already listening (27017, 6379, 5672, 15672, 1025, 8025, 3000, 3001, 3900, 3902, 3010, 3011, and the app port).
- **Backing services**: Mongo (initiated as replica set `rs0`), Redis, RabbitMQ and Mailpit. All are bound to 127.0.0.1 and named `boilerplate-e2e-media-*`.
- **Garage**: runs `--single-node --default-bucket`, creating bucket `media` with throwaway dev keys, using a mounted `garage.toml`.
- **Exported env**: `NODE_*` variables for the S3 driver, CORS and frontend URL, RabbitMQ, rate limiting and SMTP, so every process uses the same bucket.
- **Fixture sync**: `npm run host -- db:sync-media` uploads `public/images/system/*` into the bucket.
- **Edge**: Caddy on the host network with a mounted dev Caddyfile, listening on `127.0.0.1:3000`.
- **Backend and workers**: starts `e2e:live`, `e2e:worker` and `e2e:worker:heavy` via `setsid npm run host`. It waits up to 300s for `/livez` through the edge.
- **Proof step**: fetches `pending.png` from `/images/system/` through the edge and checks three things. The status must be 200, and the bytes must be identical to `public/images/system/pending.png`. The response must also lack an `x-request-id` header, which shows it came from the bucket and not the app. It also checks that the host's LAN address refuses connections on port 3000.
- **Frontend run**: `cd`s to the frontend, sets `LIVE_RESET_COMMAND` (restore and scenario endpoints via the edge), `MAILPIT_URL` and `E2E_SPEC`, then runs `npm run test:e2e:live`.

## Relationships
No graph neighbors. It is a standalone script. It runs the paired frontend's `test:e2e:live` script and the backend's npm scripts `host`, `db:sync-media`, `e2e:live`, `e2e:worker` and `e2e:worker:heavy`. It also reads compose files for image pins, `.env` for `FRONTEND_PATH` and `E2E_APP_PORT`, and `public/images/system/` for the fixture comparison.

## Notes
- Run it alone. It needs the live stack's ports free and exits when any is busy.
- Containers are named `boilerplate-e2e-*` and labelled `crew=boilerplate`. Teardown removes only those exact names, so another Garage running for a storage suite is left alone. Logs are kept in `$LOGS`.
- The Garage keys and RPC secret are fixed dev values, matching the compose `media` service.
- The edge binds to loopback only. The script checks this by connecting to the LAN IP, and it skips that check if no LAN address is found.
- The container engine defaults to podman. Set `CONTAINER_ENGINE` to use another engine.
- The script uses `ss`, `ip`, `curl`, `sha256sum` and `setsid`.
