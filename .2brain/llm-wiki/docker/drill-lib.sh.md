---
source: docker/drill-lib.sh
source_sha256: a234557f10be4331bab93fd037182b2287366f02d642a53a98bcdf77cfade403
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:38:09.210131+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/drill-lib.sh

## Purpose
A sourced-only Bash library shared by the production-compose "drill" scripts. It builds a throwaway client directory with generated secrets, writes a compose overlay that labels every container `crew: boilerplate`, and provides helpers to find, clean up, and verify a compose project's containers. Callers must first `cd` to the repo root and set `ENGINE` (the container CLI, e.g. docker or podman).

## Key elements
- `DRILL_EMPTY_SECRETS` — newline-separated secret names that stay empty in a drill (an empty file means "unset", so the app boots without that integration). These cover restic, OAuth, antibot, PostHog, alert and backup-heartbeat secrets.
- `drill_make_client client port smtp_host smtp_port [profiles] [smtp_require_tls]` — creates `clients/$client/secrets/` (mode 0700) with one file per `secrets/<name>` path found in `compose.production.yaml`. Names in the empty list get empty files, and all others get `openssl rand -hex 32`. Files are chmod 0644. It also writes an `.env` file inside `clients/$client/` with `COMPOSE_PROFILES` (default `bundled`), `MEDIA_SECRET_KEY`, `NODE_PORT`, fixed `NODE_*` URL, legal and support values, and the SMTP settings (`NODE_SMTP_REQUIRE_TLS` defaults to `true`).
- `drill_overlay client file [extra_yaml]` — writes a compose overlay to `file`. It adds `labels: { crew: boilerplate }` to every service reported by `compose config --services` for the active profiles, then appends the optional extra YAML.
- `drill_container_of project service` — prints the first container id (including stopped ones) for that compose project and service, or nothing if there is none.
- `drill_remove_project project` — force-removes the project's containers (and their anonymous volumes), named volumes and networks, found by compose project label. It then deletes `clients/$project`. Engine errors are ignored.
- `drill_assert_labelled project` — returns 1 unless the project has at least one container and every container carries `crew=boilerplate`.

## Relationships
None within the dependency graph: this file has no graph neighbors. Its header comment says it is sourced by two drill scripts, but those are not graph neighbors.

## Notes
- Secret names are discovered by grepping `compose.production.yaml` for lines ending in `secrets/<lowercase_name>`. A new secret there gets a random value automatically. To leave it empty, add it to `DRILL_EMPTY_SECRETS`.
- `media_secret_key` must exist as a secret, because `drill_make_client` copies its value into the `.env` as `MEDIA_SECRET_KEY` (Garage reads it from the environment only).
- `drill_overlay` runs `compose config` with `APP_IMAGE=unused` and `COMPOSE_PROJECT_NAME` set to the client name, using `compose.yaml` and `compose.production.yaml`.
- Paths such as `clients/...` and `compose.production.yaml` are relative to the current directory, so the working directory must be the repo root.
- Set `NODE_SMTP_REQUIRE_TLS=false` only for a plain-SMTP sink such as mailpit.
- The cleanup and assert helpers match containers by the `com.docker.compose.project` label.
