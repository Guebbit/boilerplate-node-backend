---
source: shared/rules/audit-actions.yaml
generated_at: 2026-12-14T07:32:01.183427+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/audit-actions.yaml

## Purpose
Declares the audit actions that belong to no module. The guards emit them for requests refused before any domain saw them, so no module could own them. The file is a source list, not a runtime config.

## Key elements
Each entry under `actions:` has a `value` (the wire string) and a `description`. The constant's key is derived from `value`: uppercase, `.` to `_`.

- `security.unauthorized`: no usable credential on a guarded route, or a stale credential on any route. Logged, never stored as a row.
- `security.forbidden`: the caller was identified but lacked the permission the route needs.
- `security.rate_limit_hit`: a rate-limit budget was spent.
- `security.reauth_required`: a step-up was demanded because the caller held the key but had not proved themselves recently enough. It is recorded so there is evidence that the challenge was applied.
- `security.token.invalid_signature`: a bearer JWT whose signature or signing key does not verify (forged or guessed).
- `security.token.malformed`: a bearer or cookie value that is not a well-formed token of the expected kind. Expired or revoked sessions are not this; they are `auth.*` or a bare metric.
- `security.api_key.revoked`: an `sk_` key presented with its correct secret after revocation.

## Relationships
The listed neighbors (`shared/rules/metrics.yaml`, `src/modules/notes/rules.yaml`) are not referenced in this file's content. The descriptions mention `auth.*` actions and "a bare metric" as the places where expired or revoked sessions are recorded instead.

## Notes
- It is not read at boot. `npm run regenerate` writes a generated TypeScript file from it (the file's header names `audit-actions.generated.ts` under `src/infrastructure/observability/`). The strings type a union (`CoreAuditAction`), and a loaded list would widen to `string`.
- After editing, re-run the regenerate step so the generated TypeScript stays in sync.
