---
source: docker/proxy/validate-configs.sh
generated_at: 2026-12-19T04:21:14.573051+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/proxy/validate-configs.sh

## Purpose
A Bash script that validates the operator-facing proxy snippets (nginx and Caddy) using the container images the repository itself pins. It exists so an image version bump and a snippet that the new version rejects can't land separately. Run it with `bash docker/proxy/validate-configs.sh`. It needs a container engine (`docker`, or the podman shim).

## Key elements
- **`image_in file repository`**: Uses `sed` to pull the first `image:` line matching `repository:<tag>` out of a compose file. A leading `docker.io/` is optional, so `docker.io/library/caddy` and `library/caddy` both match.
- **nginx image lookup**: Reads the image from the `FROM ... AS docs` line of `docker/Dockerfile`, where nginx is pinned once.
- **nginx check**: Writes a temporary `nginx.conf` with a minimal `events`/`http`/`server` block that includes `/snippets/media.nginx.conf`. It mounts that file and `docker/proxy/media.nginx.conf` read-only, then runs `nginx -t`.
- **Caddy image lookup**: Calls `image_in compose.override.yaml 'library/caddy'`, so it uses the same Caddy image as the dev edge.
- **Caddy media snippet check**: Copies `media.Caddyfile` into a temp dir next to a generated `Caddyfile`. That file has a `:8080` site that does `import media.Caddyfile` and `reverse_proxy 127.0.0.1:3000`. It then runs `caddy validate --adapter caddyfile`.
- **Caddy dev edge check**: Validates `docker/proxy/edge.dev.Caddyfile` with the same Caddy image.

## Relationships
No graph neighbors. The script is standalone and only reads files by path (listed in Key elements); it doesn't import or call any other code.

## Notes
- The script runs `cd "$(dirname "$0")/../.."`, so it works from any directory and all paths are relative to the repo root.
- It uses `set -euo pipefail`. If no nginx or Caddy image is found, it prints a `validate-configs:` error to stderr and exits 1. The nginx check does this before running, and the Caddy check does this before the first Caddy run.
- The snippets are fragments, so they are checked inside generated wrapper configs. The nginx snippet's upstream is a literal address, so `nginx -t` resolves no hostnames.
- `import media.Caddyfile` resolves relative to the importing file. That is why the snippet and the generated `Caddyfile` share a temp directory.
- The `trap ... EXIT` is set twice. The second one also removes the Caddy temp dir and replaces the first, so it repeats the nginx temp file cleanup.
- Container output is sent to `/dev/null`. The script prints a `==` heading for each check, and `validate-configs: all configs accepted` at the end if all checks pass.
