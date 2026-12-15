---
source: src/infrastructure/observability/forbidden.ts
source_sha256: b3682569fcf394e872425a64d24ad846334c59da8a4287808dc7ba32567ad92d
context_sha256: b3bab2fcfd706c8162172dfd2f3b93a81e96163258d9da54b87e2dc412bfcff3
generated_at: 2026-12-14T10:48:56.919025+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/forbidden.ts

## Purpose
Provides a single helper that writes the audit row for a refusal a service made on its own authority. This covers cases where the caller held the route's rule but lacked the one a field, step or target needed. The guard already audits a missing route rule. This helper emits the same `security.forbidden` row for refusals the guard can't see, so none of them is a silent 403.

## Key elements
- `auditForbidden(context, refusal)`: returns `void` and calls `recordAudit` with:
  - `action: coreAuditActions.SECURITY_FORBIDDEN`
  - `outcome: 'failure'`
  - `targetType` from `refusal.targetType`
  - `targetId`, included only when `refusal.targetId` is defined
  - `metadata` from `refusal.metadata`
- Parameters:
  - `context`: a `CallerContext`, or `undefined` on a path with no request behind it.
  - `refusal`: `{ targetType: string; targetId?: string; metadata: Record<string, unknown> }`. The metadata names the reason, e.g. the rule that was missing.

## Relationships
- `./audit` (`audit.ts`): supplies `recordAudit` and `coreAuditActions`, which this file uses to write the row.
- `@types` (`src/types/index.ts`): supplies the `CallerContext` type. `src/types/auth-context.ts` is a neighbor in the graph, but this file doesn't import it directly.
- `src/modules/access/services/protection.ts`: a graph neighbor. This file does not import it, and the file content doesn't show how the two interact.
- `tests/unit/infrastructure/observability/forbidden.test.ts`: the unit test for this helper.

## Notes
- The helper is in its own file and imports `recordAudit` from `./audit`. A test that replaces the audit port therefore sees these rows through the same replacement as every other row.
- It only records the audit row. Each call site keeps its own rejection, because the response differs between sites.
- `targetId` is omitted from the row when it is `undefined`. It is not written as an undefined key.
