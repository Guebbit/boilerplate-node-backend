---
source: shared/rules/audit-actions.yaml
source_sha256: 541c814174d6cd77cfc5200c7faaa056a1bd40f7a97a673425c1013a56d84a3e
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:26:47.666938+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/audit-actions.yaml

## Purpose
Declares the audit actions that belong to no module. Guards emit these for requests refused before any domain saw them, so no single module could own them. Each entry is a wire string with a description of when it fires.

## Key elements
The file has a single top-level `actions:` list. Each item has a `value` (the wire string) and a `description`.

- `security.unauthorized`: no usable credential on a guarded route, or a stale credential on any route. Logged, never stored as a row.
- `security.forbidden`: the caller was identified but lacked the needed permission.
- `security.rate_limit_hit`: a rate-limit budget was spent.
- `security.reauth_required`: a step-up was demanded. The caller held the key but had not proved themselves recently enough. It is recorded so the challenge can be shown afterwards.
- `security.token.invalid_signature`: a bearer JWT whose signature or signing key does not verify. Only a forged or guessed value would trigger it.
- `security.token.malformed`: a bearer or cookie value that is not a well-formed token of the expected kind. Expired or revoked sessions are not logged under this action. They are `auth.*` or a bare metric.
- `security.api_key.revoked`: an `sk_` key presented with its correct secret after it was revoked.

## Relationships
No graph neighbors. The file is standalone within the dependency graph.

## Notes
- The file is not read at boot. According to its header comment, `npm run regenerate` generates a TypeScript file from it (`src/infrastructure/observability/audit-actions.generated.ts`) that holds the `CoreAuditAction` union type. A loaded list would widen the type to `string`, so the strings are compiled into a union instead.
- Each constant's key is derived from its `value`: uppercase, with `.` replaced by `_`. For example, `security.token.malformed` gives `SECURITY_TOKEN_MALFORMED`.
- Editing this file has no effect until `npm run regenerate` is run.
