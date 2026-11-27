/**
 * @module
 * In any module: the rules that decide, with no I/O.
 * Here: the life of a note — draft, published, archived — the events it has, the actions a caller
 * may take on it, and the two small facts that hang off it.
 * A status machine is written like this: an `as const` event table through `defineLifecycle`. The
 * contract carries the status enum and the `actions` flags, never the graph; each verb endpoint
 * names its "from" statuses in one line.
 *
 * @see docs/understand/domain-layer.md#the-shape-verdict-not-rejection
 */

import { NoteStatus } from '@types';
import type { NoteActions } from '@types';
import { defineLifecycle } from '@domain-primitives/lifecycle';
import type { LifecycleEvent } from '@domain-primitives/lifecycle';

/** One of the note's lifecycle events, named like the door that makes it. */
export type NoteEvent = 'publish' | 'archive' | 'unarchive';

/**
 * The lifecycle, keyed by event as `orders` keys its own: each is a door,
 * `POST /notes/{id}/<event>`. A published note is withdrawn by archiving it, never by
 * pretending it was never published, so only an archived one goes back to draft.
 */
export const NOTE_EVENTS = {
    publish: { from: [NoteStatus.draft], to: NoteStatus.published },
    archive: { from: [NoteStatus.draft, NoteStatus.published], to: NoteStatus.archived },
    unarchive: { from: [NoteStatus.archived], to: NoteStatus.draft }
} as const satisfies Record<NoteEvent, LifecycleEvent<NoteStatus>>;

/** The table, checked once at load and turned into the questions below. */
const lifecycle = defineLifecycle<NoteStatus, NoteEvent>(Object.values(NoteStatus), {
    initial: NoteStatus.draft,
    events: NOTE_EVENTS
});

/** The status every new note starts at. */
export const initialNoteStatus: NoteStatus = lifecycle.initial;

/**
 * Whether the lifecycle has this event from this status.
 * @param event - the event asked for
 * @param status - the status the note holds now
 */
export const canApply = (event: NoteEvent, status: NoteStatus): boolean =>
    lifecycle.allows(event, status);

/**
 * The status an event leaves a note in.
 * @param event - the event applied
 */
export const statusAfter = (event: NoteEvent): NoteStatus => lifecycle.toOf(event);

/**
 * What a caller may do to a note in `status`, given what their keys allow on that row. The
 * moves are the lifecycle's; whether this caller may make any is the `update` key's.
 * @param status - the status the note holds now
 * @param permits - the caller's keys on this row, answered by the kernel
 */
export const noteActionsFor = (
    status: NoteStatus,
    permits: { update: boolean; delete: boolean }
): NoteActions => ({
    publish: permits.update && canApply('publish', status),
    archive: permits.update && canApply('archive', status),
    unarchive: permits.update && canApply('unarchive', status),
    update: permits.update,
    delete: permits.delete
});

/**
 * Whether anyone, signed in or not, may read a note.
 * @param status - the note's status
 */
export const isPublished = (status: NoteStatus): boolean => status === NoteStatus.published;

/**
 * Whether a write should stamp `publishedAt`: the first time a note reaches `published`,
 * never again, so re-publishing after an archive does not move the original date.
 * @param nextStatus - the status the write leaves the note in
 * @param alreadyPublishedAt - the stamp the note already carries, if any
 */
export const shouldStampPublishedAt = (
    nextStatus: NoteStatus,
    alreadyPublishedAt: Date | undefined
): boolean => nextStatus === NoteStatus.published && alreadyPublishedAt === undefined;

/**
 * Whether a body is within the deployment's own ceiling, which may sit below the contract's.
 * @param body - the text to check
 * @param maximum - the longest body allowed, in characters
 */
export const fitsBodyLength = (body: string, maximum: number): boolean => body.length <= maximum;
