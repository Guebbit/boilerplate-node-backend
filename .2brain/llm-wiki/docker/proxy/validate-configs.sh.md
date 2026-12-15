---
source: docker/proxy/validate-configs.sh
source_sha256: be30c3ef06e626234b63b3fb028a934c985dd2d5182beb03183eb7b3d995593a
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:43:43.114628+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/proxy/validate-configs.sh

## Purpose
A Bash script that validates the operator-facing proxy snippets (nginx and Caddy) using the container images the repository itself pins. This means an image version bump and a snippet that the new version rejects can't be merged separately. Run it with `bash docker/proxy/validate-configs.sh`. It needs a container engine (`docker`, or the podman shim).

## Key elements
- **`image_in file repository`**: a helper that uses `sed` to extract the first `image:` value for a repository from a compose file. It ignores an optional `docker.io/` prefix, so `docker.io/library/caddy` and `library/caddy` both match.
- **nginx image lookup**: reads the `FROM docker.io/library/nginx:... AS docs` line of `docker/Dockerfile`, so the `docs` stage is the single nginx pin.
- **nginx check**:
  - Writes a temporary `nginx.conf` containing a minimal `events`, HTTP and `server` block (listening on 8080) that includes `/snippets/media.nginx.conf`.
  - Mounts `docker/proxy/media.nginx.conf` and that temp config into the pinned image and runs `nginx -t`.
- **Caddy image lookup**: calls `image_in compose.override.yaml 'library/caddy'`.
- **Caddy media snippet check**:
  - Copies `docker/proxy/media.Caddyfile` into a temp directory next to a generated `Caddyfile`. The generated file listens on `:8080`, does `import media.Caddyfile`, and reverse-proxies to `127.0.0.1:3000`.
  - Runs `caddy validate --adapter caddyfile` on that directory.
- **Caddy dev edge check**: validates `docker/proxy/edge.dev.Caddyfile` directly, with the same Caddy image.
- Prints `validate-configs: all configs accepted` on success.

## Relationships
This file has no graph neighbors and no code-level dependencies on other scripts. It only reads files by path at run time and passes them to containers; it does not import or call them.

## Notes
- It runs under `set -euo pipefail` and does `cd` to the repo root (two levels above the script), so it works from any current directory.
- It exits with an error if no nginx image is found in `docker/Dockerfile` or no Caddy image is found in `compose.override.yaml`.
- The media snippets are fragments of a larger config, so they are tested inside minimal wrapper configs. The wrappers are only for validation and are not shipped.
- The nginx upstream is a literal address, so `nginx -t` needs no name resolution.
- The temporary files and directory are removed by an `EXIT` trap. The second `trap` call replaces the first, so it cleans up both.
- Tool output is sent to `/dev/null`, so only the `==` progress lines and any errors are shown.
