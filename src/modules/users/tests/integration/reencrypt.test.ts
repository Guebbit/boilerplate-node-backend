/**
 * @module
 * The manifest's `reencrypt` walk: after a PII key rotation, a phone still stamped with the old key's label moves to
 * the new key's. Read back raw, below the repository's own decrypt, to see the stamped version.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { callerContextAs } from '@tests/callers';
import { withEnvironmentOverrides } from '@tests/environment';
import { keyVersionOf, parseVersionedKeyRing } from '@infrastructure/security/versioned-secret';
import usersModule from '../../module';
import { userModel } from '../../model';
import { userService } from '../../services';
import { createUser } from '../factories';

setupTestDb();

/** A deployment mid-rotation: a new key in front, the worker's own test key behind. */
const ROTATED_PII_KEY = 'new-pii-key-material,test-pii-encryption-key';

/** The label the ring gives the new key. */
const [NEW_KEY] = parseVersionedKeyRing(ROTATED_PII_KEY);

describe('users reencrypt', () => {
    it('moves a phone to the new key', async () => {
        const user = await createUser();
        await userService.updateById(user.id, { phone: '+1 555 0100' }, callerContextAs('admin'));

        await withEnvironmentOverrides({ NODE_PII_ENCRYPTION_KEY: ROTATED_PII_KEY }, async () => {
            const report = await usersModule.reencrypt(false);

            expect(report.rewritten).toBe(1);
            const raw = await userModel.collection.findOne({ _id: user._id });
            expect(keyVersionOf(raw?.phone as string)).toBe(NEW_KEY.version);
        });
    });

    it('on a dry run, lists a phone the ring cannot open by account, and writes nothing', async () => {
        const user = await createUser();
        await userService.updateById(user.id, { phone: '+1 555 0100' }, callerContextAs('admin'));
        const before = await userModel.collection.findOne({ _id: user._id });

        const readable = await usersModule.reencrypt(true);
        expect(readable.unreadable).toEqual([]);

        await withEnvironmentOverrides(
            { NODE_PII_ENCRYPTION_KEY: 'some-other-key-material' },
            async () => {
                const report = await usersModule.reencrypt(true);

                expect(report.unreadable).toEqual([{ field: 'users.phone', documentId: user.id }]);
                expect(report.rewritten).toBe(0);
            }
        );
        const after = await userModel.collection.findOne({ _id: user._id });
        expect(after?.phone).toBe(before?.phone);
    });
});
