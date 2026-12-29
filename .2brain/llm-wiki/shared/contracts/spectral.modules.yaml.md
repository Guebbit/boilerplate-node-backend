---
source: shared/contracts/spectral.modules.yaml
source_sha256: ab49b6d27c01ec3c58f946f5807446c0d32b34afc8cada04ca80a18b66e481d1
context_sha256: bef60e74b63e15dbf2cd3d7526c6a2d92f72eaa6186c4f57b95e70b53bd4f7f2
generated_at: 2026-12-29T05:58:39.222834+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.modules.yaml

## Purpose
A Spectral ruleset for linting a single module's OpenAPI document in isolation (`npm run lint:openapi:modules`). Each `src/modules/<name>/openapi.yaml` is a valid OpenAPI document but not a complete API, so this ruleset extends the main ruleset and turns off only the rules that expect a document to describe the whole deployment.

## Key elements
- `extends: ./spectral.yaml`: inherits every rule from the main ruleset, including the repo's own operationId and success-body rules, unchanged.
- `operation-tag-defined: off`: the tag list is assembled in the root from each module's own `tags:` (with `x-family`), so a module doesn't need to carry the root's list.
- `oas3-api-servers: off`: servers belong to the deployment.
- `info-contact: off` and `info-description: off`: a module's `info` block exists only to make the file a valid document.

## Relationships
- **`shared/contracts/spectral.yaml`**: the base ruleset this file extends. The bundle lint (`npm run lint:openapi`) runs `spectral.yaml` against `openapi.yaml`, where the rules disabled here stay on.
- **`shared/contracts/openapi.root.yaml`**: declares the tags, servers and `info` prose once for the whole API. This is why a module can skip them.
- **`src/modules/access/openapi.yaml`**: an example of the per-module documents this ruleset lints.
- **`scripts/audit/api-http/SKILL.md`** and **`shared/contracts/spectral.asyncapi.names.yaml`**: related through the dependency graph. Nothing in this file shows a direct interaction.

## Notes
- A module declares its own security scheme.
- A scheme name that no installed module declares is dropped at bundle time (`installed-schemes.ts`), so a misspelt name drops silently. Review catches it, because `oas3-operation-security-defined` is off in `spectral.yaml` for both the module and bundle lints.
- Don't add rules here that weaken checks a module should still pass. Only the "whole API" rules belong in this file.
