/**
 * @module
 * In any module: the domain events it emits, declared in `./asyncapi.domain-events.yaml`.
 * Here: `note.published`, which also becomes a public webhook through `module.ts`'s `publicEvents`.
 * Delete it if: the module announces nothing to the rest of the app.
 *
 * @see docs/understand/events-and-logging.md#the-domain-event-bus-and-what-it-is-not
 */

import type { DomainEventName } from '@kernel/events';

/** See the `note.published` channel in `asyncapi.domain-events.yaml`. */
export const NOTE_PUBLISHED = 'note.published' satisfies DomainEventName;
