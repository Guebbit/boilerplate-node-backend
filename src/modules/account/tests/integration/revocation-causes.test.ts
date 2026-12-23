/**
 * @module
 * Every revocation cause against the real doors: one trigger per cause, and what the cause must do
 * is written out here, not read from `REVOCATION`, so a wrong row in the table fails.
 * `pending` purges links, `announce` writes the outbox row, `callerKeeps` leaves the caller one
 * live session. A cause added to the table without a row here does not compile.
 */

import { api, authenticateAs } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { codeFor } from '@tests/totp';
import { cookieHeader } from '@tests/cookies';
import { outboxEventModel, settleOutboxNudges } from '@kernel/outbox';
import {
    createUser,
    userRepository,
    PLAIN_PASSWORD,
    REPLACEMENT_PASSWORD
} from '@modules/users/tests/factories';
import type { RevocationCause } from '../../domain/revocation';
import { rotateRefreshToken, startSession, TokenReuseError } from '../../session/jwt';
import { plantToken, sessionRowsOf, tokenTypesOf } from '../factories';

setupTestDb();

beforeEach(() => {
    setEnvironment({
        NODE_MAIL_TRANSPORT: 'outbox',
        NODE_TOKEN_ROTATION_GRACE_MS: '1',
        NODE_TOKEN_REUSE_WINDOW_MS: '600000'
    });
});

/** One second and a little, so tokens already minted fall before an epoch set now. */
const PAST_THE_SECOND_MS = 1100;

/** Sleeps `ms`. */
const sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => {
        setTimeout(resolve, ms);
    });

/** The two session modes a deployment may run. */
const MODES = ['jwt', 'cookie'] as const;

/** The mode the running case signs in under; set by the `describe.each` below. */
let sessionMode: (typeof MODES)[number] = 'jwt';

/**
 * A login: a bearer for the session, and in `jwt` mode the refresh cookie as a `Cookie` header.
 * `cookie` mode signs in as a bearer client, which is the shape that holds one session per device.
 */
const loginAs = async (email: string) => {
    const response = await api()
        .post('/account/login')
        .send({
            email,
            password: PLAIN_PASSWORD,
            ...(sessionMode === 'cookie' && { transport: 'bearer' })
        });
    const credential = (response.body.token ?? response.body.sessionToken) as string;
    return {
        bearer: `Bearer ${credential}`,
        cookie: sessionMode === 'jwt' ? cookieHeader(response, '__Host-session') : ''
    };
};

/** What a trigger leaves for the assertions: whose account, the other device, and the cause itself. */
interface Scenario {
    /** The account whose sessions are revoked. */
    userId: string;
    /** A bearer from another device, signed in before the cause fires. */
    victim: string;
    /** Fires the cause through its real door. */
    fire: () => Promise<void>;
}

/** Builds a scenario, with a pending link planted so `pending` has something to purge. */
type Trigger = () => Promise<Scenario>;

/** A verified account with a victim device and a pending verification link. */
const accountWithVictim = async (email: string) => {
    const user = await createUser({ verifiedAt: new Date(), email });
    await plantToken(user.id, 'verify', 'pending-verify', { ttlMs: 3_600_000 });
    return { user, victim: await loginAs(user.email) };
};

/** password-change: the real door. */
const viaPasswordChange: Trigger = async () => {
    const { user, victim } = await accountWithVictim('change@example.com');
    const caller = await loginAs(user.email);
    return {
        userId: user.id,
        victim: victim.bearer,
        fire: () =>
            api()
                .post('/account/password')
                .set('Authorization', caller.bearer)
                .set('Cookie', caller.cookie)
                .send({
                    currentPassword: PLAIN_PASSWORD,
                    password: REPLACEMENT_PASSWORD,
                    passwordConfirm: REPLACEMENT_PASSWORD
                })
                .then(() => undefined)
    };
};

/** password-reset: the real door. */
const viaPasswordReset: Trigger = async () => {
    const { user, victim } = await accountWithVictim('reset@example.com');
    await plantToken(user.id, 'password', 'reset-me', { ttlMs: 3_600_000 });
    return {
        userId: user.id,
        victim: victim.bearer,
        fire: () =>
            api()
                .post('/account/password/reset/confirm')
                .send({
                    token: 'reset-me',
                    password: REPLACEMENT_PASSWORD,
                    passwordConfirm: REPLACEMENT_PASSWORD,
                    termsAccepted: true
                })
                .then(() => undefined)
    };
};

/** logout-all: the real door. */
const viaLogoutAll: Trigger = async () => {
    const { user, victim } = await accountWithVictim('everywhere@example.com');
    const caller = await loginAs(user.email);
    return {
        userId: user.id,
        victim: victim.bearer,
        fire: () =>
            api()
                .delete('/account/sessions')
                .set('Authorization', caller.bearer)
                .set('Cookie', caller.cookie)
                .then(() => undefined)
    };
};

/** email-change-confirm: the real door. */
const viaEmailConfirm: Trigger = async () => {
    const { user, victim } = await accountWithVictim('confirm@example.com');
    await userRepository.updateMany(
        { _id: user.id },
        { $set: { pendingEmail: 'confirmed@example.com' } }
    );
    await plantToken(user.id, 'email-change', 'confirm-me', { ttlMs: 3_600_000 });
    return {
        userId: user.id,
        victim: victim.bearer,
        fire: () =>
            api()
                .post('/account/email-change/confirm')
                .send({ token: 'confirm-me' })
                .then(() => undefined)
    };
};

/** email-change-undo: the real door. */
const viaEmailUndo: Trigger = async () => {
    const { user, victim } = await accountWithVictim('new@example.com');
    await userRepository.updateMany(
        { _id: user.id },
        { $set: { previousEmail: 'old@example.com' } }
    );
    await plantToken(user.id, 'email-change-undo', 'undo-me', { ttlMs: 3_600_000 });
    return {
        userId: user.id,
        victim: victim.bearer,
        fire: () =>
            api()
                .post('/account/email-change/undo')
                .send({ token: 'undo-me' })
                .then(() => undefined)
    };
};

/** two-factor-change: the real door. */
const viaTwoFactorConfirm: Trigger = async () => {
    const { user, victim } = await accountWithVictim('factor@example.com');
    const caller = await loginAs(user.email);
    const setup = await api()
        .post('/account/2fa/methods/totp/setup')
        .set('Authorization', caller.bearer)
        .send();
    return {
        userId: user.id,
        victim: victim.bearer,
        fire: async () => {
            await api()
                .post('/account/2fa/methods/totp/confirm')
                .set('Authorization', caller.bearer)
                .set('Cookie', caller.cookie)
                .send({ code: await codeFor(setup.body.secret as string, 0) });
        }
    };
};

/** deactivation: an administrator bans the account through the real door. */
const viaBan: Trigger = async () => {
    const { user, victim } = await accountWithVictim('banned@example.com');
    const admin = await authenticateAs('admin');
    return {
        userId: user.id,
        victim: victim.bearer,
        fire: () =>
            api()
                .post(`/users/${user.id}/deactivate`)
                .set('Authorization', admin.bearer)
                .then(() => undefined)
    };
};

/** deletion-scheduled: the real door, `DELETE /account` on a fresh session. */
const viaDeletion: Trigger = async () => {
    const { user, victim } = await accountWithVictim('deleting@example.com');
    const caller = await loginAs(user.email);
    return {
        userId: user.id,
        victim: victim.bearer,
        fire: () =>
            api()
                .delete('/account')
                .set('Authorization', caller.bearer)
                .set('Cookie', caller.cookie)
                .then(() => undefined)
    };
};

/** refresh-reuse: the real door. */
const viaRefreshReuse: Trigger = async () => {
    const { user, victim } = await accountWithVictim('reuse@example.com');
    const stolen = await startSession(user.id, ['pwd'], 0);
    await rotateRefreshToken(stolen);
    return {
        userId: user.id,
        victim: victim.bearer,
        fire: async () => {
            // Replaying a superseded token past the grace window is theft.
            await sleep(20);
            await expect(rotateRefreshToken(stolen)).rejects.toBeInstanceOf(TokenReuseError);
        }
    };
};

/** The real door for each cause. */
const TRIGGERS: Record<RevocationCause, Trigger> = {
    'password-change': viaPasswordChange,
    'password-reset': viaPasswordReset,
    'logout-all': viaLogoutAll,
    'email-change-confirm': viaEmailConfirm,
    'email-change-undo': viaEmailUndo,
    'two-factor-change': viaTwoFactorConfirm,
    deactivation: viaBan,
    'deletion-scheduled': viaDeletion,
    'refresh-reuse': viaRefreshReuse
};

/**
 * What each cause must do, as the session docs describe it.
 * @see docs/modules/account-sessions.md#revocation
 */
const EXPECTED: Record<
    RevocationCause,
    { pending: boolean; announce: boolean; callerKeeps: boolean }
> = {
    'password-change': { pending: true, announce: true, callerKeeps: true },
    'password-reset': { pending: true, announce: true, callerKeeps: false },
    'logout-all': { pending: false, announce: true, callerKeeps: false },
    'email-change-confirm': { pending: false, announce: false, callerKeeps: false },
    'email-change-undo': { pending: true, announce: true, callerKeeps: false },
    'two-factor-change': { pending: false, announce: false, callerKeeps: true },
    deactivation: { pending: true, announce: false, callerKeeps: false },
    'deletion-scheduled': { pending: true, announce: false, callerKeeps: false },
    'refresh-reuse': { pending: false, announce: false, callerKeeps: false }
};

/** Whether a bearer still opens `GET /account`. */
const works = (bearer: string): Promise<boolean> =>
    api()
        .get('/account')
        .set('Authorization', bearer)
        .then((response) => response.status === 200);

/** Causes whose trigger is a jwt-only door (a refresh-token replay has no cookie-mode form). */
const JWT_ONLY = new Set<RevocationCause>(['refresh-reuse']);

describe.each(MODES)('revocation causes in %s mode', (mode) => {
    beforeEach(() => {
        sessionMode = mode;
        setEnvironment({ NODE_SESSION_MODE: mode });
    });

    describe.each(
        // Narrows: the keys of a Record<RevocationCause, …> literal.
        (Object.keys(EXPECTED) as RevocationCause[]).filter(
            (cause) => mode === 'jwt' || !JWT_ONLY.has(cause)
        )
    )('cause %s', (cause) => {
        const row = EXPECTED[cause];

        it('ends the other device, as its row says', async () => {
            const { userId, victim, fire } = await TRIGGERS[cause]();
            await sleep(PAST_THE_SECOND_MS);

            await fire();
            await settleOutboxNudges();

            expect(await works(victim)).toBe(false);
            // The caller keeps exactly one session when the row says so; nobody does otherwise.
            expect(await sessionRowsOf(userId)).toHaveLength(row.callerKeeps ? 1 : 0);
            const kept = await tokenTypesOf(userId);
            expect(kept.includes('verify')).toBe(!row.pending);
            const announced = await outboxEventModel
                .find({ name: 'account.sessions_revoked' })
                .lean();
            // `endedAt` is the very moment the session epoch moved to: what a subscriber compares a credential's own epoch with.
            const stored = await userRepository.findByIdWithCredentials(userId);
            expect(announced.map(({ payload }) => payload)).toEqual(
                row.announce
                    ? [{ userId, reason: cause, endedAt: stored?.tokensValidAfter?.toISOString() }]
                    : []
            );
        });
    });
});
