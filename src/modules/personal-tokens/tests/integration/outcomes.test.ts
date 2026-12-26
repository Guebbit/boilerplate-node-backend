/**
 * @module
 * What the token service audits, mails and counts, at the service door: the audit rows with their
 * actors, the mails, the cap on live tokens and the staff list's status. The mounted chain is
 * `personal-tokens.test.ts`; these pin the outcomes that need a recorded port to be seen.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { TEST_TENANT_ID } from '@tests/callers';
import type { TenantCallerContext } from '@types';
import { userRepository } from '@modules/users/tests/factories';
import { resetDomainEvents } from '@kernel/events';
import { registerModules } from '@kernel/registry';
import { DAY_MS } from '@domain-primitives/time';
import * as auditPort from '@infrastructure/observability/audit';
import { eventually } from '@tests/eventually';
import { gated } from '@tests/gate';
import {
    create,
    listAll,
    revokeAllMadeBy,
    revokeAny,
    revokeOwn
} from '../../services/personal-tokens';
import { personalTokensAuditActions } from '../../audit';
import { personalTokenRepository } from '../../repository';
import { personalTokenModel } from '../../model';
import { fillLiveTokens } from '../factories';
import { enabledModules } from '../../../../modules';

/** Every mail queued, newest last — `mock*` so the hoisted `jest.mock` may close over it. */
const mockOutbox: { to?: string; template: string; data: Record<string, unknown> }[] = [];

jest.mock('@infrastructure/adapters/mailer', () => ({
    ...jest.requireActual<typeof import('@infrastructure/adapters/mailer')>(
        '@infrastructure/adapters/mailer'
    ),
    enqueueEmail: jest.fn(
        (envelope: { to?: string }, template: string, data: Record<string, unknown> = {}) => {
            mockOutbox.push({ to: envelope.to, template, data });
            return Promise.resolve();
        }
    )
}));

/* Replaced, not spied on — `recordAudit` closes over its own module's `emitAuditEvent`. */
jest.mock('@infrastructure/observability/audit', () =>
    jest.requireActual<typeof import('@tests/ports')>('@tests/ports').auditPortMock()
);

/** The audit port's emitter, typed so the cases can read its calls. */
const mockEmitAuditEvent = auditPort.emitAuditEvent as jest.MockedFunction<
    typeof auditPort.emitAuditEvent
>;

setupTestDb();

beforeEach(() => {
    mockOutbox.length = 0;
    mockEmitAuditEvent.mockClear();
    resetDomainEvents();
    registerModules(enabledModules);
});

/** A persisted user. */
const createRealUser = (id: string) =>
    userRepository.create({ email: `${id}@example.com`, username: id });

/** The context of one real user holding `permissions`. */
const contextFor = (
    userId: string,
    permissions: readonly string[] = ['read:Locale'],
    sessionEpoch = 0
): TenantCallerContext => ({
    caller: {
        id: userId,
        tenantId: TEST_TENANT_ID,
        scope: 'tenant',
        permissions,
        unrestricted: false,
        system: false
    },
    analyticsConsent: false,
    sessionEpoch
});

/** A week out, as `create` accepts it. */
const IN_A_WEEK = () => new Date(Date.now() + 7 * DAY_MS).toISOString();

/** Make a token as `context`, or fail loudly. */
const makeToken = async (context: TenantCallerContext, name = 'script') => {
    const made = await create(
        { name, permissions: ['read:Locale'], expiresAt: IN_A_WEEK() },
        context
    );
    if (!made.data) throw new Error('setup failed: create was refused');
    return made.data;
};

/** The audit events recorded under one action. */
const auditedAs = (action: string) =>
    mockEmitAuditEvent.mock.calls
        .map(([event]) => event)
        .filter((event) => event.action === action);

describe('making a token', () => {
    it('audits it under the owner, naming the token and the rules it holds', async () => {
        const owner = await createRealUser('maker');

        const made = await makeToken(contextFor(owner.id));

        expect(auditedAs(personalTokensAuditActions.AUTH_PERSONAL_TOKEN_CREATED)).toEqual([
            expect.objectContaining({
                actorUserId: owner.id,
                outcome: 'success',
                targetId: made.id,
                metadata: { permissions: ['read:Locale'] }
            })
        ]);
    });

    it('mails the owner at their own address', async () => {
        const owner = await createRealUser('mailed');

        await makeToken(contextFor(owner.id));
        await eventually(() => mockOutbox.length > 0);

        expect(mockOutbox).toEqual([
            expect.objectContaining({
                to: 'mailed@example.com',
                template: 'personal-tokens.created'
            })
        ]);
    });

    it('is not blocked by fifty tokens that have already expired, and is at fifty live ones', async () => {
        const owner = await createRealUser('capped');
        const expired = Array.from({ length: 50 }, (_unused, index) => ({
            tenant: TEST_TENANT_ID,
            userId: owner.id,
            name: `old ${index}`,
            publicPrefix: `old${String(index).padStart(5, '0')}`,
            hash: 'hash',
            permissions: ['read:Locale'],
            sessionEpoch: 0,
            expiresAt: new Date(Date.now() - DAY_MS)
        }));
        await Promise.all(expired.map((row) => personalTokenRepository.create(row)));

        const afterExpired = await create(
            { name: 'fresh', permissions: ['read:Locale'], expiresAt: IN_A_WEEK() },
            contextFor(owner.id)
        );
        expect(afterExpired.success).toBe(true);

        await Promise.all(
            expired.slice(1).map((row, index) =>
                personalTokenRepository.create({
                    ...row,
                    publicPrefix: `liv${String(index).padStart(5, '0')}`,
                    expiresAt: new Date(Date.now() + DAY_MS)
                })
            )
        );
        const atTheCap = await create(
            { name: 'one too many', permissions: ['read:Locale'], expiresAt: IN_A_WEEK() },
            contextFor(owner.id)
        );

        expect(atTheCap).toMatchObject({ success: false, status: 409 });
    });
});

describe('two requests for the last place, both stored before either is counted again', () => {
    it('never keeps more than fifty, and a refused one leaves no secret, audit row or mail', async () => {
        const owner = await createRealUser('doubled');
        await fillLiveTokens(owner.id, 49);
        const realCreate = personalTokenRepository.create;
        const firstBefore = gated();
        const firstAfter = gated();
        const secondAfter = gated();
        jest.spyOn(personalTokenRepository, 'create')
            .mockImplementationOnce(firstBefore.before(firstAfter.after(realCreate)))
            .mockImplementationOnce(secondAfter.after(realCreate));
        const ask = (name: string) =>
            create(
                { name, permissions: ['read:Locale'], expiresAt: IN_A_WEEK() },
                contextFor(owner.id)
            );

        // Both pass the first count at 49: the first is not stored until the second is.
        const first = ask('first');
        await firstBefore.reached;
        const second = ask('second');
        await secondAfter.reached;
        firstBefore.release();
        await firstAfter.reached;
        firstAfter.release();
        secondAfter.release();
        const answers = await Promise.all([first, second]);

        const made = answers.filter((answer) => answer.success);
        const refused = answers.filter((answer) => !answer.success);
        expect(refused.length).toBeGreaterThan(0);
        for (const answer of refused) {
            expect(answer).toMatchObject({
                status: 409,
                data: undefined,
                errors: [expect.objectContaining({ code: 'PERSONAL_TOKEN_LIMIT_REACHED' })]
            });
        }
        expect(await personalTokenRepository.countLiveByOwner(owner.id)).toBe(49 + made.length);
        expect(made.length).toBeLessThanOrEqual(1);
        expect(auditedAs(personalTokensAuditActions.AUTH_PERSONAL_TOKEN_CREATED)).toHaveLength(
            made.length
        );
        // The creation mail is detached: wait for the winner's, then give a refused one's its time.
        await eventually(() => mockOutbox.length >= made.length);
        await new Promise((resolve) => {
            setTimeout(resolve, 100);
        });
        expect(mockOutbox).toHaveLength(made.length);
    });
});

describe('a password change that lands while the token is being made', () => {
    it('leaves no token, no creation mail and no audit row', async () => {
        const owner = await createRealUser('racer');
        const realCreate = personalTokenRepository.create;
        // The epoch moves after `getAuth` let the request in and before the row is written.
        jest.spyOn(personalTokenRepository, 'create').mockImplementationOnce((...args) =>
            userRepository.bumpSessionEpoch(owner.id, new Date()).then(() => realCreate(...args))
        );

        const answer = await create(
            { name: 'raced', permissions: ['read:Locale'], expiresAt: IN_A_WEEK() },
            contextFor(owner.id)
        );

        expect(answer).toMatchObject({ success: false, status: 401 });
        expect(await personalTokenRepository.countLiveByOwner(owner.id)).toBe(0);
        expect(auditedAs(personalTokensAuditActions.AUTH_PERSONAL_TOKEN_CREATED)).toEqual([]);
        // The creation mail is detached: give it the time it would need before saying none left.
        await new Promise((resolve) => {
            setTimeout(resolve, 100);
        });
        expect(mockOutbox).toEqual([]);
    });

    it('still makes the token when the epoch moved before the session was proved', async () => {
        const owner = await createRealUser('later');
        const epoch = await userRepository.bumpSessionEpoch(
            owner.id,
            new Date(Date.now() - 60_000)
        );

        const answer = await create(
            { name: 'after', permissions: ['read:Locale'], expiresAt: IN_A_WEEK() },
            contextFor(owner.id, ['read:Locale'], epoch?.getTime())
        );

        expect(answer).toMatchObject({ success: true, status: 201 });
    });
});

describe.each(['password-change', 'logout-all'] as const)(
    'the wholesale revoke after a %s whose moment was stored before the token was made',
    (reason) => {
        it('takes a token an ended session made, and spares one a new login made, on a redelivery too', async () => {
            const owner = await createRealUser(`late-${reason}`);
            // The moment is taken FIRST: the ended session's token is created after it (a later
            // `createdAt`) yet on the old epoch, and only the epoch rule can still revoke it.
            const endedAt = new Date();
            const old = await create(
                { name: 'old session', permissions: ['read:Locale'], expiresAt: IN_A_WEEK() },
                contextFor(owner.id)
            );
            await userRepository.bumpSessionEpoch(owner.id, endedAt);
            const fresh = await create(
                { name: 'new login', permissions: ['read:Locale'], expiresAt: IN_A_WEEK() },
                contextFor(owner.id, ['read:Locale'], endedAt.getTime())
            );
            if (!old.data || !fresh.data) throw new Error('setup failed: create was refused');

            await revokeAllMadeBy(owner.id, reason, endedAt);
            await revokeAllMadeBy(owner.id, reason, endedAt);

            const oldRow = await personalTokenRepository.findAnyByPrefix(old.data.publicPrefix);
            const freshRow = await personalTokenRepository.findAnyByPrefix(fresh.data.publicPrefix);
            expect(oldRow?.createdAt.getTime()).toBeGreaterThanOrEqual(endedAt.getTime());
            expect(oldRow?.revokedAt).toBeInstanceOf(Date);
            expect(freshRow?.revokedAt).toBeUndefined();
        });

        it('takes a token that carries no epoch', async () => {
            const owner = await createRealUser(`unmarked-${reason}`);
            const made = await makeToken(contextFor(owner.id));
            await personalTokenModel.updateOne(
                { publicPrefix: made.publicPrefix },
                { $unset: { sessionEpoch: '' } }
            );

            await revokeAllMadeBy(owner.id, reason, new Date());

            const row = await personalTokenRepository.findAnyByPrefix(made.publicPrefix);
            expect(row?.revokedAt).toBeInstanceOf(Date);
        });
    }
);

describe('revoking', () => {
    it('audits an own revoke under the owner, once, and a repeat adds nothing', async () => {
        const owner = await createRealUser('revoker');
        const context = contextFor(owner.id);
        const made = await makeToken(context);

        await revokeOwn(made.id, context);
        await revokeOwn(made.id, context);

        expect(auditedAs(personalTokensAuditActions.AUTH_PERSONAL_TOKEN_REVOKED)).toEqual([
            expect.objectContaining({
                actorUserId: owner.id,
                outcome: 'success',
                targetId: made.id,
                metadata: { credential: `pat_${made.publicPrefix}` }
            })
        ]);
    });

    it('audits a staff revoke under the staff member, and tells the owner who did it', async () => {
        const owner = await createRealUser('victim');
        const staff = await createRealUser('moderator-ann');
        const made = await makeToken(contextFor(owner.id));
        // The creation mail is detached: let it land, so it is not taken for the staff one.
        await eventually(() => mockOutbox.length > 0);
        mockOutbox.length = 0;

        await revokeAny(made.id, contextFor(staff.id, ['deleteAll:PersonalToken']));
        await eventually(() => mockOutbox.length > 0);

        expect(auditedAs(personalTokensAuditActions.ADMIN_PERSONAL_TOKEN_REVOKED)).toEqual([
            expect.objectContaining({ actorUserId: staff.id, targetId: made.id })
        ]);
        expect(mockOutbox).toEqual([
            expect.objectContaining({
                to: 'victim@example.com',
                template: 'personal-tokens.revoked-by-staff'
            })
        ]);
    });

    it('audits a wholesale revoke as the system’s act, with the count and the reason', async () => {
        const owner = await createRealUser('compromised');
        const context = contextFor(owner.id);
        await makeToken(context, 'first');
        await makeToken(context, 'second');

        await revokeAllMadeBy(owner.id, 'password-change', new Date(Date.now() + 60_000));

        expect(
            auditedAs(personalTokensAuditActions.SYSTEM_PERSONAL_TOKENS_REVOKED_ON_COMPROMISE)
        ).toEqual([
            expect.objectContaining({
                actorUserId: 'system',
                outcome: 'success',
                targetType: 'user',
                targetId: owner.id,
                metadata: { count: 2, reason: 'password-change' }
            })
        ]);
    });
});

describe('the staff list', () => {
    it('says suspended for a token whose owner is banned', async () => {
        const owner = await createRealUser('banned-owner');
        const staff = await createRealUser('lister');
        await makeToken(contextFor(owner.id));
        await userRepository.updateMany({ _id: owner.id }, { $set: { active: false } });

        const listed = await listAll(contextFor(staff.id, ['readAll:PersonalToken']), {});

        expect(listed.items).toEqual([
            expect.objectContaining({
                status: 'suspended',
                owner: expect.objectContaining({ id: owner.id })
            })
        ]);
    });
});
