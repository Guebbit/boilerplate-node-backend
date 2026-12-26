---
source: src/modules/users/events.ts
source_sha256: e434ea5812e125aeafd4d038a12b3627e2b55235fe34bc1a95fa8ffcca1ca876
context_sha256: 3f0efde0150e1dd3160112effbbfdd17164a88517dd44e10e7f769e2e75677a3
generated_at: 2026-12-25T00:32:51.983266+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/events.ts

## Purpose
Declares the domain event names the users module emits, as string constants. Each constant corresponds to a channel in `./asyncapi.domain-events.yaml`. Each is checked with `satisfies DomainEventName` so it must match a name known to the kernel's event registry. The file also re-exports the `UserChangedField` type.

## Key elements
- `USER_SETUP_REQUESTED` = `'user.setup_requested'`
- `USER_DEACTIVATED` = `'user.deactivated'`
- `USER_DELETION_CANCELED` = `'user.deletion_canceled'`
- `USER_DELETION_SCHEDULED` = `'user.deletion_scheduled'`
- `USER_ERASED` = `'user.erased'`
- `USER_PROFILE_CHANGED` = `'user.profile_changed'`
- `USER_ROLE_CHANGED` = `'user.role_changed'`
- `USER_REMOVED` = `'user.removed'`
- `UserChangedField` (type re-export from `@types`) lists the personal-data fields whose change is announced, using the names the audit trail uses (`src/modules/users/services/audit-changes.ts`). Preferences such as locale and consent are excluded. It is the generated enum for `user.profile_changed`.

## Relationships
- `src/kernel/events.ts`: supplies the `DomainEventName` type that every constant is checked against.
- `src/types/index.ts`: the source of the re-exported `UserChangedField` type, imported through the `@types` alias.
- `src/modules/users/services/*` (`activation`, `create`, `credentials`, `own-account`, `remove`, `role`, `update`): these are the module's service files and are graph neighbors of this file. The file itself only declares the names, so the exact event-to-service mapping isn't visible here.
- `src/modules/users/index.ts` and `module.ts`: module-level neighbors of this file.
- `src/modules/users/tests/unit/public-events.test.ts`, `src/modules/users/tests/contract/api.contract.test.ts` and `src/modules/users/tests/integration/service.test.ts`: test files related to this file in the graph.

## Notes
- The constants carry no payload definitions. Payload shapes live in `asyncapi.domain-events.yaml`.
- To add an event, declare its channel in the AsyncAPI YAML and in the kernel's `DomainEventName`. Then add a constant here that follows the same `satisfies DomainEventName` pattern.
