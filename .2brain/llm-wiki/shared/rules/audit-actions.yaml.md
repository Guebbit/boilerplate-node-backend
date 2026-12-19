---
source: shared/rules/audit-actions.yaml
source_sha256: 541c814174d6cd77cfc5200c7faaa056a1bd40f7a97a673425c1013a56d84a3e
context_sha256: c1637d2876ec1b1ae5c067b5f53c8fb3d90f4d6ca512d2fc00a1c854ffaff9d5
generated_at: 2026-12-19T04:36:36.253765+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/audit-actions.yaml

## Purpose
Declares the audit actions that belong to no module. The guards emit them for requests refused before any domain saw them, so no module could own them. The file is a YAML list of wire strings with descriptions.

## Key elements
Each entry under `actions:` has a `value` (the wire string) and a `description`. The constant's key is derived from the value: uppercase, with `.` changed to `_`.

- `security.unauthorized`: no usable credential on a guarded route, or a stale credential presented on any route. It is logged and never stored as a row.
- `security.forbidden`: the caller was identified but lacked the permission the route needs.
- `security.rate_limit_hit`: a rate-limit budget was spent.
- `security.reauth_required`: a step-up was demanded. The caller held the key but hadn't proved themselves recently enough. It is recorded because the challenge is otherwise unreconstructable afterwards.
- `security.token.invalid_signature`: a bearer JWT whose signature or signing key does not verify. This means a forged or guessed value.
- `security.token.malformed`: a bearer or cookie value that is not a well-formed token of the expected kind. Expired or revoked sessions are not this. They are `auth.*` or a bare metric.
- `security.api_key.revoked`: an `sk_` key presented with its correct secret after it was revoked.

## Relationships
- The file is not read at boot. According to its header comment, `npm run regenerate` writes a generated TypeScript file from it, because the strings type a union (`CoreAuditAction`) and a loaded list would widen to `string`.
- The neighbors `shared/rules/metrics.yaml` and `src/modules/notes/rules.yaml` are not referenced in this file's content. The file's text only mentions that some refusals are `auth.*` actions or a bare metric.

## Notes
- After editing, rerun `npm run regenerate` so the generated TypeScript union stays in sync.
- Module-owned actions do not belong here. This file holds only actions emitted by the guards.
