/**
 * @module
 * Controller for `POST /users` — staff create. The update half lives in `update-user.ts`.
 *
 * @see docs/modules/users.md#creating-with-a-role
 */

import type { Request, Response } from 'express';
import { userService } from '../services';
import { EmailTakenError } from '../services/lookups';
import { t } from '@infrastructure/i18n';
import { rejectResponse, createdResponse } from '@infrastructure/http/response';
import { answerAsResource } from '@infrastructure/http/preconditions';
import { rejectDatabaseError } from '@infrastructure/http/errors';
import { parseBody } from '@infrastructure/http/controller';
import { readInput, callerContextOf } from '@infrastructure/http/request';
import { writeWithUploadedImage } from '@infrastructure/http/uploads';
import { CreateUserBody } from '@api/schemas.zod';
import { ERROR_CODES } from '@api/error-codes';
import type { CreateUserRequest, CreateUserRequestMultipart, User } from '@types';
import { wellFormedLocale } from '@infrastructure/http/schemas';

/**
 * POST /users — staff create.
 */
export const createUser = (
    request: Request<
        Record<string, string>,
        unknown,
        | CreateUserRequest
        | CreateUserRequestMultipart
        /**
         * Express 5 leaves `request.body` UNDEFINED when no parser matched the content-type, and
         * multer does not fill it in on a non-multipart body either.
         */
        | undefined
    >,
    response: Response
) => {
    /**
     * The contract's own strict schema, and from here on ONLY its output: an undeclared key is a
     * 422, never a column. `create` writes whatever it is handed, so only the parsed output
     * may reach it: no operator can set `verifiedAt`, `analyticsConsent` or an unencrypted `phone`.
     * `readInput` decodes the booleans a multipart body carries as strings.
     *
     * @see docs/understand/request-input.md#the-rules-behind-the-table
     */
    const body = parseBody(
        CreateUserBody.extend({ locale: wellFormedLocale(CreateUserBody.shape.locale) }),
        readInput(request, { surface: 'create', booleans: ['active'] }),
        response
    );
    // `parseBody` has already answered 422: the close hook deletes the upload.
    if (!body) return;
    const { role, active } = body;

    /**
     * The upload's image fields are server-decided, so they join only after the body was validated
     * (as `null`-only for `imageUrl`); the helper claims the upload when the write succeeds.
     */
    return writeWithUploadedImage(request, undefined, (image) =>
        userService.create({ ...body, role, active, ...image }, callerContextOf(request))
    )
        .then((result) => {
            if (!result.success) {
                rejectResponse(response, result.status, result.errors);
                return;
            }
            /**
             * `toUserContract` picks only the `User` contract's own fields, so the hashed
             * password and tokens on the document never reach `res.json`. The role is read
             * fresh from the membership just written — never off the document, which holds none.
             */
            return userService
                .toUserContract(result.data, callerContextOf(request).caller)
                .then((contract) => {
                    const location = `/users/${contract.id}`;
                    // The new user's real tag, and the resource it belongs to (RFC 9110 §8.8.3).
                    answerAsResource(response, contract, location);
                    createdResponse<User>(response, contract, location);
                });
        })
        .catch((error: unknown) => {
            // The one refusal staff can act on gets its own sentence; status and code stay.
            if (error instanceof EmailTakenError) {
                rejectResponse(response, 409, [
                    { code: ERROR_CODES.CONFLICT, message: t('users.email-already-used') }
                ]);
                return;
            }
            rejectDatabaseError(response, 'createUser', error);
        });
};
