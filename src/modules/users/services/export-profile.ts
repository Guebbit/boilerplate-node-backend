/**
 * @module
 * The `profile` section of the personal-data export: the account as its holder sees it on the
 * account page, plus the date an owner-scheduled deletion falls due and the previous address while
 * it is stored.
 */

import type { AccountExportProfile } from '@types';
import { presentAccount } from '../presenter';
import { userRepository } from '../repository';

/**
 * The account's `profile` section, `null` when its row is gone (`account` then answers 404).
 *
 * Strict where the account pages are quiet: a stored phone that did not come out fails the whole
 * export, so a copy given under GDPR Art. 15 is never silently incomplete. The failure alerts
 * staff (`account.export_failed`).
 *
 * @param userId - the account the export is about
 * @throws {Error} when the account holds a phone no ring key can read
 */
export const exportProfile = (userId: string): Promise<AccountExportProfile | null> =>
    userRepository.findByIdWithEmailsInFlight(userId).then((document) => {
        if (!document) return null;
        const profile = presentAccount(document, null);
        // `presentAccount` leaves an unreadable phone out; a stored phone with none shown is that case.
        if (document.phone !== undefined && profile.phone === undefined)
            throw new Error(
                'The stored phone could not be read, so the export cannot be complete.'
            );
        return {
            ...profile,
            ...(document.purgeAt ? { purgeAt: document.purgeAt.toISOString() } : {}),
            ...(document.previousEmail ? { previousEmail: document.previousEmail } : {})
        };
    });
