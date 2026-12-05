/**
 * @module
 * The manifest's `reencrypt` walk: after a TOTP key rotation, an enrolled secret still stamped
 * with the old key's label moves to the new key's and still decrypts under its method id. The stored value is the ciphertext
 * itself, so its stamped version is read straight off the document.
 */

import { Types } from 'mongoose';
import { setupTestDb } from '@tests/setup-test-db';
import { withEnvironmentOverrides } from '@tests/environment';
import { createUser, userRepository } from '@modules/users/tests/factories';
import { keyVersionOf, parseVersionedKeyRing } from '@infrastructure/security/versioned-secret';
import accountModule from '../../module';
import { encryptTotpSecret, decryptTotpSecret } from '../../two-factor/totp';

setupTestDb();

/** A deployment mid-rotation: a new key in front, the worker's own test key behind. */
const ROTATED_TOTP_KEY = 'new-totp-key-material,test-totp-encryption-key';

/** The label the ring gives the new key. */
const [NEW_KEY] = parseVersionedKeyRing(ROTATED_TOTP_KEY);

/** A user holding an enrolled secret and one a replace is waiting to arm. */
const userWithBothSecrets = async () => {
    const methodId = new Types.ObjectId();
    const pendingId = new Types.ObjectId();
    const user = await createUser({
        twoFactorMethods: [
            {
                _id: methodId,
                method: 'totp',
                enrolledAt: new Date(),
                secret: encryptTotpSecret('JBSWY3DPEHPK3PXP', String(methodId))
            }
        ]
    });
    await userRepository.updateMany(
        { _id: user.id },
        {
            $set: {
                pendingAuthenticator: {
                    _id: pendingId,
                    secret: encryptTotpSecret('KRSXG5CTMVRXEZLU', String(pendingId)),
                    startedAt: new Date()
                }
            }
        }
    );
    return user;
};

describe('account reencrypt', () => {
    it('moves an enrolled secret to the new key and it still decrypts under its method id', async () => {
        const methodId = new Types.ObjectId();
        const user = await createUser({
            twoFactorMethods: [
                {
                    _id: methodId,
                    method: 'totp',
                    enrolledAt: new Date(),
                    secret: encryptTotpSecret('JBSWY3DPEHPK3PXP', String(methodId))
                }
            ]
        });

        await withEnvironmentOverrides({ NODE_TOTP_ENCRYPTION_KEY: ROTATED_TOTP_KEY }, async () => {
            const report = await accountModule.reencrypt(false);

            expect(report.rewritten).toBe(1);
            const stored = await userRepository.findByIdWithCredentials(user.id);
            const secret = stored?.twoFactorMethods?.[0]?.secret ?? '';
            expect(keyVersionOf(secret)).toBe(NEW_KEY.version);
            expect(decryptTotpSecret(secret, String(methodId))).toBe('JBSWY3DPEHPK3PXP');
        });
    });

    it('also moves the secret a replace is waiting to arm, under its own id', async () => {
        const pendingId = new Types.ObjectId();
        const user = await createUser({});
        await userRepository.updateMany(
            { _id: user.id },
            {
                $set: {
                    pendingAuthenticator: {
                        _id: pendingId,
                        secret: encryptTotpSecret('KRSXG5CTMVRXEZLU', String(pendingId)),
                        startedAt: new Date()
                    }
                }
            }
        );

        await withEnvironmentOverrides({ NODE_TOTP_ENCRYPTION_KEY: ROTATED_TOTP_KEY }, async () => {
            const report = await accountModule.reencrypt(false);

            expect(report.rewritten).toBe(1);
            const stored = await userRepository.findByIdWithCredentials(user.id);
            const secret = stored?.pendingAuthenticator?.secret ?? '';
            expect(keyVersionOf(secret)).toBe(NEW_KEY.version);
            expect(decryptTotpSecret(secret, String(pendingId))).toBe('KRSXG5CTMVRXEZLU');
        });
    });

    describe('a dry run', () => {
        it('finds every secret readable under the right ring, and writes nothing', async () => {
            const user = await userWithBothSecrets();
            const before = await userRepository.findByIdWithCredentials(user.id);

            const report = await accountModule.reencrypt(true);

            expect(report.unreadable).toEqual([]);
            expect(report.rewritten).toBe(0);
            const after = await userRepository.findByIdWithCredentials(user.id);
            expect(after?.twoFactorMethods?.[0]?.secret).toBe(
                before?.twoFactorMethods?.[0]?.secret
            );
            expect(after?.pendingAuthenticator?.secret).toBe(before?.pendingAuthenticator?.secret);
        });

        it('lists each secret the ring cannot open by field and account, never its value', async () => {
            const user = await userWithBothSecrets();
            const before = await userRepository.findByIdWithCredentials(user.id);

            await withEnvironmentOverrides(
                { NODE_TOTP_ENCRYPTION_KEY: 'some-other-key-material' },
                async () => {
                    const report = await accountModule.reencrypt(true);

                    expect(report.unreadable).toEqual(
                        expect.arrayContaining([
                            { field: 'users.twoFactorMethods.secret', documentId: user.id },
                            { field: 'users.pendingAuthenticator.secret', documentId: user.id }
                        ])
                    );
                    expect(report.unreadable).toHaveLength(2);
                    expect(report.found['users.twoFactorMethods.secret']).toEqual({ unknown: 1 });
                    expect(JSON.stringify(report)).not.toContain(
                        before?.twoFactorMethods?.[0]?.secret ?? 'missing'
                    );
                    expect(report.rewritten).toBe(0);
                }
            );
        });
    });
});
