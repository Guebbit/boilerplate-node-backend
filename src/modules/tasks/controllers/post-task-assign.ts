/**
 * @module
 * `POST /tasks/:id/assign` (take or assign).
 *
 * @see docs/modules/tasks.md#the-story
 */

import type { Request, Response } from 'express';
import { AssignTaskBody } from '@api/schemas.zod';
import type { AssignTaskRequest, Task } from '@types';
import { successResponse } from '@infrastructure/http/response';
import { callerContextOf } from '@infrastructure/http/request';
import { catchAs, parseBody, refused } from '@infrastructure/http/controller';
import { requireId } from '@infrastructure/http/ids';
import { taskService } from '../services';

/** POST /tasks/:id/assign (staff) — hand the task to one person; taking it is assigning yourself. */
export const postTaskAssign = (
    request: Request<{ id: string }, unknown, AssignTaskRequest>,
    response: Response
) => {
    const id = requireId(request, response, { notFound: 'generic.error-item-gone' });
    if (!id) return Promise.resolve();
    const body = parseBody(AssignTaskBody, request.body, response);
    if (!body) return Promise.resolve();

    // The stored spelling: the repeat and self checks compare this text with stored ids.
    return taskService
        .assign(id, body.userId.toLowerCase(), callerContextOf(request))
        .then((result) => {
            if (refused(response, result)) return;
            successResponse<Task>(response, result.data, 200);
        })
        .catch(catchAs(response, 'postTaskAssign'));
};
