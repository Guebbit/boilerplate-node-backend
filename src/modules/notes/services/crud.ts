/**
 * @module
 * In any module: the service is the one door (`./index.ts` composes it). Controllers and sibling modules call it; it applies
 * the domain rules, talks to the repository and to other modules' barrels, and announces what
 * happened (audit, metric, event). Here: create, read, search, edit and delete. The status is
 * not edited here: `./transition.ts` is its door.
 *
 * Who may see or change which row is not decided by hand: `accessibleFilterFor` compiles the
 * caller's keys (`authorization.yaml`) into the query, so a row you may not touch is simply not found.
 *
 * @see docs/understand/layers.md#example-from-this-repo
 */

import type {
    CallerContext,
    CreateNoteRequest,
    Note,
    SearchNotesRequest,
    UpdateNoteRequest
} from '@types';
import { NoteStatus } from '@types';
import {
    generateReject,
    generateSuccess,
    type ResponseReject,
    type ResponseSuccess
} from '@infrastructure/http/response';
import { getCurrentLocale, localeCandidatesFor, t } from '@infrastructure/i18n';
import {
    applyTranslations,
    previewDraftTag,
    removeTranslations,
    searchTranslatedEntityIds
} from '@kernel/translation';
import { recordAudit } from '@infrastructure/observability/audit';
import { auditChanges } from '@infrastructure/observability/audit-changes';
import { imageStore } from '@infrastructure/adapters/image-store';
import { toObjectId, withScope } from '@infrastructure/persistence/create-repository';
import { rearmPrecondition } from '@infrastructure/persistence/versioning';
import { withTransaction } from '@infrastructure/runtime/database';
import { toSearchPattern, type PaginatedMeta } from '@infrastructure/persistence/search';
import { accessibleFilterFor } from '@kernel/access/query';
import { notesAuditActions } from '../audit';
import { noteCreatedTotal } from '../metrics';
import { notesConfig } from '../config';
import { fitsBodyLength, initialNoteStatus } from '../domain';
import type { NoteDocument } from '../model';
import { presentNoteRow } from '../presenter';
import { presentForCaller, presentPublic } from './present';
import { actionsForRows } from './actions';
import { noteRepository } from '../repository';

/** Every answer a write gives: the note as the contract shapes it, or the refusal. */
type NoteResult = ResponseSuccess<Note> | ResponseReject;

/**
 * The filter fragment a caller's keys compile to for one action: `{}` for someone who may touch
 * every row, a filter matching nothing for someone who holds no key at all.
 * @param context - the caller
 * @param action - which action's keys to compile
 */
const scopeOf = (context: CallerContext, action: 'read' | 'update' | 'delete') =>
    accessibleFilterFor(context.caller, 'Note', action);

/**
 * The refusal for a body over this deployment's ceiling, or `undefined` when it fits. The
 * ceiling is an environment setting (`config.ts`), so it can sit below the contract's own.
 * @param body - the text a write carries, if it carries one
 */
const bodyTooLong = (body: string | undefined): ResponseReject | undefined => {
    const maximum = notesConfig().NODE_NOTE_BODY_MAX_LENGTH;
    return body === undefined || fitsBodyLength(body, maximum)
        ? undefined
        : generateReject(422, [t('notes.error-body-too-long', { maximum })]);
};

/**
 * Create a draft owned by the caller.
 *
 * @param payload - the validated body
 * @param context - the caller; their id becomes the owner
 */
export const create = (payload: CreateNoteRequest, context: CallerContext): Promise<NoteResult> => {
    const { id: userId } = context.caller;
    if (userId === null) return Promise.resolve(generateReject(401));

    const refusal = bodyTooLong(payload.body);
    if (refusal) return Promise.resolve(refusal);

    return noteRepository
        .create({
            userId: toObjectId(userId),
            title: payload.title.trim(),
            body: payload.body.trim(),
            status: initialNoteStatus
        })
        .then((created) => {
            noteCreatedTotal.inc();
            recordAudit(context, {
                action: notesAuditActions.NOTE_CREATED,
                outcome: 'success',
                targetType: 'note',
                targetId: String(created._id)
            });
            return generateSuccess(presentForCaller(created, context), 201);
        });
};

/**
 * One PUBLISHED note, for anyone. The status is part of the query, so a draft and a missing
 * id are the same answer.
 *
 * @param id - the note's id
 * @returns the note, or `null` when it does not exist or is not published
 */
const publishedById = (id: string): Promise<Note | null> =>
    noteRepository
        .findScoped(id, { status: NoteStatus.published })
        .then((note) => (note ? presentPublic(note) : null));

/**
 * A note with its text in the request's language, field by field over the live chain (and
 * the draft language for a staff preview, see `previewDraftLanguage`).
 *
 * @param note - the presented note, or `null` when there is none
 * @returns the same note with its translated fields laid over, or `null`
 */
const translatedOne = (note: Note | null): Promise<Note | null> =>
    note
        ? applyTranslations('note', [note]).then(([translated]) => translated)
        : Promise.resolve(null);

/**
 * One note, scoped by the caller: their own (any status), or any when they hold
 * `display:Note`; failing that, a published one, which is open to anyone, a stranger included.
 * A draft that is not the caller's is the same answer as a missing id.
 *
 * @param id - the note's id
 * @param context - the caller, possibly anonymous
 * @returns the note, or `null` when there is none the caller may see
 */
export const getById = (id: string, context: CallerContext): Promise<Note | null> =>
    noteRepository
        .findScoped(id, scopeOf(context, 'read'))
        .then((note) => (note ? presentForCaller(note, context) : publishedById(id)))
        .then(translatedOne);

/**
 * Search the notes the caller may read, paginated. `text` also finds a note by its title in the
 * caller's language; a note with no such row is found by its own columns.
 *
 * @param filters - the validated query; `page`/`pageSize` may still be strings off a query string
 * @param context - the caller
 */
export const search = (
    filters: Omit<SearchNotesRequest, 'page' | 'pageSize'> & {
        page?: string | number;
        pageSize?: string | number;
    },
    context: CallerContext
): Promise<{ items: Note[]; meta: PaginatedMeta }> => {
    const { text, ...rest } = filters;
    const pattern = toSearchPattern(text);
    // `status` rides as a scope, not a search field: a closed enum has no free-text spelling.
    const visible = withScope(
        filters.status ? { status: filters.status } : {},
        scopeOf(context, 'read')
    );

    const found =
        pattern === undefined
            ? noteRepository.search(rest, visible)
            : searchTranslatedEntityIds(
                  'note',
                  ['title'],
                  pattern,
                  localeCandidatesFor(getCurrentLocale()),
                  previewDraftTag()
              ).then((ids) =>
                  // The `$or` sits beside the scope, never in it: a translated match opens no note the scope hides.
                  noteRepository.search(
                      rest,
                      withScope(
                          {
                              $or: [
                                  noteRepository.buildWhere({ text }),
                                  { _id: { $in: ids.map((id) => toObjectId(id)) } }
                              ]
                          },
                          visible
                      )
                  )
              );

    return found.then(({ items, meta }) => {
        const actionsFor = actionsForRows(context);
        return applyTranslations(
            'note',
            items.map((row) => presentNoteRow(row, actionsFor(row)))
        ).then((translated) => ({ items: translated, meta }));
    });
};

/**
 * Write a validated change onto a note already loaded, then audit it. Plain fields only: the
 * status has its own door (`./transition.ts`), because a move can announce and a field edit cannot.
 *
 * @param note - the loaded note, already cleared by the scope
 * @param changes - the validated body; an omitted field stays as it is
 * @param context - the caller
 * @returns the saved note
 */
const applyUpdate = (
    note: NoteDocument,
    changes: UpdateNoteRequest,
    context: CallerContext
): Promise<NoteResult> => {
    // Read before the assignments below; the text is free: by name only.
    const metadata = auditChanges(
        note,
        { title: changes.title?.trim(), body: changes.body?.trim() },
        { valued: [], named: ['title', 'body'] }
    );

    if (changes.title !== undefined) note.title = changes.title.trim();
    if (changes.body !== undefined) note.body = changes.body.trim();

    return noteRepository.save(note).then((saved) => {
        recordAudit(context, {
            action: notesAuditActions.NOTE_UPDATED,
            outcome: 'success',
            targetType: 'note',
            targetId: String(saved._id),
            metadata
        });
        return generateSuccess(presentForCaller(saved, context), 200);
    });
};

/**
 * Apply a change to a note the caller may edit — PUT and PATCH both end here.
 *
 * One door: the scope (a row you may not edit is simply not found).
 *
 * @param id - the note's id
 * @param changes - the validated body; an omitted field stays as it is
 * @param context - the caller
 * @returns 404 when the caller may not edit one by that id, 422 for an over-long body, otherwise
 *   the saved note
 */
export const updateById = (
    id: string,
    changes: UpdateNoteRequest,
    context: CallerContext
): Promise<NoteResult> => {
    const refusal = bodyTooLong(changes.body);
    if (refusal) return Promise.resolve(refusal);

    return noteRepository.findScoped(id, scopeOf(context, 'update')).then((note) => {
        if (!note) return generateReject(404, [t('notes.not-found')]);

        return applyUpdate(note, changes, context);
    });
};

/**
 * Delete a note already loaded and cleared, its translated titles and its cover image with it,
 * and audit it. The note and its translated titles go together or not at all; the cover is a
 * file, so it goes after the commit.
 *
 * @param context - the caller
 */
const deleteLoaded = (
    note: NoteDocument,
    context: CallerContext
): Promise<ResponseSuccess<undefined> | ResponseReject> =>
    withTransaction((session) => {
        // A driver re-run must compare the caller's `If-Match` again, or it would delete unchecked.
        rearmPrecondition();
        return noteRepository
            .deleteOne(note, session)
            .then(() => removeTranslations('note', [String(note._id)], session));
    })
        .then(() => imageStore.remove(note.imageUrl))
        .then(() => {
            recordAudit(context, {
                action: notesAuditActions.NOTE_DELETED,
                outcome: 'success',
                targetType: 'note',
                targetId: String(note._id)
            });
            return generateSuccess(undefined, 200);
        });

/**
 * Permanently delete a note the caller may delete, and its cover image with it.
 *
 * @param id - the note's id
 * @param context - the caller
 * @returns 404 when the caller may not delete one by that id
 */
export const removeById = (
    id: string,
    context: CallerContext
): Promise<ResponseSuccess<undefined> | ResponseReject> =>
    noteRepository.findScoped(id, scopeOf(context, 'delete')).then((note) => {
        if (!note) return generateReject(404, [t('notes.not-found')]);

        return deleteLoaded(note, context);
    });
