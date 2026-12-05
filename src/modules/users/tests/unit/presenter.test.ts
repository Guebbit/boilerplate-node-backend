/**
 * @module
 * The presenter's phone read: a stored phone that cannot be decrypted is left out of the account
 * view, logged without its value, and counted, instead of failing every account page.
 */

import { logger } from '@infrastructure/adapters/logger';
import { encryptPii } from '@infrastructure/security/pii-encryption';
import { phoneAad, userModel, type UserDocument } from '../../model';
import { presentAccount } from '../../presenter';
import { usersPhoneUnreadableTotal } from '../../metrics';

/** The account every case reads: id `u1`'s hex form, so the phone's binding is known. */
const ID = '507f1f77bcf86cd799439011';

/** An unsaved account document with the given stored phone. */
const accountWith = (phone: string | undefined): UserDocument =>
    new userModel({ _id: ID, email: 'ada@example.com', username: 'ada', phone });

/** How many unreadable phones the counter has seen so far. */
const unreadableCount = (): Promise<number> =>
    usersPhoneUnreadableTotal.get().then(({ values }) => values[0]?.value ?? 0);

describe('presentAccount, the phone', () => {
    it('shows a readable phone in plain text', () => {
        const stored = encryptPii('+39 333 1234567', phoneAad(ID));

        expect(presentAccount(accountWith(stored), null).phone).toBe('+39 333 1234567');
    });

    it('leaves an unreadable phone out, logs the account but not the value, and counts it', async () => {
        const warn = jest.spyOn(logger, 'warn').mockReturnValue(undefined);
        const before = await unreadableCount();
        // Sealed for another account: the id bound into it does not match.
        const stored = encryptPii('+39 333 1234567', phoneAad('another'));

        const account = presentAccount(accountWith(stored), null);

        expect(account).not.toHaveProperty('phone');
        expect(account.email).toBe('ada@example.com');
        expect(await unreadableCount()).toBe(before + 1);
        expect(warn).toHaveBeenCalledWith(expect.objectContaining({ userId: ID }));
        expect(JSON.stringify(warn.mock.calls)).not.toContain(stored);
        warn.mockRestore();
    });

    it('says nothing, and counts nothing, for an account with no phone', async () => {
        const before = await unreadableCount();

        expect(presentAccount(accountWith(undefined), null)).not.toHaveProperty('phone');
        expect(await unreadableCount()).toBe(before);
    });
});
