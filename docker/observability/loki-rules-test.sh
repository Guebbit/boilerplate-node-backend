#!/usr/bin/env bash
# Proves the Loki rules load and parse. promtool does not read LogQL, and `loki -verify-config` does
# not read rule files, so the check is Loki itself: one throwaway container from the image `compose.yaml`
# pins, the production config, the rules mounted where compose mounts them. The ruler lists a group it
# parsed, and reports `health: ok` after its first evaluation (`err` and the message when the query fails).
# It does not make a rule fire: the threshold is read in the file, not asserted here.
#
#   bash docker/observability/loki-rules-test.sh
#
# Needs a container engine (`docker`, or the podman shim) and curl.
# https://grafana.com/docs/loki/latest/api/#list-rule-groups
set -euo pipefail

cd "$(dirname "$0")/../.."

image=$(sed -n -E 's#^ +image: (docker\.io/)?(grafana/loki:[^ ]+).*#\2#p' compose.yaml | head -1)
[ -n "$image" ] || { echo "loki-rules-test: no grafana/loki image in compose.yaml" >&2; exit 1; }

name="boilerplate-loki-rules-$$"
# Removed on every exit, a failed check included; no `--rm`, so a container that dies at start can still be read.
trap 'docker rm -f "$name" > /dev/null 2>&1 || true' EXIT

echo "== loki rules ($image)"
# `-p 127.0.0.1::3100` publishes on a free loopback port, read back below. The 2 s interval makes the
# ruler evaluate at once instead of after its default minute. `--tmpfs` is the data folder compose
# gives a volume: Loki writes there as its own user, and a bind alone would leave it root's.
docker run -d --name "$name" --label crew=boilerplate -p 127.0.0.1::3100 --tmpfs /var/loki:mode=0777 \
    -v "$PWD/docker/observability/loki.config.yaml:/etc/loki/loki-config.yaml:ro" \
    -v "$PWD/docker/observability/loki.app.rules.yaml:/var/loki/rules/fake/app.yaml:ro" \
    "$image" -config.file=/etc/loki/loki-config.yaml -ruler.evaluation-interval=2s > /dev/null
base="http://$(docker port "$name" 3100/tcp | head -1)"

# Loki answers /ready once its ring has settled, about fifteen seconds in.
for _ in $(seq 1 60); do
    curl -sf "$base/ready" > /dev/null 2>&1 && break
    sleep 1
done
curl -sf "$base/ready" > /dev/null || { echo "loki-rules-test: Loki never became ready" >&2; docker logs "$name" 2>&1 | tail -n 20 >&2; exit 1; }

# The group is listed once the ruler has read the file; `health` is `unknown` until it has evaluated.
rules=""
for _ in $(seq 1 30); do
    rules=$(curl -sf "$base/prometheus/api/v1/rules" 2> /dev/null || true)
    case "$rules" in *'"name":"BackendErrorLogs"'*'"health":"ok"'*) break ;; esac
    sleep 1
done
case "$rules" in
    *'"name":"BackendErrorLogs"'*'"health":"ok"'*) ;;
    *)
        echo "loki-rules-test: the ruler did not report BackendErrorLogs healthy:" >&2
        echo "$rules" >&2
        docker logs "$name" 2>&1 | grep -i "rule\|error" | tail -n 10 >&2
        exit 1
        ;;
esac

echo "loki-rules-test: the rules load, parse and evaluate"
