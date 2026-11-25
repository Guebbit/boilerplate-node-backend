#!/usr/bin/env bash
# Validates the configs that production runs (Loki, Alloy) and the proxy snippets an operator includes
# (nginx, Caddy) with the image the repository pins, so a version bump of an image and a config the new version refuses cannot land
# separately. Dev-only configs are not checked: a bad one fails at once on `compose up`.
#
#   bash docker/observability/validate-configs.sh
#
# Each tool's own check: `loki -verify-config`, `alloy validate`, `nginx -t`, `caddy validate`. Needs a container engine (`docker`, or the podman shim).
set -euo pipefail

cd "$(dirname "$0")/../.."

# The image a compose file names for a service's image prefix, e.g. `grafana/loki`. The repository
# is matched without its registry host, so `docker.io/grafana/loki` and `grafana/loki` both hit.
image_in() {
    local file="$1" repository="$2"
    sed -n -E "s#^ +image: (docker\.io/)?(${repository}:[^ ]+).*#\2#p" "$file" | head -1
}

# Runs a check on one config with one image; $1 names the check in the output, $2 the image, the
# rest is the `docker run` tail. The config folder is mounted read-only at /obs.
check() {
    local label="$1" image="$2"
    shift 2
    [ -n "$image" ] || { echo "validate-configs: no image found for $label" >&2; exit 1; }
    echo "== $label ($image)"
    docker run --rm -v "$PWD/docker/observability:/obs:ro" "$@" >/dev/null
}

# Both stacks run the monitoring images pinned once, in the base file.
base=compose.yaml

# Loki runs in both stacks with the one config; the one pinned image has to accept it.
loki="$(image_in "$base" 'grafana/loki')"
check "loki" "$loki" "$loki" -config.file=/obs/loki.config.yaml -verify-config

# Production loads a directory: the logs config plus the optional audit forwarder (empty by default).
alloy_prod="$(image_in "$base" 'grafana/alloy')"
check "alloy production" "$alloy_prod" -v "$PWD/docker/observability/alloy.logs.config.alloy:/conf/logs.alloy:ro" \
    "$alloy_prod" validate /conf

# The opt-in Faro receiver (compose profile `faro`). It reads its origin list from the environment,
# so a value is passed: `alloy validate` evaluates `sys.env` like a run does.
check "alloy faro production" "$alloy_prod" -e ALLOY_FARO_ALLOWED_ORIGINS=https://example.com \
    -v "$PWD/docker/observability/alloy.faro.production.alloy:/conf/faro.alloy:ro" \
    "$alloy_prod" validate /conf/faro.alloy

# The proxy snippet for it, in a minimal nginx.conf. nginx is pinned once, by the `docs` stage.
nginx="$(sed -n -E 's#^FROM (docker\.io/library/nginx:[^ ]+) AS docs$#\1#p' docker/Dockerfile)"
check "nginx faro snippet" "$nginx" -v "$PWD/docker/proxy:/proxy:ro" "$nginx" sh -c \
    'printf "events {}\nhttp { include /proxy/faro.nginx.conf; }\n" > /tmp/nginx.conf && nginx -t -c /tmp/nginx.conf'

# The media proxy snippets (docker/proxy/): each is a fragment of a server block, so it is checked inside a
# minimal one. nginx: the `docs` stage pin above. Caddy: the one the dev edge runs.
# `-t`: parse the configuration and exit; the snippet's upstream is a literal address, so nothing resolves.
nginx_conf="$(mktemp)"
trap 'rm -f "$nginx_conf"' EXIT
printf 'events {}\nhttp {\n server {\n  listen 8080;\n  include /snippets/media.nginx.conf;\n }\n}\n' >"$nginx_conf"
[ -n "$nginx" ] || { echo "validate-configs: no nginx image found in docker/Dockerfile" >&2; exit 1; }
echo "== nginx media snippet ($nginx)"
docker run --rm -v "$PWD/docker/proxy/media.nginx.conf:/snippets/media.nginx.conf:ro" \
    -v "$nginx_conf:/etc/nginx/nginx.conf:ro" "$nginx" nginx -t >/dev/null

caddy="$(image_in compose.override.yaml 'library/caddy')"
# `import media.Caddyfile` resolves next to the importing file, so the snippet and its site block share a folder.
caddy_dir="$(mktemp -d)"
trap 'rm -f "$nginx_conf"; rm -rf "$caddy_dir"' EXIT
cp docker/proxy/media.Caddyfile "$caddy_dir/media.Caddyfile"
printf ':8080 {\n\timport media.Caddyfile\n\treverse_proxy 127.0.0.1:3000\n}\n' >"$caddy_dir/Caddyfile"
[ -n "$caddy" ] || { echo "validate-configs: no caddy image found for the media snippet" >&2; exit 1; }
echo "== caddy media snippet ($caddy)"
docker run --rm -v "$caddy_dir:/etc/caddy:ro" "$caddy" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null

# The dev edge's own file, with the same image.
echo "== caddy dev edge ($caddy)"
docker run --rm -v "$PWD/docker/proxy/edge.dev.Caddyfile:/etc/caddy/Caddyfile:ro" "$caddy" \
    caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null

echo "validate-configs: all configs accepted"
