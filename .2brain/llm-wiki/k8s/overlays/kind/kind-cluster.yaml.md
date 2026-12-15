---
source: k8s/overlays/kind/kind-cluster.yaml
source_sha256: 159ebf85168207db0f8bb0029d43f2cbff8172dc4cdc24a284bf118ed2b70722
context_sha256: e40ba58cfc3618204c452c789e10c81b6e7b10d3086322bc43ed2c07dcc5954d
generated_at: 2026-12-14T09:47:54.632989+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/overlays/kind/kind-cluster.yaml

## Purpose
Configuration for the single-node kind cluster used for local development. It is not a Kustomize resource: it is read directly by `kind create cluster --config`, even though it sits in the `kind` overlay directory. Its header comment says `k8s/rig.sh` creates the cluster from it.

## Key elements
- `kind: Cluster` / `apiVersion: kind.x-k8s.io/v1alpha4`: kind's cluster config schema.
- `name: boilerplate-rig`: the cluster name.
- One `control-plane` node, with no workers.
- `image: kindest/node:v1.35.8@sha256:...`: node image pinned by tag and digest.
- `extraPortMappings`: maps container port `30080` to host port `3072` over TCP, bound to `127.0.0.1` only.

## Relationships
- `k8s/overlays/kind/envoyproxy.yaml`: the `30080` container port is Envoy's NodePort, defined there. This mapping is how Envoy is reached from the host's loopback.

## Notes
- The image is pinned because kind's default node image changes with each kind release, and `kubectl` tolerates only one minor version of skew. The file links to the kind release notes, which list the images.
- The `hostPort` `3072` is only the default. The header comment says `rig.sh` swaps the host port when `K8S_RIG_PORT` is set.
- `listenAddress: 127.0.0.1` keeps the port off external interfaces.
- If the NodePort in `envoyproxy.yaml` changes, `containerPort` here must change with it.
