/**
 * @module
 * In any module: an action controller stays thin — check the id, call the service, answer. The
 * rule it enforces lives in the service. Here: the three lifecycle doors,
 * `POST /notes/:id/publish|archive|unarchive`. They differ only in the service function, so
 * one factory builds all three and each keeps its own handler name for logs.
 *
 * Delete it if: the module has no action doors.
 *
 * @see docs/understand/request-flow.md#what-each-layer-does
 */

import type { Request, Response } from 'express';
import type { CallerContext } from '@types';
import { successResponse } from '@infrastructure/http/response';
import { answerAsResource } from '@infrastructure/http/preconditions';
import { callerContextOf } from '@infrastructure/http/request';
import { requireId } from '@infrastructure/http/ids';
import { catchAs, namedHandler, refused } from '@infrastructure/http/controller';
import { noteService } from '../services';

/** The service function behind one door. */
type EventDoor = (id: string, context: CallerContext) => ReturnType<typeof noteService.publishById>;

/**
 * Build the handler for one lifecycle door.
 * @param operation - the handler's name, which the logs and metrics carry
 * @param door - the service function that applies the event
 */
const eventHandler = (operation: string, door: EventDoor) =>
    namedHandler(operation, (request: Request<{ id?: string }>, response: Response) => {
        const id = requireId(request, response, { notFound: 'notes.not-found' });
        if (!id) return Promise.resolve();

        return door(id, callerContextOf(request))
            .then((result) => {
                if (refused(response, result)) return;
                // The note's new tag, and the resource it belongs to (RFC 9110 §8.8.3).
                answerAsResource(response, result.data, `/notes/${id}`);
                successResponse(response, result.data, 200);
            })
            .catch(catchAs(response, operation));
    });

/** POST /notes/:id/publish — publish a draft the caller may edit. */
export const postNotePublish = eventHandler('postNotePublish', noteService.publishById);

/** POST /notes/:id/archive — archive a draft or published note the caller may edit. */
export const postNoteArchive = eventHandler('postNoteArchive', noteService.archiveById);

/** POST /notes/:id/unarchive — return an archived note the caller may edit to draft. */
export const postNoteUnarchive = eventHandler('postNoteUnarchive', noteService.unarchiveById);
