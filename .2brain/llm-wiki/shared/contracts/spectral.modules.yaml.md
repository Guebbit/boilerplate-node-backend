---
source: shared/contracts/spectral.modules.yaml
source_sha256: 2de149240cb69542e9eb31ce204a2a7d3cb1170518f097bcc35dd8b686606545
context_sha256: c7d4e3bb62d71ca70d928d5dfa48f6c7d3cf0fed6d13a53a72e5e1a99e22db29
generated_at: 2026-12-24T23:26:23.307388+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.modules.yaml

## Purpose
Spectral ruleset for linting a single module's OpenAPI document (`src/modules/<name>/openapi.yaml`) on its own, run via `npm run lint:openapi:modules`. Each module file is a valid OpenAPI document but not a complete API, so this ruleset extends the main ruleset and turns off only the rules that expect a document to describe the whole deployment.

## Key elements
- `extends: ./spectral.yaml`: inherits the repo's full ruleset, including its operationId and success-body rules, unchanged.
- `operation-tag-defined: off`: a module may use tags that are not declared in its own file. The root completes the tag list from each module's `tags:` (with its `x-family`).
- `oas3-api-servers: off`: servers belong to the deployment.
- `info-contact: off` and `info-description: off`: a module's `info` block only exists to make the file a valid document.

## Relationships
- `shared/contracts/openapi.root.yaml` declares the tag list, security schemes, servers and `info` prose once. This is why the rules above can be off per module.
- `shared/contracts/spectral.asyncapi.names.yaml` is a neighbor in the dependency graph. This file doesn't reference it.

## Notes
- The rules turned off here stay on when the bundled contract is linted with `npm run lint:openapi`, where a missing tag is a real defect.
- `oas3-operation-security-defined` is off in the base ruleset itself, so it is off for both module and bundle linting. Undeclared security scheme names are instead checked by `tests/cross-cutting/identity-guards-follow-the-spec.test.ts`.
