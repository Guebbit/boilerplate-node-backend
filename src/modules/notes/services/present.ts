/**
 * @module
 * In any module: the step between a stored document and the wire shape, where the caller's own
 * keys decide the fields no document can carry.
 * Here: the two ways a row is presented: for a caller (with what they may do to it) and for
 * anyone (nothing, nobody is acting on the public read). No other module is asked anything.
 *
 * @see docs/understand/layers.md#example-from-this-repo
 */

import type { CallerContext, Note } from '@types';
import type { NoteDocument } from '../model';
import { presentNote } from '../presenter';
import { noteActionsFor } from '../domain';
import { actionsForRows } from './actions';

/** The keys a stranger holds on a note: none. */
const NO_KEYS = { update: false, delete: false };

/**
 * A document as the contract's `Note` for a signed-in caller, with what this caller may do to it.
 * @param document - the stored note
 */
export const presentForCaller = (document: NoteDocument, context: CallerContext): Note =>
    presentNote(
        document,
        actionsForRows(context)({ userId: String(document.userId), status: document.status })
    );

/**
 * A document as the contract's `Note` for anyone: `actions` all false.
 * @param document - the stored note
 */
export const presentPublic = (document: NoteDocument): Note =>
    presentNote(document, noteActionsFor(document.status, NO_KEYS));
