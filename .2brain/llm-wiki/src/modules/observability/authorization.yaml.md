---
source: src/modules/observability/authorization.yaml
source_sha256: aac0c2e62a346ba660e6b81ff71f69ea48a1583f539e5ba82cda5114d46c305f
context_sha256: 274f4db0641efdc43b3a8733f498e82061b13e824ec243e4e4e49c6adbb6e422
generated_at: 2026-12-29T06:31:33.006497+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `observability` module. It defines a single permission, reading an `ObservabilitySnapshot`, at platform scope. Health, metrics and the operational audit concern the whole installation rather than one tenant's content. The file's comments call this the only platform-scope module in the boilerplate, which makes the platform-scope invariant testable in the boilerplate itself.

## Key elements
- **Rule `read:ObservabilitySnapshot`**: `action: read`, `subject: ObservabilitySnapshot`, `module: observability`, `scope: platform`. Described as "Read health, metrics overview and the operational audit."
- **Set `ObservabilityDisplay`**: a named bundle for the `observability` module that contains only `read:ObservabilitySnapshot`. Described as "Read health, metrics and the operational audit."

## Relationships
- `src/modules/observability/authorization-roles.yaml` is the sibling file in the same module. This file only defines rules and sets. Based on the file layout, the roles file presumably grants these sets to roles, but its content isn't shown here.

## Notes
- Rules are referenced inside sets with the `action:Subject` string form (`read:ObservabilitySnapshot`).
- Because the scope is `platform`, the rule is not tied to a single tenant.
