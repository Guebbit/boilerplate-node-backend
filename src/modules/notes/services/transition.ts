/**
 * @module
 * In any module: an action door is its own service function, not a field on update. It decides
 * with the domain (is this move on the table?), enforces with a conditional write (of two racers,
 * one lands), and does the side effects only the winner owns. Here: moving a note between
 * draft, published and archived, one door per event (`publish`, `archive`, `unarchive`). A move into `published` stamps `publishedAt` the first time,
 * announces `note.published` through the outbox and counts an analytics event.
 *
 * Delete it if: the module has no lifecycle beyond create, edit and delete.
 * Instead see: `orders` (`services/override.ts`) for a step-up-gated door.
 *
 * @see docs/understand/outbox.md#using-it
 */

import type { CallerContext, Note, NoteStatus } from '@types';
import { ERROR_CODES } from '@api/error-codes';
import {
    generateReject,
    generateSuccess,
    type ResponseReject,
    type ResponseSuccess
} from '@infrastructure/http/response';
import { t } from '@infrastructure/i18n';
import { recordAudit } from '@infrastructure/observability/audit';
import { emitAnalyticsEvent, buildAnalyticsBase } from '@infrastructure/observability/analytics';
import { accessibleFilterFor } from '@kernel/access/query';
import { announceInTransaction } from '@kernel/outbox';
import { notesAuditActions } from '../audit';
import { notesAnalyticsEvents } from '../analytics';
import { NOTE_PUBLISHED } from '../events';
import { canApply, isPublished, shouldStampPublishedAt, statusAfter } from '../domain';
import type { NoteEvent } from '../domain';
import type { NoteDocument } from '../model';
import { noteRepository } from '../repository';
import { presentForCaller } from './owner';

/** Every answer a door gives: the moved note, or the refusal. */
type TransitionResult = ResponseSuccess<Note> | ResponseReject;

/** The 409 code and message key each event answers with when it is not on the table. */
const REFUSALS: Readonly<Record<NoteEvent, { code: keyof typeof ERROR_CODES; message: string }>> = {
    ['publish']: {
        code: 'NOTE_NOT_PUBLISHABLE',
        message: 'notes.not-publishable'
    },
    ['archive']: {
        code: 'NOTE_NOT_ARCHIVABLE',
        message: 'notes.not-archivable'
    },
    ['unarchive']: {
        code: 'NOTE_NOT_UNARCHIVABLE',
        message: 'notes.not-unarchivable'
    }
};

/**
 * The one 409 both refusal points answer with: an event the lifecycle does not have from this
 * status, or one a racing request got to first.
 * @param event - the event asked for
 * @param status - the status the note was read in
 */
const notAllowed = (event: NoteEvent, status: NoteStatus): ResponseReject =>
    generateReject(409, [
        {
            code: ERROR_CODES[REFUSALS[event].code],
            message: t(REFUSALS[event].message, { status }),
            details: { status }
        }
    ]);

/**
 * Record a publish as an analytics event. The domain event is not here: it rides the outbox, in
 * the transaction that wrote the publish.
 * @param note - the note that was just published
 * @param context - the caller, for the analytics base
 */
const analysePublished = (note: NoteDocument, context: CallerContext): void => {
    emitAnalyticsEvent({
        ...buildAnalyticsBase(context),
        event: notesAnalyticsEvents.NOTE_PUBLISHED,
        properties: { note_id: String(note._id) }
    });
};

/**
 * Write the move conditionally on the status read. Into `published` it shares a transaction with
 * the outbox row, so the announcement exists exactly when the move did.
 * @param note - the loaded note, as the caller read it
 * @param to - the status to move to
 * @param context - the caller
 * @returns the saved note, or `null` when a peer changed the status first
 */
const writeMove = (
    note: NoteDocument,
    to: NoteStatus,
    context: CallerContext
): Promise<NoteDocument | null> => {
    const fields = {
        status: to,
        publishedAt: shouldStampPublishedAt(to, note.publishedAt) ? new Date() : note.publishedAt
    };
    const id = String(note._id);
    if (!isPublished(to)) return noteRepository.moveFrom(id, note.status, fields);

    return announceInTransaction(
        (session) => noteRepository.moveFrom(id, note.status, fields, session),
        (saved) => ({
            name: NOTE_PUBLISHED,
            payload: {
                noteId: String(saved._id),
                userId: String(saved.userId),
                title: saved.title
            },
            aggregateId: String(saved._id)
        })
    ).then((saved) => {
        if (saved) analysePublished(saved, context);
        return saved;
    });
};

/**
 * Apply one lifecycle event to a note.
 *
 * Visibility is checked before legality: a note the caller may not edit is a 404, so a stranger
 * learns nothing about it. No `If-Match`: the write is conditional on the status read, so of two
 * racing moves exactly one lands and the other answers 409.
 *
 * @param event - the event to apply
 * @param id - the note's id
 * @param context - the caller; they need `update` on the note
 * @returns 404 when the caller may not edit one by that id, 409 when the event is not on the table
 *   or a peer moved it first, otherwise the moved note
 */
const applyEvent = (
    event: NoteEvent,
    id: string,
    context: CallerContext
): Promise<TransitionResult> =>
    noteRepository
        .findScoped(id, accessibleFilterFor(context.caller, 'Note', 'update'))
        .then((note): TransitionResult | Promise<TransitionResult> => {
            if (!note) return generateReject(404, [t('notes.not-found')]);
            const from = note.status;
            if (!canApply(event, from)) return notAllowed(event, from);

            const to = statusAfter(event);
            return writeMove(note, to, context).then((saved) => {
                if (!saved) return notAllowed(event, from);
                recordAudit(context, {
                    action: notesAuditActions.NOTE_STATUS_CHANGED,
                    outcome: 'success',
                    targetType: 'note',
                    targetId: id,
                    metadata: { event, from, to }
                });
                return presentForCaller(saved, context).then((shaped) =>
                    generateSuccess(shaped, 200)
                );
            });
        });

/**
 * Publish a draft note.
 * @param id - the note's id
 * @param context - the caller; they need `update` on the note
 */
export const publishById = (id: string, context: CallerContext): Promise<TransitionResult> =>
    applyEvent('publish', id, context);

/**
 * Archive a draft or published note.
 * @param id - the note's id
 * @param context - the caller; they need `update` on the note
 */
export const archiveById = (id: string, context: CallerContext): Promise<TransitionResult> =>
    applyEvent('archive', id, context);

/**
 * Return an archived note to draft.
 * @param id - the note's id
 * @param context - the caller; they need `update` on the note
 */
export const unarchiveById = (id: string, context: CallerContext): Promise<TransitionResult> =>
    applyEvent('unarchive', id, context);
