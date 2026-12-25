/**
 * @module
 * What happens to a key when its owner's account changes. A key outlives them: it keeps its fixed
 * rules and keeps working (a ban aside), and the people who manage keys are mailed to replace it.
 * Fed by the `users` events `module.ts` subscribes to; each runs from the outbox, so a duplicate
 * delivery costs a duplicate mail.
 *
 * @see docs/modules/api-keys.md#events-it-listens-to
 */

import { heldRules } from '@kernel/ability';
import { assembleCaller, isRuleId, keysInScope, audienceOf } from '@kernel/permissions';
import { accessService } from '@modules/access';
import { userService, type UserDocument } from '@modules/users';
import { apiKeyRepository } from '../repository';
import type { ApiKeyDocument } from '../model';
import type { KeysReplaceReason } from '../emails';
import { notifyReplace } from './notices';

/**
 * Every live key the account created gets a replace notice with this reason.
 *
 * @param userId - the account that created the keys
 * @param reason - what happened to the account
 */
export const ownerLeft = (userId: string, reason: KeysReplaceReason): Promise<void> =>
    apiKeyRepository
        .findActiveByOwner(userId)
        .then((live) => Promise.all(live.map((key) => notifyReplace(key, reason))))
        .then(() => undefined);

/**
 * The literal rules a person holds in a tenant, by the check creation makes: their role's rules
 * plus their audience's, the authenticator app ignored.
 *
 * @param owner - the account
 * @param tenant - the tenant the role is read in
 */
const rulesHeldBy = (owner: UserDocument, tenant: string): Promise<ReadonlySet<string>> =>
    accessService
        .rolesOf(String(owner._id), tenant)
        .then(({ tenant: role }) =>
            heldRules(
                assembleCaller(
                    String(owner._id),
                    { scope: 'tenant', tenantId: tenant },
                    keysInScope(role, 'tenant', audienceOf({ verified: Boolean(owner.verifiedAt) }))
                )
            )
        );

/** Does the key carry a rule its owner no longer holds? */
const outgrowsItsOwner = (key: ApiKeyDocument, held: ReadonlySet<string>): boolean =>
    key.permissions.some((rule) => isRuleId(rule) && !held.has(rule));

/**
 * The owner's role changed: a replace notice for each live key holding a rule they no longer hold.
 * A change that keeps every rule of a key mails nothing for it.
 *
 * @param userId - the account whose role changed
 */
export const ownerRoleChanged = (userId: string): Promise<void> =>
    Promise.all([userService.getById(userId), apiKeyRepository.findActiveByOwner(userId)]).then(
        ([owner, live]) => {
            if (!owner) return undefined;

            return Promise.all(
                [...new Set(live.map((key) => key.tenant))].map((tenant) =>
                    rulesHeldBy(owner, tenant).then((held) =>
                        Promise.all(
                            live
                                .filter(
                                    (key) => key.tenant === tenant && outgrowsItsOwner(key, held)
                                )
                                .map((key) => notifyReplace(key, 'owner-demoted'))
                        )
                    )
                )
            ).then(() => undefined);
        }
    );
