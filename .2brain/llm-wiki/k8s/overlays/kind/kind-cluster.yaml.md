---
source: k8s/overlays/kind/kind-cluster.yaml
source_sha256: 159ebf85168207db0f8bb0029d43f2cbff8172dc4cdc24a284bf118ed2b70722
context_sha256: eb3011b930c8d8c559fa74ba49f1e341b4ed1082d63f302debe4f19fdac7f8a1
generated_at: 2026-12-14T07:00:13.830720+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/overlays/kind/kind-cluster.yaml

## Purpose
Kind cluster configuration for the one-node local cluster, read by `kind create cluster --config`. It is not a Kustomize resource, even though it sits in the overlay directory. Its header says the cluster is created by `k8s/rig.sh`, which swaps the host port when `K8S_RIG_PORT` is set.

## Key elements
- **`name: boilerplate-rig`**: the cluster name.
- **Single `control-plane` node**: the only node in the cluster.
- **`image: kindest/node:v1.35.8@sha256:…`**: the node image, pinned by tag and digest. Kind's default image changes with each kind release, and kubectl tolerates only one minor version of skew.
- **`extraPortMappings`**: maps container port `30080` (Envoy's NodePort) to host port `3072`. It binds to `127.0.0.1` only, over TCP.

## Relationships
- **`envoyproxy.yaml`**: the `30080` container port is Envoy's NodePort, defined there. This mapping exposes Envoy on the host's loopback.
- **`kustomization.yaml`**: no direct interaction is visible. The file's header says it is not a Kustomize resource, so it is consumed by `kind` and not through the kustomization.

## Notes
- The default host port is `3072`. Setting `K8S_RIG_PORT` makes `rig.sh` replace it.
- Changing the NodePort in `envoyproxy.yaml` means updating `containerPort` here too.
- Upgrading Kubernetes means updating both the tag and the digest of the node image. The kind release notes list the images.
