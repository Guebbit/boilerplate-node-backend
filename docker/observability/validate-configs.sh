#!/usr/bin/env bash
# Validates the configs that production runs (Loki, Alloy) and, where the `faro` profile exists, its Alloy
# config and the proxy snippet an operator includes for it (nginx) with the image the repository pins, so a version bump of an image and a config the new version refuses cannot land
# separately. Dev-only configs are not checked: a bad one fails at once on `compose up`.
#
#   bash docker/observability/validate-configs.sh
#
# Each tool's own check: `loki -verify-config`, `alloy validate`, `nginx -t`. Needs a container engine (`docker`, or the podman shim).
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

# The opt-in Faro receiver and its proxy snippet, on a tier that ships them; elsewhere there is nothing to check.
if [ -f docker/observability/alloy.faro.production.alloy ]; then
    # It reads its origin list from the environment, so a value is passed: `alloy validate` evaluates `sys.env` like a run does.
    check "alloy faro production" "$alloy_prod" -e ALLOY_FARO_ALLOWED_ORIGINS=https://example.com \
        -v "$PWD/docker/observability/alloy.faro.production.alloy:/conf/faro.alloy:ro" \
        "$alloy_prod" validate /conf/faro.alloy

    # The proxy snippet for it, in a minimal nginx.conf. nginx is pinned once, by the `docs` stage.
    nginx="$(sed -n -E 's#^FROM (docker\.io/library/nginx:[^ ]+) AS docs$#\1#p' docker/Dockerfile)"
    check "nginx faro snippet" "$nginx" -v "$PWD/docker/proxy:/proxy:ro" "$nginx" sh -c \
        'printf "events {}\nhttp { include /proxy/faro.nginx.conf; }\n" > /tmp/nginx.conf && nginx -t -c /tmp/nginx.conf'
fi

echo "validate-configs: all configs accepted"
