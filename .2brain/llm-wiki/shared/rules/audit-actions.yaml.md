---
source: shared/rules/audit-actions.yaml
source_sha256: 541c814174d6cd77cfc5200c7faaa056a1bd40f7a97a673425c1013a56d84a3e
context_sha256: 69044df2552a0561feb6ce60f3bfa5f20f8994a44a6d09acaf743c9c6fa9b906
generated_at: 2026-12-24T23:37:59.554890+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/audit-actions.yaml

## Purpose
Declares the audit actions that belong to no single module. The guards emit them for requests refused before any domain saw them, so no module could own them. Each entry is a wire string with a description of when it fires.

## Key elements
A top-level `actions:` list. Each item has a `value` (the wire string) and a `description`.

- `security.unauthorized`: no usable credential on a guarded route, or a stale credential on any route. Logged, never stored as a row.
- `security.forbidden`: the caller was identified but lacked the permission the route needs.
- `security.rate_limit_hit`: a rate-limit budget was spent.
- `security.reauth_required`: a step-up was demanded because the caller held the key but had not proved themselves recently enough. It is recorded so the challenge can later be shown to have been applied.
- `security.token.invalid_signature`: a bearer JWT whose signature or signing key does not verify. It implies a forged or guessed value.
- `security.token.malformed`: a bearer or cookie value that is not a well-formed token of the expected kind. Expired or revoked sessions are `auth.*` or a bare metric, never this.
- `security.api_key.revoked`: an `sk_` key presented with its correct secret after it was revoked.

## Relationships
- `shared/rules/metrics.yaml` is a sibling rules file. The only link visible here is that the `security.token.malformed` description names "a bare metric" as the alternative for expired or revoked sessions.

## Notes
- It is not read at boot. The header says `npm run regenerate` writes `src/infrastructure/observability/audit-actions.generated.ts` from it. The strings type a union (`CoreAuditAction`), and a loaded list would widen to `string`. Edit the YAML and rerun `npm run regenerate`.
- Each constant's key is derived from `value`: uppercase, with `.` changed to `_`.
- The descriptions set the boundary between `security.*` and `auth.*` actions. For example, a customer with an expired or revoked session is not a `security.token.*` event.
