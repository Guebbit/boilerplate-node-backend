/**
 * @module
 * Admin-side user creation: the owner-chosen password, the role grant, the audit trail.
 */

import { randomBytes } from 'node:crypto';
import {
    generateSuccess,
    type ResponseSuccess,
    type ResponseReject
} from '@infrastructure/http/response';
import { announceInTransaction } from '@kernel/outbox';
import { emitAnalyticsEvent, buildAnalyticsBase } from '@infrastructure/observability/analytics';
import { recordAudit } from '@infrastructure/observability/audit';
import type { CallerContext, CreateUserRequest, WithServerImage } from '@types';
import { accessService } from '@modules/access';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import type { UserDocument } from '../model';
import { userRepository } from '../repository';
import { usersAnalyticsEvents } from '../analytics';
import { usersAuditActions } from '../audit';
import { USER_SETUP_REQUESTED } from '../events';
import { enqueueIfPending } from './image';
import { refuseTakenEmail } from './lookups';
import { normalizeEmail } from '@infrastructure/persistence/normalize-email';
import { roleRefusalReject } from './role-refusal';

/**
 * Create a new user document — no email confirmation step; that self-service path is
 * `accountService.signup`.
 *
 * - `verifiedAt`: hardcoded `now` — an operator typing the address in IS the vouching.
 * - Password: never supplied. A credential is its owner's alone, so the account starts with a
 *   random value nobody is told, and `USER_SETUP_REQUESTED` (on the outbox, in the same
 *   transaction as the account) mails the owner a link to choose
 *   their own (`POST /account/password/reset/confirm`).
 * - Typed off `CreateUserRequest`, so a new contract field reaches the write.
 * - No `role` means a plain customer: the account holds no staff role and is a `customer` because
 *   `verifiedAt` is set, which nothing has to grant.
 * - The account and its role grant (when there is one) are ONE transaction, the grant checked (and
 *   a refusal audited) before any write.
 * - Returns a result envelope, same protocol `update` follows.
 *
 * @see docs/modules/users.md#creating-with-a-role
 */
export const create = (
    data: WithServerImage<CreateUserRequest>,
    context: CallerContext
): Promise<ResponseSuccess<UserDocument> | ResponseReject> => {
    /**
     * 32 random bytes as hex, same size as an `account` reset token: unguessable and
     * never surfaced anywhere, so "unusable until the owner sets one" is enforced by nobody
     * knowing it.
     */
    const password = randomBytes(32).toString('hex');
    const { role } = data;

    /**
     * Checked, and a refusal audited, BEFORE anything is written: an escalation attempt
     * must leave its row without ever having made a user.
     */
    const refusal =
        role === undefined
            ? undefined
            : accessService.grantRefusalAudited(
                  'tenant',
                  role,
                  context.caller.permissions,
                  context
              );
    if (refusal) return Promise.resolve(roleRefusalReject(refusal));

    return Promise.resolve()
        .then(() =>
            /**
             * The account, its membership and the setup-mail event commit together or not at
             * all: a failure between them leaves nothing behind to undo, so no compensating
             * delete (which could itself fail) is needed, and a refused grant leaves no event.
             * https://www.mongodb.com/docs/manual/core/transactions/
             */
            announceInTransaction(
                (session) =>
                    // A duplicate key covers current addresses; an address reserved for an undo has none.
                    refuseTakenEmail(normalizeEmail(data.email), session)
                        .then(() =>
                            userRepository.create(
                                {
                                    verifiedAt: new Date(),
                                    ...data,
                                    /** `null` means no image: mapped to `undefined`, stored as absent. */
                                    imageUrl: data.imageUrl ?? undefined,
                                    password
                                },
                                session
                            )
                        )
                        // The membership is the ONLY grant — there is no column beside it.
                        .then((user) =>
                            role === undefined
                                ? user
                                : accessService
                                      .assignRole(
                                          String(user._id),
                                          DEPLOYMENT_TENANT_ID,
                                          'tenant',
                                          role,
                                          context.caller.permissions,
                                          context,
                                          session
                                      )
                                      .then(() => user)
                        ),
                (user) => ({
                    name: USER_SETUP_REQUESTED,
                    payload: { userId: String(user._id) },
                    aggregateId: String(user._id)
                })
            )
        )
        .then((user) => {
            // Only now that the transaction has committed is the grant true to audit.
            if (role !== undefined)
                accessService.auditRoleAssigned(
                    context,
                    String(user._id),
                    role,
                    DEPLOYMENT_TENANT_ID,
                    'tenant'
                );
            return user;
        })
        .then((user) => {
            recordAudit(context, {
                action: usersAuditActions.ADMIN_USER_CREATED,
                outcome: 'success',
                targetType: 'user',
                targetId: String(user._id)
            });
            emitAnalyticsEvent({
                ...buildAnalyticsBase(context),
                /**
                 * No target id: the event is the admin's, gated by the admin's consent. A
                 * pseudonymous id is personal data and consent is the data subject's own.
                 */
                event: usersAnalyticsEvents.USER_CREATED,
                properties: { admin_created: true }
            });

            return enqueueIfPending(user);
        })
        .then((user) => generateSuccess(user, 201));
};
