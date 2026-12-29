---
source: shared/contracts/spectral.modules.yaml
source_sha256: ab49b6d27c01ec3c58f946f5807446c0d32b34afc8cada04ca80a18b66e481d1
context_sha256: 763149f42a9c5464b6ccc69b434e3ace4e46ac865bd118eeef8995f63f00aa43
generated_at: 2026-12-29T05:11:43.563114+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.modules.yaml

## Purpose
Spectral ruleset for linting a single module's OpenAPI document (`src/modules/<name>/openapi.yaml`) on its own, run via `npm run lint:openapi:modules`. A module file is a complete OpenAPI document but not a complete API, because the tag list, servers and `info` prose are declared once in `shared/contracts/openapi.root.yaml`. This ruleset turns off only the rules that expect a module to be the whole API.

## Key elements
- `extends: ./spectral.yaml`: inherits every rule of the bundle ruleset, including the repo's own operationId and success-body rules.
- `operation-tag-defined: off`: the root completes the tag list from each module's own `tags:` (with its `x-family`), so a module doesn't need to carry the root's list.
- `oas3-api-servers: off`: servers belong to the deployment, not a domain.
- `info-contact: off` and `info-description: off`: a module's `info` block only exists to make the file a valid document.

## Relationships
- `shared/contracts/spectral.yaml` is the base ruleset. This file extends it and overrides the rules above. The same ruleset runs unmodified against the bundled `openapi.yaml` via `npm run lint:openapi`, where a missing tag is a real defect.
- It also references `shared/contracts/openapi.root.yaml` (the source of tags, servers and `info`) and `installed-schemes.ts` (drops undeclared scheme names at bundle time). Both are mentioned only in comments.

## Notes
- Don't add overrides here that weaken rules unrelated to "being the whole API". Everything else is meant to apply to modules unchanged.
- A security scheme name that no installed module declares is dropped silently at the bundle by `installed-schemes.ts`, so a misspelt name isn't caught by lint. Review catches it. `oas3-operation-security-defined` is off in `spectral.yaml`, so it applies to both the module and bundle runs.
