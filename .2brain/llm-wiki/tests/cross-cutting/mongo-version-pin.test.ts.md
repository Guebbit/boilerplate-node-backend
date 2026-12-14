---
source: tests/cross-cutting/mongo-version-pin.test.ts
source_sha256: 963eaacab057ac3d9ad753582e194ca2a45f800c664658ada9a3a4172923f10a
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T08:30:39.743683+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/mongo-version-pin.test.ts

## Purpose
A guard test ensuring the MongoDB image version run by the compose stacks and the Kubernetes base is the same version the tests run. The single source of truth is `package.json` `config.mongodbMemoryServer.version`, which every suite, CI and the Dockerfile's baked test binary use. Dependabot cannot see that pin, so a compose-only bump would otherwise pass while production runs an untested `mongod`. A mongo patch PR stays red until the pin moves in the same PR.

## Key elements
- `COMPOSE_FILES`: `compose.yaml` and `compose.production.yaml`, the files holding mongo images (`database`, `mongo-rs-init`, `restore-drill-db`).
- `mongoTags(file)`: parses a compose file with `yaml` (`maxAliasCount: 1000`) and returns the tag (text between `:` and `@sha256`) of every service whose image matches `mongo:`.
- `K8S_FILE`: `k8s/base/mongo.yaml`, a multi-document manifest holding a StatefulSet and an init Job.
- `isRecord(value)`: type guard for non-null, non-array objects.
- `containerImages(document)`: extracts `spec.template.spec.containers[].image` from one parsed K8s document; returns none for documents without that path (e.g. a Service).
- `k8sMongoTags(file)`: uses `parseAllDocuments` over the manifest, collects container images, and returns the tag of each mongo image.
- `pin`: the version read from `package.json` at `config.mongodbMemoryServer.version`.
- Test suite `compose MongoDB version`:
  - at least one compose mongo image is found;
  - exactly two mongo containers are found in the K8s base (proves both documents were parsed);
  - every K8s mongo tag equals `pin`;
  - for each compose file (`it.each`), every mongo tag equals `pin`.

## Relationships
- Imports `REPO_ROOT` from `@tests/paths` (the `tests/support/paths.ts` neighbor) and uses it to resolve every file the test reads relative to the repo root.

## Notes
- Tag extraction uses `/:([^@]+)@/`, so images are expected in `mongo:<version>@sha256:...` form. An image without a digest yields an empty string and fails the equality check.
- The raised `maxAliasCount` is needed because production's shared YAML blocks are aliased by more services than the default limit of 100.
- The "exactly 2" K8s count guards against the parse silently finding nothing and the equality loop passing vacuously.
- The `describe`, `it` and `expect` globals are used without imports.
