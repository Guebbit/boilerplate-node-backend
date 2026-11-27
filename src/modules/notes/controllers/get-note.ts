/**
 * @module
 * In any module: a read-one controller is one call to the shared item factory, which owns the
 * 404 (an unknown id and a malformed one answer the same). Here: `GET /notes/:id`, which sits
 * above the auth gate because a published note is open to anyone.
 *
 * @see docs/understand/request-flow.md#what-each-layer-does
 */

import { callerContextOf } from '@infrastructure/http/request';
import { createItemController } from '@infrastructure/surfaces/create-item-controller';
import { noteService } from '../services';

/** GET /notes/:id — a published note for anyone; the owner's own, or any with `display:Note`. */
export const getNote = createItemController({
    entity: 'note',
    notFoundKey: 'notes.not-found',
    fetch: (id, request) => noteService.getById(id, callerContextOf(request))
});
