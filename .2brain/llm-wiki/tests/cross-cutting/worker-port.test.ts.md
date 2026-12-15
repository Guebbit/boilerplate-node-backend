---
source: tests/cross-cutting/worker-port.test.ts
source_sha256: fd77089ca40ae7feacfb31ef590ab4ce0a04db581fd83cb92efba0af835ae5ac
context_sha256: 26151cfbc8d27208abd6609426a8b952e6472bac912388ecd8d3430ae1283da9
generated_at: 2026-12-14T13:03:55.883436+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/worker-port.test.ts

## Purpose
A cross-cutting test that checks every place in the repo that spells out the worker's port uses the same value, `NODE_WORKER_PORT`. A drifted port in a compose health check or Kubernetes probe could report a healthy worker as down, or a dead one as up, with no error to show it.

## Key elements
- `text(relative)`: reads a repo file as UTF-8 text, resolved against `REPO_ROOT`.
- `workerPort`: `String(serverConfig().NODE_WORKER_PORT)`, the single source of truth the tests compare against.
- Test "compose health checks": for `compose.production.yaml` and `compose.override.yaml`, expects the file to contain `:${NODE_WORKER_PORT:-<workerPort>}/livez`.
- Test "Kubernetes worker": splits `k8s/base/worker.yaml` into YAML documents on `\n---\n`. It collects every `containerPort: N` or `port: N` value and expects the set of ports to equal `{workerPort}`.
- Test "Kubernetes heavy worker": runs the same check on `k8s/base/worker-heavy.yaml`.

## Relationships
- `src/infrastructure/runtime/config.ts`: provides `serverConfig()`, whose `NODE_WORKER_PORT` is the expected value.
- `tests/support/paths.ts`: provides `REPO_ROOT` (imported as `@tests/paths`), used to locate the compose and k8s files.

## Notes
- The tests use regexes and string matching on raw YAML text. They do not parse YAML.
- The compose check matches the exact `${NODE_WORKER_PORT:-default}` fallback syntax followed by `/livez`.
- The Kubernetes checks match every `port:` and `containerPort:` line in the file. Any other numeric port line in those manifests would fail the set equality.
- `describe` and `it` are used without imports, so they come from global test setup.
