---
source: src/modules/users/events.ts
source_sha256: e434ea5812e125aeafd4d038a12b3627e2b55235fe34bc1a95fa8ffcca1ca876
context_sha256: fa56359145c7a88ccdd3534169a028ec60f9270cc329e44d8991beb9979cc8ad
generated_at: 2026-12-29T06:34:52.391526+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/events.ts

## Purpose
Central declaration of the domain event names the users module emits. Each name is exported as a string constant and checked against the kernel's `DomainEventName` type, so a name that isn't a registered event fails to compile. The events themselves are defined in `./asyncapi.domain-events.yaml`.

## Key elements
- `USER_SETUP_REQUESTED` = `'user.setup_requested'`
- `USER_DEACTIVATED` = `'user.deactivated'`
- `USER_DELETION_CANCELED` = `'user.deletion_canceled'`
- `USER_DELETION_SCHEDULED` = `'user.deletion_scheduled'`
- `USER_ERASED` = `'user.erased'`
- `USER_PROFILE_CHANGED` = `'user.profile_changed'`
- `USER_ROLE_CHANGED` = `'user.role_changed'`
- `USER_REMOVED` = `'user.removed'`
- `UserChangedField` (type re-export from `@types`): the personal-data fields whose change is announced. It uses the audit trail's field names (`services/audit-changes.ts`) and is the generated enum of `user.profile_changed`. Preferences such as locale and consent are excluded.

## Relationships
- `src/kernel/events.ts`: supplies the `DomainEventName` type that each constant is checked against with `satisfies`.
- `src/types/index.ts`: the source of the `UserChangedField` re-export.
- The users module's services, `module.ts` and `index.ts`, and the unit, contract and integration tests are graph neighbors. This file shows no code that calls them. The constants appear intended for them to import, but that isn't visible here.

## Notes
- The asyncapi YAML is the source of truth for the event channels. Adding an event means updating it and then declaring the constant here.
- `satisfies` keeps each constant's literal string type. It only validates the name and doesn't widen the type.
