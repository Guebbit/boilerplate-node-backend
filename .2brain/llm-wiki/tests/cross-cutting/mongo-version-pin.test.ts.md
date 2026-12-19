---
source: tests/cross-cutting/mongo-version-pin.test.ts
generated_at: 2026-12-19T06:29:35.134255+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/mongo-version-pin.test.ts

## Purpose
A guard test that keeps the `mongod` version run by the compose stacks and the Kubernetes base identical to the one the tests run. The test pin is `package.json` `config.mongodbMemoryServer.version`. Dependabot cannot see that pin, so a compose-only image bump would otherwise pass CI while production runs an untested version. A mongo patch PR stays red until the pin moves in the same PR.

## Key elements
- `COMPOSE_FILES`: `compose.yaml` and `compose.production.yaml`, the files that hold mongo images.
- `K8S_FILE`: `k8s/base/mongo.yaml`. It is one multi-document file holding a StatefulSet and an init Job.
- `mongoTags(file)`: parses a compose file with `yaml`. It uses `maxAliasCount: 1000` because production's shared blocks are aliased more than the default 100 times. It keeps services whose image matches `mongo:` and returns each tag, which is the text between `:` and `@sha256`.
- `containerImages(document)`: reads `spec.template.spec.containers[].image` from one parsed Kubernetes document. It returns an empty list for documents without that path, such as a Service.
- `k8sMongoTags(file)`: runs `parseAllDocuments` over the manifest and collects the tags of mongo container images.
- `isRecord`: a type guard for non-null, non-array objects.
- `pin`: the version read from `package.json`.
- Test suite `compose MongoDB version`:
  - It checks that at least one compose mongo tag is found.
  - It checks that the Kubernetes manifest yields exactly 2 mongo tags, which proves both documents were parsed.
  - It checks that every Kubernetes tag equals `pin`.
  - It checks, per compose file via `it.each`, that every mongo tag equals `pin`.

## Relationships
- Imports `REPO_ROOT` from `@tests/paths`, which is `tests/support/paths.ts`. All file paths it reads (the compose files, the Kubernetes manifest and `package.json`) are resolved against it.

## Notes
- A tag that fails the `:tag@` regex becomes `''` and fails the equality check. Image references therefore need a digest (`@sha256`) for the tag to be extracted.
- Only images matching `(^|/)mongo:` are checked.
- The compose test only requires at least one mongo tag across both files. A single file with no mongo image would pass its own `it.each` check trivially.
