---
source: docker/proxy/validate-configs.sh
generated_at: 2026-12-14T06:55:19.577235+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/proxy/validate-configs.sh

## Purpose
A Bash script that validates the repository's proxy config snippets (nginx and Caddy) by running each tool's own check inside the container images the repository pins. This means an image version bump and a snippet that the new version rejects can't land separately. Run it with `bash docker/proxy/validate-configs.sh`. It needs a container engine (`docker` or the podman shim).

## Key elements
- **`image_in file repository`**: a helper that uses `sed` to pull the first `image:` entry for a repository (for example `library/caddy`) out of a compose file. It accepts an optional `docker.io/` prefix.
- **nginx image lookup**: reads the pinned `docker.io/library/nginx:...` image from the `FROM ... AS docs` line in `docker/Dockerfile`.
- **nginx media snippet check**: writes a minimal temporary `nginx.conf` with `events {}`, an `http` block, and a `server` on port 8080 that includes `/snippets/media.nginx.conf`. It mounts `docker/proxy/media.nginx.conf` and that temp config read-only, then runs `nginx -t`.
- **Caddy image lookup**: takes the `library/caddy` image from `compose.override.yaml` via `image_in`.
- **Caddy media snippet check**: copies `docker/proxy/media.Caddyfile` into a temp directory next to a generated `Caddyfile`. The generated file is `:8080 { import media.Caddyfile; reverse_proxy 127.0.0.1:3000 }`. It then runs `caddy validate --adapter caddyfile` on it.
- **Caddy dev edge check**: runs `caddy validate` on `docker/proxy/edge.dev.Caddyfile` with the same Caddy image.
- Prints `validate-configs: all configs accepted` on success.

## Relationships
It is a standalone script with no graph neighbors. It reads other repository files (`docker/Dockerfile`, `compose.override.yaml`, and the files under `docker/proxy/`), but these are plain file reads and mounts, not dependency-graph links.

## Notes
- The script runs `set -euo pipefail` and `cd`s to the repository root, so it works from any directory.
- If no nginx or Caddy image is found, it exits 1 with a `validate-configs:` error on stderr.
- The nginx snippet is a server-block fragment, which is why it is wrapped in a minimal server. Its upstream is a literal address, so `nginx -t` resolves nothing.
- Caddy's `import media.Caddyfile` resolves relative to the importing file, so the snippet and its wrapper `Caddyfile` must share a directory.
- The second `trap` replaces the first, so the later cleanup removes both the nginx temp file and the Caddy temp directory.
- The tool output is sent to `/dev/null`. Only the `==` progress lines and any failure from the container command are visible.
