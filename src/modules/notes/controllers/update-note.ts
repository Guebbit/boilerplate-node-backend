/**
 * @module
 * In any module: PUT (replace) and PATCH (merge) share one pipeline, built by the shared update
 * factory, which also owns the id check, `If-Match` and the `ETag`. What differs per module is the
 * two schemas and the service call. Here: `PUT` and `PATCH /notes/:id`.
 *
 * @see docs/understand/write-methods.md#put-—-replace
 */

import { ReplaceNoteByIdBody, UpdateNoteByIdBody } from '@api/schemas.zod';
import { callerContextOf } from '@infrastructure/http/request';
import { trimmedInto } from '@infrastructure/http/schemas';
import { createUpdateController } from '@infrastructure/surfaces/create-update-controller';
import { trimmedNoteTitle } from '../title-rule';
import { noteService } from '../services';

/** `PUT`'s body with `title` and `body` trimmed first: `"   "` is a field-level 422, not a blank column. */
const replaceTrimmedBody = ReplaceNoteByIdBody.extend({
    title: trimmedInto(ReplaceNoteByIdBody.shape.title),
    body: trimmedInto(ReplaceNoteByIdBody.shape.body)
});

/** `PATCH`'s body, trimmed the same way; an omitted field stays omitted. */
const updateTrimmedBody = UpdateNoteByIdBody.extend({
    title: trimmedNoteTitle.optional(),
    body: trimmedInto(UpdateNoteByIdBody.shape.body.unwrap()).optional()
});

/** `PUT` and `PATCH /notes/:id` — one handler pair over `noteService.updateById`. */
export const { replace: replaceNote, update: updateNote } = createUpdateController({
    versioned: true,
    entity: 'note',
    notFoundKey: 'notes.not-found',
    replaceSchema: replaceTrimmedBody,
    patchSchema: updateTrimmedBody,
    update: (id, changes, request) => noteService.updateById(id, changes, callerContextOf(request)),
    // The service already answers in the contract's shape.
    present: (note) => note
});
