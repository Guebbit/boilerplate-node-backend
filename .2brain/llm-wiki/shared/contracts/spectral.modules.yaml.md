---
source: shared/contracts/spectral.modules.yaml
source_sha256: 2de149240cb69542e9eb31ce204a2a7d3cb1170518f097bcc35dd8b686606545
context_sha256: 763149f42a9c5464b6ccc69b434e3ace4e46ac865bd118eeef8995f63f00aa43
generated_at: 2026-12-14T10:21:10.418940+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.modules.yaml

## Purpose
Spectral ruleset for linting a single module's OpenAPI document (`src/modules/<name>/openapi.yaml`) on its own, run via `npm run lint:openapi:modules`. Module files are valid OpenAPI documents but not complete APIs, so this ruleset extends the main ruleset and disables only the rules that expect a whole-API document.

## Key elements
- `extends: ./spectral.yaml`: inherits every rule from the bundle ruleset, including the repo's own operationId and success-body rules, unchanged.
- `operation-tag-defined: off`: a module need not carry the root's tag list. The root completes it from each module's own `tags:` (with `x-family`).
- `oas3-api-servers: off`: servers belong to the deployment, not a domain.
- `info-contact: off` and `info-description: off`: a module's `info` block exists only to make the file a valid document.

## Relationships
- `shared/contracts/spectral.yaml`: the base ruleset this file extends. It is also the ruleset `npm run lint:openapi` runs against the bundled API document, where the rules disabled here stay on, so a missing tag is a real defect there.

## Notes
- Disable only rules that ask a module to be the whole API. Anything else should be changed in `spectral.yaml` so that it applies to both the module and bundle runs.
- The tag list, security schemes, servers and `info` prose are declared once in the root contract document rather than restated by each module.
- Undeclared security scheme names are not caught by Spectral. `oas3-operation-security-defined` is off in `spectral.yaml` for both runs, and `tests/cross-cutting/identity-guards-follow-the-spec.test.ts` checks them instead.
