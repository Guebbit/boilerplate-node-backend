/**
 * @module
 * The user's ask: after a scheduled self-deletion has run, no collection still names the account except the ones the law lets the app keep.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { registerModules } from '@kernel/registry';
import { resetDomainEvents } from '@kernel/events';
import { sessionCallerContext, TEST_TENANT_ID } from '@tests/callers';
import { collectionsNaming, KEPT_BY_LAW } from '@tests/erasure-sweep';
import accessModule from '@modules/access/module';
import accountModule from '@modules/account/module';
import apiKeysModule from '@modules/api-keys/module';
import personalTokensModule from '@modules/personal-tokens/module';
import noteModule from '@modules/notes/module';
import localesModule from '@modules/locales/module';
import usersModule from '@modules/users/module';
import webhooksModule from '@modules/webhooks/module';
import { TranslationOrigin } from '@types';
import { createUser, userRepository } from '@modules/users/tests/factories';
import { accountService } from '@modules/account/services';
import { plantSession, plantToken } from '@modules/account/tests/factories';
import { createNote } from '@modules/notes/tests/factories';
import { personalTokenFor } from '@modules/personal-tokens/tests/factories';
import { webhookSubscriptionRepository } from '@modules/webhooks/repository';
import { mintRingSecret } from '@modules/webhooks/secrets';
import { mint } from '@modules/api-keys/services/api-keys';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { permissionsOfRole } from '@kernel/permissions';
import { translationRepository } from '@modules/locales/repository';

setupTestDb();

beforeEach(() => {
    registerModules([
        accountModule,
        usersModule,
        webhooksModule,
        localesModule,
        noteModule,
        accessModule,
        apiKeysModule,
        personalTokensModule
    ]);
});

afterEach(() => resetDomainEvents());

describe('a scheduled self-deletion that has run', () => {
    it('leaves no collection naming the account, except the ones the law keeps', async () => {
        const email = 'full-life@example.com';
        const user = await createUser({ email, verifiedAt: new Date() }, 'support');
        await plantSession(user.id, 'a-session');
        await plantToken(user.id, 'password', 'a-reset-link');
        const note = await createNote({ userId: user.id });
        await mint(
            {
                name: 'ci',
                permissions: ['read:WebhookSubscription'],
                expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString()
            },
            {
                caller: {
                    id: user.id,
                    tenantId: DEPLOYMENT_TENANT_ID,
                    scope: 'tenant',
                    permissions: permissionsOfRole('admin'),
                    unrestricted: false,
                    system: false
                },
                analyticsConsent: false,
                sessionEpoch: 0
            }
        );
        await personalTokenFor(user.id, ['read:Locale']);
        await webhookSubscriptionRepository.create({
            tenant: TEST_TENANT_ID,
            url: 'https://hooks.example.com/full-life',
            eventTypes: ['*'],
            ownerUserId: user.id,
            secrets: [mintRingSecret().entry]
        });
        await translationRepository.upsertEntityLocale(
            'note',
            String(note._id),
            'en',
            { title: 'Sample' },
            TranslationOrigin.human,
            user.id,
            undefined
        );
        // The owner's own text in another language, no staff pointer: the note's id alone names it.
        await translationRepository.upsertEntityLocale(
            'note',
            String(note._id),
            'it',
            { title: 'Esempio' },
            TranslationOrigin.human,
            undefined,
            undefined
        );
        /**
         * The seeds landed: every home below names the account before the purge, so an empty
         * answer afterwards means the cascade worked, not that nothing was ever written.
         */
        expect(await collectionsNaming([user.id.toLowerCase(), email])).toEqual(
            expect.arrayContaining([
                'apikeys',
                'notes',
                'personaltokens',
                'memberships',
                'sessions',
                'translations',
                'verificationtokens',
                'webhooksubscriptions'
            ])
        );
        const loaded = await userRepository.findById(user.id);
        await accountService.scheduleAccountDeletion(loaded!, sessionCallerContext);
        // The app clock reaches the date: the grace is the only thing that decides when.
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { purgeAt: new Date(Date.now() - 1000) } }
        );

        const purged = await accountService.purgeScheduledDeletions();

        expect(purged.purged).toBe(1);
        expect(await userRepository.findById(user.id)).toBeNull();
        const named = await collectionsNaming([user.id.toLowerCase(), email, String(note._id)]);
        expect(named.filter((name) => !(name in KEPT_BY_LAW))).toEqual([]);
    });
});
