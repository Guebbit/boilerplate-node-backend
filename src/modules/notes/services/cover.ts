/**
 * @module
 * In any module: an upload capability applies what the upload middleware produced to the row,
 * hands a pending image to the digest pipeline (`imageTargets` in `module.ts`) and drops the one it
 * replaced. Here: a note's cover image.
 * Delete it if: the module has no upload (with the controller, the route, the contract path and the
 * manifest entry).
 *
 * @see docs/understand/image-processing.md#architecture
 */

import type { CallerContext, Note } from '@types';
import {
    generateReject,
    generateSuccess,
    type ResponseReject,
    type ResponseSuccess
} from '@infrastructure/http/response';
import { t } from '@infrastructure/i18n';
import { recordAudit } from '@infrastructure/observability/audit';
import { applyImageWriteback, imageStore } from '@infrastructure/adapters/image-store';
import { enqueueIfImagePending } from '@infrastructure/adapters/image.worker';
import { afterCommit } from '@infrastructure/runtime/after-commit';
import type { ImageChanges } from '@infrastructure/http/uploads';
import { accessibleFilterFor } from '@kernel/access/query';
import { notesAuditActions } from '../audit';
import { presentForCaller } from './present';
import type { NoteDocument } from '../model';
import { noteRepository } from '../repository';

/**
 * The key `ImageDigestJobPayload.collection` carries for this module — the same string
 * `module.ts` registers its `imageTargets` entry under.
 */
export const NOTE_IMAGE_COLLECTION = 'notes';

/**
 * Write the upload onto a note already loaded and cleared, hand a pending image to the digest
 * pipeline and drop the cover it replaced.
 *
 * @param note - the loaded note
 * @param image - the image fields the upload middleware produced
 * @param context - the caller, for the audit row
 */
const applyCover = (
    note: NoteDocument,
    image: ImageChanges,
    context: CallerContext
): Promise<ResponseSuccess<Note> | ResponseReject> => {
    /**
     * Url, thumbnail and pending key change together, or not at all; the old url comes
     * back so it can be deleted once the save has landed — never before.
     */
    const replaced = applyImageWriteback(note, image);

    return noteRepository
        .save(note)
        .then((saved) =>
            // After the commit: a failed hand-off is logged, and the saved cover still answers.
            afterCommit(
                'image enqueue',
                () =>
                    enqueueIfImagePending(
                        saved,
                        NOTE_IMAGE_COLLECTION,
                        noteRepository.writebackImage
                    ),
                saved,
                { noteId: String(saved._id) }
            )
        )
        .then((saved) => imageStore.remove(replaced).then(() => saved))
        .then((saved) => {
            recordAudit(context, {
                action: notesAuditActions.NOTE_COVER_CHANGED,
                outcome: 'success',
                targetType: 'note',
                targetId: String(saved._id)
            });
            return generateSuccess(presentForCaller(saved, context), 200);
        });
};

/**
 * Replace a note's cover with this request's upload.
 *
 * @param id - the note's id
 * @param image - the image fields the upload middleware produced: server-decided
 *   (`readUploadedImage`), never a caller's string. A made-up `imageUrl` would point the next cover
 *   change or delete at that file.
 * @param context - the caller; they need `update` on the note
 * @returns 404 when the caller may not edit one by that id, otherwise the note with its new
 *   cover
 */
export const setCover = (
    id: string,
    image: ImageChanges,
    context: CallerContext
): Promise<ResponseSuccess<Note> | ResponseReject> =>
    noteRepository
        .findScoped(id, accessibleFilterFor(context.caller, 'Note', 'update'))
        .then((note) => {
            if (!note) return generateReject(404, [t('notes.not-found')]);

            return applyCover(note, image, context);
        });
