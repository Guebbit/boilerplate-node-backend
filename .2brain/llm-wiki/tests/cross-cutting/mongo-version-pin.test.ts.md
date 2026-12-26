---
source: tests/cross-cutting/mongo-version-pin.test.ts
source_sha256: 963eaacab057ac3d9ad753582e194ca2a45f800c664658ada9a3a4172923f10a
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-25T00:44:44.333114+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/mongo-version-pin.test.ts

## Purpose
A guard test that keeps the MongoDB image version used in deployment manifests identical to the version the tests run against. The tests' pin is `config.mongodbMemoryServer.version` in `package.json`. Dependabot can't see that pin, so a compose or Kubernetes image bump could otherwise pass CI while production runs a version no test touched. A mongo patch PR therefore stays red until the pin changes in the same PR.

## Key elements
- `COMPOSE_FILES` lists `compose.yaml` and `compose.production.yaml`, the two compose files that hold mongo images.
- `K8S_FILE` is `k8s/base/mongo.yaml`, a multi-document manifest that holds the same image in a StatefulSet and an init Job.
- `mongoTags(file)` parses a compose file with `yaml`, using `maxAliasCount: 1000` because production's shared blocks are aliased more than the default 100 times. It selects services whose image matches `mongo:` and returns the tag, which is the text between `:` and `@sha256`.
- `isRecord` and `containerImages` safely walk `spec.template.spec.containers[].image` in an untyped Kubernetes document. They return an empty list for documents without that path, such as a Service.
- `k8sMongoTags(file)` uses `parseAllDocuments` to read every document in the manifest and returns the tag of each mongo container.
- `pin` is the version read from `package.json`.
- Tests:
  - Compose parsing finds at least one mongo image.
  - The Kubernetes base yields exactly 2 mongo containers, which shows the parse reached both documents.
  - Every Kubernetes mongo tag equals `pin`.
  - Every mongo tag in each compose file equals `pin`, run once per file with `it.each`.

## Relationships
- Imports `REPO_ROOT` from `@tests/paths` (`tests/support/paths.ts`) and uses it to resolve the paths of `package.json`, the compose files and the k8s manifest.
- It reads those repo files directly. It doesn't import application code.

## Notes
- A mongo image whose tag can't be extracted becomes an empty string `''`, so it fails the equality check against the pin.
- Only images matching `(?:^|\/)mongo:` are compared. Other images are ignored.
- The `describe` block is named "compose MongoDB version" but also covers the Kubernetes manifest.
- `describe`, `it` and `expect` are used without an import, so they come from a test-runner global.
