---
source: k8s/overlays/kind/kind-cluster.yaml
source_sha256: 159ebf85168207db0f8bb0029d43f2cbff8172dc4cdc24a284bf118ed2b70722
context_sha256: 2477d7a139aa3910b9090ee1362f92f856bf5d837fbae22f4d1fc176c4fd005d
generated_at: 2026-12-24T23:18:22.126069+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/overlays/kind/kind-cluster.yaml

## Purpose
Configuration for the one-node local kind cluster that `k8s/rig.sh` creates. It is read by `kind create cluster --config`. It is not a Kustomize resource, despite living under `overlays/`.

## Key elements
- `kind: Cluster` / `apiVersion: kind.x-k8s.io/v1alpha4`: kind's cluster config schema.
- `name: boilerplate-rig`: the cluster name.
- `nodes`: a single `control-plane` node.
- `image`: `kindest/node:v1.35.8`, pinned by sha256 digest. kind's default node image changes with each kind release, and kubectl tolerates only one minor version of skew.
- `extraPortMappings`: maps container port `30080` to host port `3072`. It is bound to `127.0.0.1` only, over TCP.

## Relationships
- `k8s/overlays/kind/envoyproxy.yaml`: the `30080` container port is Envoy's NodePort, defined there. This mapping makes Envoy reachable from the host's loopback.
- `k8s/base/kustomization.yaml`: no direct interaction is visible in this file. The kind overlay is used alongside the base manifests, but this file is consumed by kind, not Kustomize.

## Notes
- `rig.sh` replaces the host port (`3072`) when `K8S_RIG_PORT` is set.
- If the Envoy NodePort changes, `containerPort` here must change with it.
- To upgrade Kubernetes, update the image tag and digest together. The kind release notes list the images.
