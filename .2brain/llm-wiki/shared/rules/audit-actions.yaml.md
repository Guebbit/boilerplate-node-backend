---
source: shared/rules/audit-actions.yaml
generated_at: 2026-12-19T06:10:07.311127+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/audit-actions.yaml

## Purpose
Declares the audit actions that belong to no single module. The guards emit them for requests refused before any domain saw them, so no module could own them. It is the source of truth for the `CoreAuditAction` set of wire strings.

## Key elements
Each entry under `actions:` has a `value` (the wire string) and a `description`.

- `security.unauthorized`: no usable credential on a guarded route, or a stale credential on any route. Logged, never stored as a row.
- `security.forbidden`: the caller was identified but lacked the permission the route needs.
- `security.rate_limit_hit`: a rate-limit budget was spent.
- `security.reauth_required`: a step-up was demanded. The caller held the key but had not proved themselves recently enough. It is recorded so the challenge can be shown to have been applied.
- `security.token.invalid_signature`: a bearer JWT whose signature or signing key does not verify. Only a forged or guessed value produces it.
- `security.token.malformed`: a bearer or cookie value that is not a well-formed token at all. Expired or revoked sessions do not belong here. They are `auth.*` or a bare metric.
- `security.api_key.revoked`: an `sk_` key presented with its correct secret after it was revoked.

## Relationships
- `shared/rules/metrics.yaml` is a sibling rules file. The comment in this file says expired or revoked sessions are `auth.*` or "a bare metric" rather than one of these actions. That is the only link visible in this file. It does not reference `metrics.yaml` directly.

## Notes
- The file is not read at boot. `npm run regenerate` writes `src/infrastructure/observability/audit-actions.generated.ts` from it. The strings type a union (`CoreAuditAction`), and a loaded list would widen it to `string`. After editing, rerun `npm run regenerate`.
- Each constant's key is derived from its `value`: uppercase, with `.` replaced by `_`. For example, `security.api_key.revoked` gives `SECURITY_API_KEY_REVOKED`.
- The descriptions set the scope of each action. `invalid_signature` is for attacks with no customer behind them, and `malformed` must not cover customers with expired or revoked sessions.
