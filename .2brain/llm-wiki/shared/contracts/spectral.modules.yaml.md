---
source: shared/contracts/spectral.modules.yaml
source_sha256: 2de149240cb69542e9eb31ce204a2a7d3cb1170518f097bcc35dd8b686606545
context_sha256: 9c3069ab27519729d44db788efa7fb8620ae4c1a93f4c2aa0668c6c9866c81c5
generated_at: 2026-12-14T07:31:35.646933+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.modules.yaml

## Purpose
Spectral ruleset for linting a single module's OpenAPI contract in isolation (`npm run lint:openapi:modules`). Each `src/modules/<name>/openapi.yaml` is a complete OpenAPI document but not a complete API, so this file extends the main ruleset and turns off only the rules that expect a document to describe the whole deployment.

## Key elements
- `extends: ./spectral.yaml`: inherits every rule of the bundle ruleset, including the repo's own operationId and success-body rules, unchanged.
- `operation-tag-defined: off`: a module's tags are not required to appear in a global tag list. The root completes that list from each module's `tags:` (with its `x-family`).
- `oas3-api-servers: off`: servers belong to the deployment, not a domain.
- `info-contact: off` and `info-description: off`: a module's `info` block exists only to make the file a valid document.

## Relationships
- `shared/contracts/spectral.yaml`: the base ruleset being extended. The same rules stay ON when it is run against the bundle with `npm run lint:openapi`.
- `shared/contracts/openapi.root.yaml`: declares the tag list, security schemes, servers and `info` prose once. This is why the module-level checks for those can be disabled here.
- `src/modules/admin-key/openapi.yaml`, `src/modules/notes/openapi.yaml`, `src/modules/site/openapi.yaml`: the per-module documents this ruleset lints.

## Notes
- Disabling is deliberately narrow. A missing tag is a real defect in the bundle, but not in a module fragment.
- `oas3-operation-security-defined` is not handled here. It is off in `spectral.yaml` for both the bundle and the modules. Undeclared security scheme names are instead checked by `tests/cross-cutting/identity-guards-follow-the-spec.test.ts`.
