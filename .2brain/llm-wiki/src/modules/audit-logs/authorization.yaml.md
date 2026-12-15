---
source: src/modules/audit-logs/authorization.yaml
source_sha256: da9bb97871bf508160ce8545153cbe5750687381c287f4ff45576711ca2606c9
context_sha256: 3469a4a39303fe476d9ea3ca9b654923f7982672d436e07284d82d32dc32e857
generated_at: 2026-12-14T11:49:13.774840+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/authorization.yaml

## Purpose
Declares the authorization rules and permission sets for the `audit-logs` module. It defines who can access audit data. The only permission is read access, and nothing in the module can edit an audit row.

## Key elements
- **`rules`**: a list of permission rules. It currently has one entry:
  - `read:AuditLog` has `action: read`, `subject: AuditLog`, `module: audit-logs` and `scope: tenant`. It lets a user read the audit trail within their tenant.
  - There is deliberately no write key. The rule's description says nothing edits an audit row.
- **`sets`**: named bundles of rules. It currently has one set:
  - `AuditDisplay` (module `audit-logs`) groups the single rule `read:AuditLog`. Its description is "Read the audit trail."

## Relationships
- `authorization-roles.yaml` is the neighboring role file in the same module. Roles can reference permissions or sets such as `AuditDisplay` that are defined here. This file doesn't show how that linkage works.
- `module.ts` and `openapi.yaml` are the other files in the module. This file doesn't reference them. They are the likely places where the module's endpoints and API contract would be tied to these permissions.

## Notes
- Rules are keyed as `action:Subject`, for example `read:AuditLog`. Sets refer to rules by that key.
- The audit log is read-only by design. Adding a write or delete rule here would go against the intent stated in the rule's description.
