/**
 * @module
 * Domain events this module emits, declared in `./asyncapi.domain-events.yaml`.
 */

import type { DomainEventName } from '@kernel/events';

/**
 * The personal-data fields whose change is announced, named as the audit trail names them
 * (`services/audit-changes.ts`). Preferences (locale, consent) are not in it. The generated enum
 * of `user.profile_changed` (`asyncapi.domain-events.yaml`).
 */
export type { UserChangedField } from '@types';

/** See the `user.setup_requested` channel in `asyncapi.domain-events.yaml`. */
export const USER_SETUP_REQUESTED = 'user.setup_requested' satisfies DomainEventName;

/** See the `user.deactivated` channel in `asyncapi.domain-events.yaml`. */
export const USER_DEACTIVATED = 'user.deactivated' satisfies DomainEventName;

/** See the `user.deletion_canceled` channel in `asyncapi.domain-events.yaml`. */
export const USER_DELETION_CANCELED = 'user.deletion_canceled' satisfies DomainEventName;

/** See the `user.erased` channel in `asyncapi.domain-events.yaml`. */
export const USER_ERASED = 'user.erased' satisfies DomainEventName;

/** See the `user.profile_changed` channel in `asyncapi.domain-events.yaml`. */
export const USER_PROFILE_CHANGED = 'user.profile_changed' satisfies DomainEventName;

/** See the `user.role_changed` channel in `asyncapi.domain-events.yaml`. */
export const USER_ROLE_CHANGED = 'user.role_changed' satisfies DomainEventName;

/** See the `user.deletion_scheduled` channel in `asyncapi.domain-events.yaml`. */
export const USER_DELETION_SCHEDULED = 'user.deletion_scheduled' satisfies DomainEventName;

/** See the `user.removed` channel in `asyncapi.domain-events.yaml`. */
export const USER_REMOVED = 'user.removed' satisfies DomainEventName;
