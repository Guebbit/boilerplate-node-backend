---
source: docker/drill-lib.sh
source_sha256: 984dd1e67a963627e6ee49d211198451d0d3d5f87ca225e2b39e50b60f607a45
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T06:51:16.868999+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/drill-lib.sh

## Purpose
A sourced-only shell library shared by the production-compose "drill" scripts. It builds a throwaway client directory with generated secrets and an `.env`, labels every container it starts with `crew: boilerplate`, and offers helpers to find, clean up, and verify a compose project's containers. Callers must `cd` to the repo root and set `ENGINE` (the container engine command) before sourcing it.

## Key elements
- **`DRILL_EMPTY_SECRETS`**: newline-separated secret names that stay as empty files (an empty file means "unset" for an integration). These are restic, antibot, posthog, alert and backup-heartbeat secrets.
- **`drill_make_client client port smtp_host smtp_port [profiles] [smtp_require_tls]`**:
  - Creates `clients/<client>/secrets/` (mode 0700).
  - Finds secret names by grepping `secrets/<name>` lines in `compose.production.yaml`. Each name gets an empty file if it is in `DRILL_EMPTY_SECRETS`, otherwise `openssl rand -hex 32`. Files are chmod 0644.
  - Writes `clients/<client>/.env` with `COMPOSE_PROFILES` (default `bundled`), `MEDIA_SECRET_KEY` (copied from the `media_secret_key` secret), `NODE_PORT`, example-domain URLs, SMTP settings and `NODE_SMTP_REQUIRE_TLS` (default `true`).
- **`drill_overlay client file [extra_yaml]`**: writes a compose overlay file that adds `labels: { crew: boilerplate }` to every service from `compose config --services` (using `compose.yaml` and `compose.production.yaml`). Optional extra YAML is appended.
- **`drill_container_of project service`**: prints the first container id for a service in a compose project, or nothing if there is none.
- **`drill_remove_project project`**: force-removes the project's containers (with anonymous volumes), named volumes and networks, found by compose project label, then deletes `clients/<project>`. Engine errors are ignored.
- **`drill_assert_labelled project`**: returns 1 unless the project has at least one container and all of them carry `crew=boilerplate`.

## Relationships
No graph neighbors; this file has no dependency-graph connections. It is a standalone library meant to be sourced by other scripts.

## Notes
- Because secret names are discovered from `compose.production.yaml`, a new secret there gets a random value automatically. Add it to `DRILL_EMPTY_SECRETS` only if it should stay empty.
- The discovery regex `secrets/[a-z_]+$` only matches lowercase-and-underscore names at the end of a line.
- `drill_make_client` relies on the `media_secret_key` secret existing, because the `.env` reads it. The comment says Garage reads its key from the environment only.
- `drill_overlay` runs `compose config` with `APP_IMAGE=unused` and `COMPOSE_PROJECT_NAME` set to the client name.
- `drill_remove_project` and `drill_assert_labelled` select resources with the `com.docker.compose.project` label.
- `NODE_SMTP_REQUIRE_TLS=false` is meant only for plain-SMTP sinks such as mailpit.
