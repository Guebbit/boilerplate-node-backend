---
source: src/modules/audit-logs/authorization.yaml
source_sha256: da9bb97871bf508160ce8545153cbe5750687381c287f4ff45576711ca2606c9
context_sha256: 4ca85fb256e5d74fc36335e8b4acec491cd10b3f49f6d07f6244ec9716f816cb
generated_at: 2026-12-25T00:19:30.033639+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/authorization.yaml

## Purpose
Declares the authorization rules and permission sets for the `audit-logs` module. It defines one permission, reading the audit trail, and bundles it into a named set. The file exposes no write permission, because audit rows are never edited.

## Key elements
- **`rules`**: a list of permission rules. The only entry is:
  - `read:AuditLog` has `action: read`, `subject: AuditLog`, `module: audit-logs` and `scope: tenant`. Its description says there is no write key.
- **`sets`**: a list of named permission bundles. The only entry is:
  - `AuditDisplay` is in module `audit-logs` and described as "Read the audit trail". It contains the single rule `read:AuditLog`.

## Relationships
- `src/modules/audit-logs/authorization-roles.yaml` is the neighboring file in the same module. Judging by the naming and the `AuditDisplay` set, it is where roles are assigned permissions. The content here doesn't show how the two files are linked.

## Notes
- Rule references in sets use the form `action:Subject` (for example `read:AuditLog`).
- The `tenant` scope means the read permission applies per tenant.
- Audit rows are intentionally read-only. Adding a write or edit rule would go against the stated design in the rule's description.
