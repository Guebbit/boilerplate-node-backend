---
source: src/modules/observability/authorization-roles.yaml
source_sha256: e49c53bc16e8dbaf41ba4641fd728cb95f5933d309329a3d156c0a421e08f35e
context_sha256: 23bc2f25038b7a17e5312dfa3f4329ba740d12fc2f295554f03011279f41f795
generated_at: 2026-12-14T12:08:13.817525+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/authorization-roles.yaml

## Purpose
Declares which permissions the observability module grants to each role and audience. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The file header points to `docs/understand/authorization-model.md` for background.

## Key elements
- `grants`: top-level map from a role or audience name to the list of permissions it holds from this module.
- `grants.operator`: contains one entry, `ObservabilityDisplay`.

## Relationships
- `src/modules/observability/authorization.yaml` is the module's other authorization file. This file only lists grants and does not define permissions. The header doesn't say where `ObservabilityDisplay` is defined, so I can't confirm it is in `authorization.yaml`.

## Notes
- The merged output is generated, so change grants here and rerun `npm run regenerate`. Don't edit `shared/rules/authorization-roles.generated.yaml` directly.
- Only `operator` receives a grant from this module.
