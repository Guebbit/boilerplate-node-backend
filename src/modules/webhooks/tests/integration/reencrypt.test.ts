/**
 * @module
 * The manifest's `reencrypt` walk: after a webhook-secret key rotation, a ring secret still
 * stamped with the old key's label moves to the new key's and still decrypts under its entry id. Read back raw, below the
 * repository's own decrypt, to see the stamped version.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { callerAs } from '@tests/callers';
import { asSuccess } from '@tests/response';
import { withEnvironmentOverrides } from '@tests/environment';
import { createUser } from '@modules/users/tests/factories';
import { keyVersionOf, parseVersionedKeyRing } from '@infrastructure/security/versioned-secret';
import webhooksModule from '../../module';
import { webhookSubscriptionModel } from '../../model';
import { create as createSubscription } from '../../services/subscriptions';
import { decryptRingSecret } from '../../secrets';

setupTestDb();

/** A deployment mid-rotation: a new key in front, the worker's own test key behind. */
const ROTATED_WEBHOOK_KEY = 'new-webhook-key-material,test-webhook-secret-encryption-key';

/** The label the ring gives the new key. */
const [NEW_KEY] = parseVersionedKeyRing(ROTATED_WEBHOOK_KEY);

describe('webhooks reencrypt', () => {
    it('moves a ring secret to the new key and it still decrypts under its entry id', async () => {
        await createUser();
        // A `*` stream needs every event's read rule, so only an admin gets one.
        asSuccess(
            await createSubscription(
                { url: 'https://example.com/hook', eventTypes: ['*'] },
                { caller: callerAs('admin'), analyticsConsent: false }
            )
        );

        await withEnvironmentOverrides(
            { NODE_WEBHOOK_SECRET_ENCRYPTION_KEY: ROTATED_WEBHOOK_KEY },
            async () => {
                const report = await webhooksModule.reencrypt(false);

                expect(report.rewritten).toBe(1);
                const raw = await webhookSubscriptionModel.collection.findOne({});
                const entry = raw?.secrets[0] as { id: string; ciphertext: string };
                expect(keyVersionOf(entry.ciphertext)).toBe(NEW_KEY.version);
                expect(decryptRingSecret(entry.ciphertext, entry.id)).toMatch(/^whsec_/);
            }
        );
    });
});
