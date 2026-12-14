---
source: src/infrastructure/observability/forbidden.ts
source_sha256: b3682569fcf394e872425a64d24ad846334c59da8a4287808dc7ba32567ad92d
context_sha256: f91b0935bdd105677877b433039cdc00201e12e2a3d892778c38070873875f25
generated_at: 2026-12-14T07:57:42.781670+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/forbidden.ts

## Purpose
Provides a single helper that writes the `security.forbidden` audit row for refusals a service makes on its own authority. These are cases where the caller held the route's rule but lacked a rule needed for a field, step, or target. The guard already audits a missing route rule, so this covers refusals the guard cannot see and keeps them from being silent 403s.

## Key elements
- `auditForbidden(context, refusal)`: returns `void`. It calls `recordAudit` with:
  - `action: coreAuditActions.SECURITY_FORBIDDEN`
  - `outcome: 'failure'`
  - `targetType` and `metadata` taken from `refusal`
  - `targetId`, included only when `refusal.targetId` is defined
- Parameters:
  - `context`: a `CallerContext`, or `undefined` on a path with no request behind it.
  - `refusal`: `{ targetType: string; targetId?: string; metadata: Record<string, unknown> }`.

## Relationships
- `./audit` (`audit.ts`): supplies `recordAudit` and `coreAuditActions`. The file imports from `./audit` directly so that a test replacing the audit port also captures these rows.
- `@types` (`src/types/index.ts`): supplies the `CallerContext` type. `src/types/auth-context.ts` is a graph neighbor, but this file does not import it directly.
- `tests/unit/infrastructure/observability/forbidden.test.ts`: the unit test for this module.

## Notes
- Only the audit row is shared. Each call site keeps its own reject, because the response differs between sites.
- The file is separate from `audit.ts` on purpose, as the module doc explains.
