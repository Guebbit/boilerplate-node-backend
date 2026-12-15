---
source: src/modules/observability/authorization.yaml
source_sha256: aac0c2e62a346ba660e6b81ff71f69ea48a1583f539e5ba82cda5114d46c305f
context_sha256: a53ae0d1921fc741d2e2cad6ca2ce01016ab4d05081182d8ee8b3f12793f5a96
generated_at: 2026-12-14T12:08:17.841405+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/authorization.yaml

## Purpose
Declares the authorization vocabulary for the `observability` module: one permission rule and one rule set that bundles it. It covers health, metrics and the operational audit, which concern the installation as a whole rather than one tenant's content.

## Key elements
- **Rule `read:ObservabilitySnapshot`**: action `read` on subject `ObservabilitySnapshot`, module `observability`, `scope: platform`. Its description is "Read health, metrics overview and the operational audit."
- **Set `ObservabilityDisplay`**: module `observability`. It contains the single rule `read:ObservabilitySnapshot`. Its description is "Read health, metrics and the operational audit."

## Relationships
- `authorization-roles.yaml` and `openapi.yaml` are sibling files in the same module. This file's content doesn't reference either one.
- The `read:ObservabilitySnapshot` and `ObservabilityDisplay` names are the identifiers other module files would use to refer to this permission. This file does not say which files do so.

## Notes
- A comment in the file says this is the only platform-scope module in the boilerplate. That makes the platform-scope invariant testable in the boilerplate itself, not only in a downstream project.
- Rules use the `action:subject` format when a set lists them (`read:ObservabilitySnapshot`).
