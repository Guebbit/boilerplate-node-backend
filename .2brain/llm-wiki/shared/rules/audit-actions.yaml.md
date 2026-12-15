---
source: shared/rules/audit-actions.yaml
generated_at: 2026-12-14T10:21:38.069528+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/audit-actions.yaml

## Purpose
Declares the audit actions that belong to no single module. The guards emit them for requests refused before any domain saw them, so no module could own them. It is the source of truth for the `CoreAuditAction` union type.

## Key elements
A single top-level `actions` list. Each entry has a `value` (the wire string) and a `description`.
- `security.unauthorized`: no usable credential on a guarded route, or a stale credential on any route. Logged, never stored as a row.
- `security.forbidden`: the caller was identified but lacked the required permission.
- `security.rate_limit_hit`: a rate-limit budget was spent.
- `security.reauth_required`: a step-up was demanded. The caller held the key but had not proved themselves recently enough. It is recorded because the later retry looks like an ordinary success.
- `security.token.invalid_signature`: a bearer JWT whose signature or signing key does not verify (forged or guessed value).
- `security.token.malformed`: a bearer or cookie value that is not a well-formed token at all.
- `security.api_key.revoked`: an `sk_` key presented with its correct secret after it was revoked.

## Relationships
- `shared/rules/metrics.yaml` is a neighbor in the dependency graph. The file's content shows no direct reference to it. The `security.token.malformed` description says an expired or revoked session is "`auth.*` or a bare metric", which hints that metrics are where such cases are counted.

## Notes
- It is not read at boot. `npm run regenerate` writes a generated TypeScript file under `src/infrastructure/observability/` (named `audit-actions.generated.ts` in the file's header comment) from it. The strings type a union (`CoreAuditAction`), and a loaded list would widen to `string`. Edit the YAML, then regenerate.
- The constant's key is derived from `value`: uppercase, with `.` replaced by `_`.
- Expired or revoked customer sessions are deliberately excluded from the `security.token.*` actions.
