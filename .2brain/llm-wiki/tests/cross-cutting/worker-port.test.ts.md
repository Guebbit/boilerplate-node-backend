---
source: tests/cross-cutting/worker-port.test.ts
source_sha256: fd77089ca40ae7feacfb31ef590ab4ce0a04db581fd83cb92efba0af835ae5ac
context_sha256: 26151cfbc8d27208abd6609426a8b952e6472bac912388ecd8d3430ae1283da9
generated_at: 2026-12-14T08:34:28.956856+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/worker-port.test.ts

## Purpose
A cross-cutting test that keeps every place that spells out the worker's port in agreement with the single declaration, `NODE_WORKER_PORT`. A drifted port in a compose health check or Kubernetes probe would report a healthy worker as down (or a dead one as up) without any visible error.

## Key elements
- `text(relative)`: reads a repo file as UTF-8, resolved from `REPO_ROOT`.
- `workerPort`: `String(serverConfig().NODE_WORKER_PORT)`, the reference value every check compares against.
- Compose test: `compose.production.yaml` and `compose.override.yaml` must each contain `:${NODE_WORKER_PORT:-<workerPort>}/livez`, so the fallback default matches the config.
- Kubernetes worker test: splits `k8s/base/worker.yaml` into documents on `\n---\n`. It collects every `containerPort: N` or `port: N` value, then asserts the set of ports equals `{workerPort}`.
- Kubernetes heavy worker test: the same check against `k8s/base/worker-heavy.yaml`.

## Relationships
- `src/infrastructure/runtime/config.ts`: supplies `serverConfig()`, whose `NODE_WORKER_PORT` is the source of truth.
- `tests/support/paths.ts`: supplies `REPO_ROOT` (imported as `@tests/paths`), used to locate the compose and k8s files.

## Notes
- The Kubernetes checks use a regex over raw text rather than a YAML parser. Any `port:` or `containerPort:` with digits in those files must equal the worker port, so a different port added to those manifests would fail the test.
- The two Kubernetes tests have identical bodies, differing only in the file path.
