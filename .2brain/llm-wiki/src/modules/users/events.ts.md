---
source: src/modules/users/events.ts
source_sha256: a95f9e0d6604584b6e53f93bf2ab677e8bcd6ef891a49c019ede9e148a26bc41
context_sha256: eb7a2307658a43eb646425a126c56121cf957c70181fc8fa6cbb966d83858893
generated_at: 2026-12-14T12:18:07.826777+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/events.ts

## Purpose
Declares the domain event names the users module emits. Each name is a string constant, checked against the kernel's `DomainEventName` type. The events themselves are defined in `./asyncapi.domain-events.yaml`. This file only exports names and one type.

## Key elements
- `USER_SETUP_REQUESTED` is `'user.setup_requested'`.
- `USER_DEACTIVATED` is `'user.deactivated'`.
- `USER_DELETION_CANCELED` is `'user.deletion_canceled'`.
- `USER_ERASED` is `'user.erased'`.
- `USER_PROFILE_CHANGED` is `'user.profile_changed'`.
- `UserChangedField` is a type re-exported from `@types`. It lists the personal-data fields whose change is announced. Its names match those used by the audit trail (`src/modules/users/services/audit-changes.ts`). It is the generated enum for `user.profile_changed`. Preferences such as locale and consent are not included.

## Relationships
- `src/kernel/events.ts` provides `DomainEventName`. Every constant uses `satisfies DomainEventName`, so a name the kernel doesn't recognize fails type-checking.
- `src/types/index.ts` is the source of the re-exported `UserChangedField`.
- The neighbor files below are linked through the dependency graph. The file content doesn't show how they use it:
  - `src/modules/users/index.ts`
  - `src/modules/users/module.ts`
  - `src/modules/users/services/activation.ts`
  - `src/modules/users/services/create.ts`
  - `src/modules/users/services/credentials.ts`
  - `src/modules/users/services/remove.ts`
  - `src/modules/users/services/update.ts`
  - the contract, integration and `public-events` unit tests under `src/modules/users/tests/`

## Notes
- `./asyncapi.domain-events.yaml` is the source of truth. Each constant's doc comment points to its channel there.
- `satisfies` keeps each constant's literal string type. It does not widen to the general `DomainEventName` type.
- Adding an event means adding it to the AsyncAPI spec and the kernel's event names, then adding a constant here.
