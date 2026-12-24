---
source: docker/proxy/validate-configs.sh
generated_at: 2026-12-24T23:15:31.866528+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/proxy/validate-configs.sh

## Purpose
A Bash script that validates the operator-facing proxy snippets (nginx and Caddy) using the container images the repository pins. This keeps an image version bump and a snippet that the new version rejects from landing separately. Run it with `bash docker/proxy/validate-configs.sh`. It needs a container engine (`docker`, or the podman shim).

## Key elements
- **`image_in file repository`**: a shell function that uses `sed` to find the first `image:` line in a compose file whose repository matches (an optional `docker.io/` prefix is ignored). It prints `repository:tag`.
- **nginx image lookup**: reads the pinned `library/nginx` image from the `FROM ... AS docs` line in `docker/Dockerfile`.
- **nginx media snippet check**: writes a minimal wrapper config (an `events` block plus an `http` block with one `server` listening on 8080) that includes `/snippets/media.nginx.conf`. It mounts that config and `docker/proxy/media.nginx.conf` into the nginx image and runs `nginx -t`.
- **caddy image lookup**: calls `image_in compose.override.yaml 'library/caddy'`.
- **caddy media snippet check**: copies `docker/proxy/media.Caddyfile` into a temp dir. It adds a generated `Caddyfile` with a `:8080` site that does `import media.Caddyfile` and `reverse_proxy 127.0.0.1:3000`. It then runs `caddy validate --adapter caddyfile` on that dir.
- **caddy dev edge check**: runs `caddy validate` on `docker/proxy/edge.dev.Caddyfile` with the same Caddy image.
- **Error exits**: each check exits 1 with a `validate-configs:` message if its image can't be found. On success it prints `validate-configs: all configs accepted`.

## Relationships
The graph lists no neighbors, so the script has no tracked dependency-graph interactions. By its content it reads `docker/Dockerfile` and `compose.override.yaml` for the image pins, and validates the proxy files under `docker/proxy/`. These are file-path references only, not graph edges.

## Notes
- The script `cd`s to the repository root (two levels above its own directory), so it can be run from any working directory.
- The nginx snippet is a fragment of a server block, so it is checked inside a generated wrapper config. `nginx -t` only parses the config. The snippet's upstream is a literal address, so no name resolution happens.
- The media snippet and its wrapper `Caddyfile` must share a directory because `import media.Caddyfile` resolves relative to the importing file.
- The script sets the `EXIT` trap twice. The second trap replaces the first and cleans up both the nginx temp file and the Caddy temp dir.
- The Caddy image is looked up only once and is reused for the media snippet and the dev edge checks.
- The container commands redirect stdout to `/dev/null`, so only the `==` headers and errors on stderr are shown. `set -euo pipefail` makes the first rejected config fail the run.
