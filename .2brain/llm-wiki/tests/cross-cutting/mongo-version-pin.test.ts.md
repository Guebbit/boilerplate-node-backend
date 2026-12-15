---
source: tests/cross-cutting/mongo-version-pin.test.ts
generated_at: 2026-12-14T12:58:17.188167+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/mongo-version-pin.test.ts

## Purpose
A guard test that keeps the MongoDB version run in the compose stacks and Kubernetes base identical to the version the tests run. The tests' version is pinned in `package.json` at `config.mongodbMemoryServer.version`. Dependabot can't see that pin, so a compose-only bump could pass CI while production runs an untested `mongod`. This test fails until the pin moves in the same PR.

## Key elements
- `pin`: the version read from `package.json` (`config.mongodbMemoryServer.version`).
- `COMPOSE_FILES`: `compose.yaml` and `compose.production.yaml`.
- `K8S_FILE`: `k8s/base/mongo.yaml`.
- `mongoTags(file)`: parses a compose file with `maxAliasCount: 1000`, because production's shared blocks are aliased more than the default limit of 100 allows. It selects services whose image matches `mongo:` and returns each tag, the part between `:` and `@sha256`.
- `isRecord` and `containerImages`: safely walk `spec.template.spec.containers[].image` in an unchecked parsed Kubernetes document. They return no images for documents without that path, such as a Service.
- `k8sMongoTags(file)`: reads every document of a multi-document manifest with `parseAllDocuments`. It extracts the container images, keeps the mongo ones and returns their tags.
- Tests, in the `compose MongoDB version` suite:
  - At least one compose mongo image is found.
  - Exactly two mongo containers are found in the Kubernetes base (the StatefulSet and the init Job).
  - Every Kubernetes mongo tag equals `pin`.
  - Every mongo tag in each compose file equals `pin` (`it.each` over `COMPOSE_FILES`).

## Relationships
- Imports `REPO_ROOT` from `@tests/paths` (`tests/support/paths.ts`) to resolve the paths of `package.json`, the compose files and the Kubernetes manifest.
- Otherwise it reads those files directly from disk with `node:fs`. It does not import application code.

## Notes
- A tag that can't be extracted yields `''`, which then fails the equality check against the pin.
- The `toHaveLength(2)` test makes sure the Kubernetes parse reached both containers, so the version loop can't pass vacuously.
- The `it.each` test over the compose files has no non-empty check of its own. The `tags.length > 0` test only covers the combined list.
- Images are matched with `/(?:^|\/)mongo:/`, so registry-prefixed `mongo` images count and other image names don't.
