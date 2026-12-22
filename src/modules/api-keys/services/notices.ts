/**
 * @module
 * The mails that tell the people who manage keys what happened to one: its owner left or lost
 * rights (`replace`), or one of them revoked it. Fire-and-forget: the state change already holds,
 * and a queue that is briefly down must not undo it.
 *
 * @see docs/modules/api-keys.md#who-is-told
 */

import { enqueueEmail, type EmailContent } from '@infrastructure/adapters/mailer';
import { getDefaultLocale } from '@infrastructure/i18n';
import { logger } from '@infrastructure/adapters/logger';
import { accessService } from '@modules/access';
import { userService, type StaffContact } from '@modules/users';
import { displayIdOf } from '../credentials';
import { apiKeyReplaceEmail, apiKeyRevokedByManagerEmail, type KeysReplaceReason } from '../emails';
import type { ApiKeyDocument } from '../model';

/** `name (display id)`: how a mail names a key. */
const labelOf = (key: ApiKeyDocument): string => `${key.name} (${displayIdOf(key.publicPrefix)})`;

/**
 * The people who manage this tenant's keys and can act on a notice: members holding
 * `ApiKeyManagement`, narrowed to the ones with an authenticator app armed (their role is withheld
 * without one).
 *
 * @param tenant - the tenant whose key managers are wanted
 */
const keyManagersOf = (tenant: string): Promise<StaffContact[]> =>
    accessService
        .membersHolding(tenant, ['ApiKeyManagement'])
        .then((ids) => userService.staffContacts(ids));

/**
 * Queue one mail per recipient, each in their own language. `enqueueEmail` logs its own failure and
 * never rejects, so there is nothing to catch here.
 */
const send = (
    recipients: readonly StaffContact[],
    build: (locale: string) => EmailContent
): Promise<unknown> =>
    Promise.all(
        recipients.map((recipient) => {
            const mail = build(recipient.locale);
            return enqueueEmail(
                { to: recipient.email, subject: mail.subject },
                mail.template,
                mail.data
            );
        })
    );

/**
 * Ask the key managers to replace `key`, naming why. The owner is left out: they already know.
 * Nobody to tell is a warning that names the key, since nobody else will notice it needs replacing.
 *
 * @param key - the stored key that needs replacing
 * @param reason - what happened to its owner
 */
export const notifyReplace = (key: ApiKeyDocument, reason: KeysReplaceReason): Promise<void> =>
    keyManagersOf(key.tenant)
        .then((managers) => {
            const recipients = managers.filter((manager) => manager.id !== key.createdByUserId);
            if (recipients.length === 0) {
                logger.warn({
                    message: 'No key manager could be told that an API key needs replacing.',
                    apiKeyId: String(key._id),
                    reason
                });
                return undefined;
            }
            return send(recipients, (locale) => apiKeyReplaceEmail(locale, reason, labelOf(key)));
        })
        .then(() => undefined)
        .catch((error: unknown) => {
            logger.warn({
                message: 'Could not tell the key managers that an API key needs replacing.',
                apiKeyId: String(key._id),
                reason,
                error
            });
        });

/**
 * Tell a revoked key's owner (while the account exists) and every key manager that it was revoked
 * and by whom, except the revoker themselves, each once. Fire-and-forget: the revoke already holds.
 *
 * @param key - the stored key that was just revoked
 * @param revokerId - the account of the manager who revoked it
 */
export const notifyRevokedByManager = (key: ApiKeyDocument, revokerId: string): void => {
    void Promise.all([
        userService.getById(revokerId),
        key.createdByUserId ? userService.getById(key.createdByUserId) : undefined,
        keyManagersOf(key.tenant)
    ])
        .then(([revoker, owner, managers]) => {
            const recipients = new Map<string, StaffContact>(
                managers.map((manager) => [manager.id, manager])
            );
            if (owner)
                recipients.set(String(owner._id), {
                    id: String(owner._id),
                    email: owner.email,
                    locale: owner.locale ?? getDefaultLocale()
                });
            recipients.delete(revokerId);

            if (recipients.size === 0) {
                logger.warn({
                    message: 'Nobody could be told that an API key was revoked.',
                    apiKeyId: String(key._id)
                });
                return undefined;
            }
            return send([...recipients.values()], (locale) =>
                apiKeyRevokedByManagerEmail(locale, labelOf(key), revoker?.username ?? '')
            );
        })
        .then(() => undefined)
        .catch((error: unknown) => {
            logger.warn({
                message: 'Could not tell the key managers that an API key was revoked.',
                apiKeyId: String(key._id),
                error
            });
        });
};
