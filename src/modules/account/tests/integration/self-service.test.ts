import { findLiveToken, spendLiveToken } from '@modules/account/services/tokens';
import {
    confirmEmailChange,
    confirmEmailVerification
} from '@modules/account/services/verification';
import { withTransaction } from '@infrastructure/runtime/database';
/**
 * @module
 * The self-service account surface — profile update, password change, session revocation, email
 * verification — at the service/repository layer, grouped by the invariant each defends: a
 * profile update can't touch role/state/password; a wrong current password is a 422 never a 401
 * (which would log out a valid session); at most one verification link works, always the newest.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';
import { sessionCallerContext, testCallerContext } from '@tests/callers';
import {
    createUser,
    openUndoWindow,
    PASSPHRASE_PASSWORD,
    REPLACEMENT_PASSWORD
} from '@modules/users/tests/factories';
import {
    accountService,
    PASSWORD_RESET_TOKEN_TYPE,
    RESET_REQUEST_SECONDS,
    EMAIL_VERIFY_TOKEN_TYPE,
    EMAIL_CHANGE_TOKEN_TYPE,
    VERIFY_RESEND_SECONDS
} from '@modules/account/services';
import { hashToken } from '@infrastructure/security/hash-token';
import { userRepository } from '@modules/users/tests/factories';
import { asReject, asSuccess } from '@tests/response';
import * as auditPort from '@infrastructure/observability/audit';
import * as analyticsPort from '@infrastructure/observability/analytics';
import { accountAuditActions } from '../../audit';
import { accountAnalyticsEvents } from '../../analytics';
import { observePort } from '@tests/ports';
import { MISSING_ID } from '@tests/ids';
import { accessService } from '@modules/access';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { logger } from '@infrastructure/adapters/logger';
import { imageStore } from '@infrastructure/adapters/image-store';
import { ageTokenSend, plantSession, plantToken, sessionRowsOf, tokenRowsOf } from '../factories';
import { advanceDate, freezeDate } from '@tests/clock';
import * as mailerPort from '@infrastructure/adapters/mailer';
import { setEnvironment } from '@tests/environment';

/**
 * The audit port is REPLACED, not spied on: `jest.spyOn` cannot redefine the non-configurable
 * getter a CommonJS namespace import exposes, which fails under `jest.config.mutation.js`'s swc
 * transform and inside Stryker's sandbox. See `tests/support/ports.ts` for the full reasoning.
 */
jest.mock('@infrastructure/observability/audit', () =>
    jest.requireActual<typeof import('@tests/ports')>('@tests/ports').auditPortMock()
);

/* Replaced for the same reason as the audit port above. */
jest.mock('@infrastructure/observability/analytics', () => ({
    __esModule: true,
    ...jest.requireActual('@infrastructure/observability/analytics'),
    emitAnalyticsEvent: jest.fn()
}));

// The queue, not the copy: the sign-up mail is read back from here.
jest.mock('@infrastructure/adapters/mailer', () => ({
    __esModule: true,
    ...jest.requireActual('@infrastructure/adapters/mailer'),
    enqueueEmail: jest.fn(() => Promise.resolve())
}));

setupTestDb();

afterEach(() => jest.restoreAllMocks());

/** The one-time tokens an account holds, as stored rows. */
const readTokens = tokenRowsOf;

/** The id a stored session is revoked by, from a lookup that may have found nothing. */
const sessionIdOfRow = (row: { familyId: unknown } | undefined): string =>
    row ? String(row.familyId) : '';

describe('updateProfile', () => {
    it('updates the fields a user owns', async () => {
        const user = await createUser({ email: 'own@example.com' });

        const response = asSuccess(
            await accountService.updateProfile(
                user.id,
                { username: 'renamed', locale: 'it' },
                testCallerContext
            )
        );

        expect(response.data.username).toBe('renamed');
        expect(response.data.locale).toBe('it');
        // Untouched fields stay put — an absent field means "leave it alone".
        expect(response.data.email).toBe('own@example.com');
    });

    it('unsets the avatar on `imageUrl: null` and deletes the old file after the save', async () => {
        const remove = jest.spyOn(imageStore, 'remove').mockResolvedValue(true);
        const user = await createUser({
            imageUrl: '/images/mine.png',
            thumbnailUrl: '/images/thumbs/v1/mine.webp'
        });

        const response = asSuccess(
            await accountService.updateProfile(user.id, { imageUrl: null }, testCallerContext)
        );

        expect(response.data.imageUrl).toBeUndefined();
        const stored = await userRepository.findOne({ _id: user.id });
        expect(stored?.imageUrl).toBeUndefined();
        expect(stored?.thumbnailUrl).toBeUndefined();
        // The store derives the thumbnail from the main url, so one call covers both files.
        expect(remove).toHaveBeenCalledWith('/images/mine.png');
        remove.mockRestore();
    });

    it('answers 401, not 404, for an account that no longer exists', async () => {
        /**
         * A verified token for a deleted account is unauthenticated, not missing — `openapi.yaml`
         * declares no 404 on `PUT/PATCH /account`, and `isAuth` treats this exact case as 401 everywhere else.
         */
        const user = await createUser();
        await userRepository.deleteOne(user);

        const response = asReject(
            await accountService.updateProfile(user.id, { username: 'ghost' }, testCallerContext)
        );

        expect(response.status).toBe(401);
    });

    it('holds the new address as pendingEmail, and does not touch email or verifiedAt', async () => {
        const user = await createUser({ email: 'before@example.com', verifiedAt: new Date() });

        const response = asSuccess(
            await accountService.requestEmailChange(
                user.id,
                'after@example.com',
                sessionCallerContext
            )
        );

        expect(response.data.email).toBe('before@example.com');
        expect(response.data.pendingEmail).toBe('after@example.com');
        expect(response.data.verifiedAt).toEqual(user.verifiedAt);
    });

    it('refuses the current address with 409 EMAIL_ALREADY_CURRENT and keeps the verification', async () => {
        const user = await createUser({ email: 'same@example.com', verifiedAt: new Date() });

        const response = asReject(
            await accountService.requestEmailChange(
                user.id,
                'same@example.com',
                sessionCallerContext
            )
        );

        expect(response.status).toBe(409);
        expect(response.errors[0]?.code).toBe('EMAIL_ALREADY_CURRENT');
        const stored = await userRepository.findByIdWithCredentials(user.id);
        expect(stored?.verifiedAt).toEqual(user.verifiedAt);
        expect(stored?.pendingEmail).toBeUndefined();
    });

    it('refuses the current address in a different case the same way', async () => {
        const user = await createUser({ email: 'same@example.com', verifiedAt: new Date() });

        const response = asReject(
            await accountService.requestEmailChange(
                user.id,
                'SAME@Example.com',
                sessionCallerContext
            )
        );

        expect(response.errors[0]?.code).toBe('EMAIL_ALREADY_CURRENT');
    });

    it('asking for the CURRENT address does not cancel a pending change', async () => {
        const user = await createUser({ email: 'before@example.com', verifiedAt: new Date() });
        await accountService.requestEmailChange(user.id, 'after@example.com', sessionCallerContext);

        const response = asReject(
            await accountService.requestEmailChange(
                user.id,
                'before@example.com',
                sessionCallerContext
            )
        );

        expect(response.errors[0]?.code).toBe('EMAIL_ALREADY_CURRENT');
        const stored = await userRepository.findByIdWithCredentials(user.id);
        expect(stored?.pendingEmail).toBe('after@example.com');
    });

    it('refuses the PENDING address with 409 EMAIL_CHANGE_ALREADY_PENDING — the link already mailed stays valid', async () => {
        const user = await createUser({ email: 'before@example.com', verifiedAt: new Date() });
        await accountService.requestEmailChange(user.id, 'after@example.com', sessionCallerContext);
        const emailChangeToken = () =>
            readTokens(user.id).then(
                (tokens) =>
                    tokens.find((token) => token.type === EMAIL_CHANGE_TOKEN_TYPE)?.tokenHash
            );
        const mailed = await emailChangeToken();

        const response = asReject(
            await accountService.requestEmailChange(
                user.id,
                'AFTER@example.com',
                sessionCallerContext
            )
        );

        expect(response.status).toBe(409);
        expect(response.errors[0]?.code).toBe('EMAIL_CHANGE_ALREADY_PENDING');
        expect(mailed).toBeDefined();
        expect(await emailChangeToken()).toBe(mailed);
    });

    it('answers the request-time collision check with 409 when the address belongs to someone else', async () => {
        await createUser({ email: 'taken@example.com', username: 'first' });
        const user = await createUser({ email: 'second@example.com', username: 'second' });

        const response = asReject(
            await accountService.requestEmailChange(
                user.id,
                'taken@example.com',
                sessionCallerContext
            )
        );

        expect(response.status).toBe(409);
        expect(response.errors[0]?.code).toBe('EMAIL_ALREADY_USED');
    });

    it("answers 409 when the address is ALREADY someone else's pendingEmail", async () => {
        const first = await createUser({ email: 'first@example.com', username: 'first' });
        await accountService.requestEmailChange(
            first.id,
            'contested@example.com',
            sessionCallerContext
        );
        const second = await createUser({ email: 'second@example.com', username: 'second' });

        const response = asReject(
            await accountService.requestEmailChange(
                second.id,
                'contested@example.com',
                sessionCallerContext
            )
        );

        expect(response.status).toBe(409);
    });
});

describe('cancelPendingEmailChange', () => {
    it('clears a pending change explicitly', async () => {
        const user = await createUser({ email: 'before@example.com' });
        await accountService.requestEmailChange(user.id, 'after@example.com', sessionCallerContext);

        const response = asSuccess(
            await accountService.cancelPendingEmailChange(user.id, testCallerContext)
        );

        expect(response.data.pendingEmail).toBeUndefined();
        const stored = await userRepository.findByIdWithCredentials(user.id);
        expect(stored?.pendingEmail).toBeUndefined();
        expect(stored?.email).toBe('before@example.com');
    });

    it('is a no-op when nothing is pending', async () => {
        const user = await createUser({ email: 'before@example.com' });

        const response = asSuccess(
            await accountService.cancelPendingEmailChange(user.id, testCallerContext)
        );

        expect(response.data.pendingEmail).toBeUndefined();
    });

    it('revokes the live email-change token, so the old link can no longer swap the address in', async () => {
        const user = await createUser({ email: 'before@example.com' });
        await accountService.requestEmailChange(user.id, 'after@example.com', sessionCallerContext);
        const beforeCancel = await readTokens(user.id);
        expect(beforeCancel.some((token) => token.type === EMAIL_CHANGE_TOKEN_TYPE)).toBe(true);

        await accountService.cancelPendingEmailChange(user.id, testCallerContext);

        const afterCancel = await readTokens(user.id);
        expect(afterCancel.some((token) => token.type === EMAIL_CHANGE_TOKEN_TYPE)).toBe(false);
    });

    it('audits AUTH_EMAIL_CHANGE_CANCELED only when a change was actually pending', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await createUser({ email: 'before@example.com' });

        await accountService.cancelPendingEmailChange(user.id, testCallerContext);
        expect(auditSpy).not.toHaveBeenCalledWith(
            expect.objectContaining({ action: accountAuditActions.AUTH_EMAIL_CHANGE_CANCELED })
        );

        await accountService.requestEmailChange(user.id, 'after@example.com', sessionCallerContext);
        await accountService.cancelPendingEmailChange(user.id, testCallerContext);

        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_EMAIL_CHANGE_CANCELED,
                outcome: 'success'
            })
        );
    });
});

describe('confirmEmailChange', () => {
    it('swaps pendingEmail into email, marks verified, clears pendingEmail, and revokes refresh tokens', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        // Proved, so the request opens the undo window the old address is kept for.
        const user = await createUser({ email: 'before@example.com', verifiedAt: new Date() });
        await plantSession(user.id, 'live-session', { ttlMs: 60_000 });
        await accountService.requestEmailChange(user.id, 'after@example.com', sessionCallerContext);
        await plantToken(user.id, EMAIL_CHANGE_TOKEN_TYPE, 'swap-token', {
            ttlMs: 3_600_000,
            address: 'after@example.com'
        });

        const result = await confirmEmailChange('swap-token', testCallerContext);

        expect(result.success).toBe(true);
        const stored = await userRepository.findByIdWithCredentials(user.id);
        expect(stored?.verifiedAt).toBeInstanceOf(Date);
        expect(stored?.email).toBe('after@example.com');
        expect(stored?.previousEmail).toBe('before@example.com');
        expect(stored?.pendingEmail).toBeUndefined();
        expect(await sessionRowsOf(user.id)).toEqual([]);
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_EMAIL_CHANGE_COMPLETED,
                actorUserId: user.id,
                outcome: 'success'
            })
        );
    });
});

/** An account that asked for `waiting@example.com`, holding the planted `email-change` link. */
const waitingWithLink = async (address: string | undefined) => {
    const user = await createUser({ email: 'before@example.com', verifiedAt: new Date() });
    await accountService.requestEmailChange(user.id, 'waiting@example.com', sessionCallerContext);
    await plantToken(user.id, EMAIL_CHANGE_TOKEN_TYPE, 'planted', { address });
    return user;
};

/** The two addresses a confirmation may move, as stored. */
const addressesStored = (userId: string) =>
    userRepository.findByIdWithCredentials(userId).then((stored) => ({
        email: stored?.email,
        pendingEmail: stored?.pendingEmail
    }));

describe('confirmEmailChange with a link for another address', () => {
    it.each([
        ['another address', 'elsewhere@example.com'],
        ['no address', undefined]
    ])('refuses a link with %s, changing nothing', async (_label, address) => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await waitingWithLink(address);

        const response = asReject(await confirmEmailChange('planted', testCallerContext));

        expect(response.status).toBe(422);
        expect(await addressesStored(user.id)).toEqual({
            email: 'before@example.com',
            pendingEmail: 'waiting@example.com'
        });
        // Refused, not spent: it ends by itself.
        await expect(readTokens(user.id)).resolves.toContainEqual(
            expect.objectContaining({ tokenHash: hashToken('planted') })
        );
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_ONE_TIME_TOKEN_REJECTED,
                metadata: expect.objectContaining({ flow: 'email_change' })
            })
        );
    });

    it('succeeds and changes nothing when nothing is waiting', async () => {
        const user = await createUser({ email: 'before@example.com', verifiedAt: new Date() });
        await plantToken(user.id, EMAIL_CHANGE_TOKEN_TYPE, 'planted');

        const result = await confirmEmailChange('planted', testCallerContext);

        expect(result.success).toBe(true);
        await expect(addressesStored(user.id)).resolves.toMatchObject({
            email: 'before@example.com'
        });
    });

    it('succeeds and changes nothing once the undo window has ended', async () => {
        const user = await waitingWithLink(undefined);
        await openUndoWindow(user.id, { until: new Date(Date.now() - 1000) });

        const result = await confirmEmailChange('planted', testCallerContext);

        expect(result.success).toBe(true);
        await expect(addressesStored(user.id)).resolves.toMatchObject({
            email: 'before@example.com'
        });
    });
});

describe("`verify` and `email-change` tokens do not do each other's work", () => {
    it('a `verify` token is not found under EMAIL_CHANGE_TOKEN_TYPE', async () => {
        const user = await createUser();
        await plantToken(user.id, EMAIL_VERIFY_TOKEN_TYPE, 'shared-value', { ttlMs: 3_600_000 });

        await expect(
            findLiveToken(EMAIL_CHANGE_TOKEN_TYPE, 'shared-value')
        ).resolves.toBeUndefined();
    });

    it('an `email-change` token is not found under EMAIL_VERIFY_TOKEN_TYPE', async () => {
        const user = await createUser();
        await plantToken(user.id, EMAIL_CHANGE_TOKEN_TYPE, 'shared-value', { ttlMs: 3_600_000 });

        await expect(
            findLiveToken(EMAIL_VERIFY_TOKEN_TYPE, 'shared-value')
        ).resolves.toBeUndefined();
    });
});

describe('passwordChangeWithCurrent', () => {
    it('changes the password when the current one matches', async () => {
        const user = await createUser({ password: PASSPHRASE_PASSWORD });

        asSuccess(
            await accountService.passwordChangeWithCurrent(
                user.id,
                PASSPHRASE_PASSWORD,
                REPLACEMENT_PASSWORD,
                REPLACEMENT_PASSWORD,
                sessionCallerContext
            )
        );

        /**
         * The new credential works and the old one is dead — both directions, or the test
         * passes on a no-op.
         */
        const withNew = await accountService.login({
            email: user.email,
            password: REPLACEMENT_PASSWORD
        });
        const withOld = await accountService.login({
            email: user.email,
            password: PASSPHRASE_PASSWORD
        });
        expect(withNew.success).toBe(true);
        expect(withOld.success).toBe(false);
    });

    it('answers a wrong current password with 422, not 401', async () => {
        const user = await createUser({ password: PASSPHRASE_PASSWORD });

        const response = asReject(
            await accountService.passwordChangeWithCurrent(
                user.id,
                'wrong-guess',
                REPLACEMENT_PASSWORD,
                REPLACEMENT_PASSWORD,
                sessionCallerContext
            )
        );

        expect(response.status).toBe(422);
        // And nothing changed.
        const login = await accountService.login({
            email: user.email,
            password: PASSPHRASE_PASSWORD
        });
        expect(login.success).toBe(true);
    });

    it('validates the new pair before spending an argon2id comparison', async () => {
        const user = await createUser({ password: PASSPHRASE_PASSWORD });

        const response = asReject(
            await accountService.passwordChangeWithCurrent(
                user.id,
                'wrong-guess',
                REPLACEMENT_PASSWORD,
                'different',
                sessionCallerContext
            )
        );

        // The pair's refusal, not the wrong current password's: the comparison never ran.
        expect(response.status).toBe(422);
        expect(response.errors.map(({ message }) => message)).toEqual([
            'Confirmation password must be the same of password.'
        ]);
        const login = await accountService.login({
            email: user.email,
            password: PASSPHRASE_PASSWORD
        });
        expect(login.success).toBe(true);
    });
});

describe('sessionRevoke', () => {
    it('audits a revoke that actually matched a token', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await createUser();
        await plantSession(user.id, 'refresh-a', { ttlMs: 60_000 });
        const [target] = await sessionRowsOf(user.id);

        const revoked = await accountService.sessionRevoke(
            user.id,
            sessionIdOfRow(target),
            undefined,
            testCallerContext
        );

        expect(revoked).toEqual({ revoked: true, current: false });
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_SESSION_REVOKED,
                outcome: 'success'
            })
        );
    });

    it('does not audit a revoke that matched nothing — an invented id must not misrepresent one', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await createUser();

        const revoked = await accountService.sessionRevoke(
            user.id,
            String(user._id),
            undefined,
            testCallerContext
        );

        expect(revoked).toEqual({ revoked: false, current: false });
        expect(auditSpy).not.toHaveBeenCalled();
    });

    it('says the revoked session was the caller’s own when its credential names that family', async () => {
        const user = await createUser();
        await plantSession(user.id, 'refresh-a', { ttlMs: 60_000 });
        await plantSession(user.id, 'refresh-b', { ttlMs: 60_000 });
        const rows = await sessionRowsOf(user.id);
        const own = rows.find((row) => row.tokenHash === hashToken('refresh-a'));

        const revoked = await accountService.sessionRevoke(
            user.id,
            sessionIdOfRow(own),
            'refresh-a',
            testCallerContext
        );

        expect(revoked).toEqual({ revoked: true, current: true });
        expect(await sessionRowsOf(user.id)).toHaveLength(1);
    });

    it('does not call another device’s session the caller’s own', async () => {
        const user = await createUser();
        await plantSession(user.id, 'refresh-a', { ttlMs: 60_000 });
        await plantSession(user.id, 'refresh-b', { ttlMs: 60_000 });
        const rows = await sessionRowsOf(user.id);
        const other = rows.find((row) => row.tokenHash === hashToken('refresh-b'));

        const revoked = await accountService.sessionRevoke(
            user.id,
            sessionIdOfRow(other),
            'refresh-a',
            testCallerContext
        );

        expect(revoked).toEqual({ revoked: true, current: false });
    });
});

describe('logoutCurrentSession', () => {
    it('revokes the named refresh token and records the logout', async () => {
        /**
         * Reported HERE and not by the paired frontend: this is a real request the API answers, so
         * it can count the logout that succeeded rather than the one that was attempted. `scope`
         * separates it from a logout-everywhere without splitting the funnel across two names.
         */
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const analyticsSpy = observePort(analyticsPort.emitAnalyticsEvent);
        const user = await createUser();
        await plantSession(user.id, 'phone', { ttlMs: 60_000 });
        await plantSession(user.id, 'laptop', { ttlMs: 60_000 });

        await accountService.logoutCurrentSession('phone', testCallerContext);

        const remaining = await sessionRowsOf(user.id);
        expect(remaining.map(({ tokenHash }) => tokenHash)).toEqual([hashToken('laptop')]);
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_LOGGED_OUT,
                outcome: 'success'
            })
        );
        expect(analyticsSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                event: accountAnalyticsEvents.USER_LOGGED_OUT,
                properties: { scope: 'session' }
            })
        );
    });

    it('records the logout even with no cookie to revoke', async () => {
        /**
         * `getRefreshToken` answers 200 for "already logged out here" — the audit event fires
         * either way, matching that: there is simply nothing to revoke.
         */
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const analyticsSpy = observePort(analyticsPort.emitAnalyticsEvent);

        await accountService.logoutCurrentSession(undefined, testCallerContext);

        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_LOGGED_OUT,
                outcome: 'success'
            })
        );
        expect(analyticsSpy).toHaveBeenCalledWith(
            expect.objectContaining({ event: accountAnalyticsEvents.USER_LOGGED_OUT })
        );
    });
});

describe('logoutEverywhere', () => {
    it.each([
        ['an account that is gone', MISSING_ID],
        ['an id that is not one', 'not-an-id']
    ])('is audited as a failure and not counted as a logout for %s', async (_title, userId) => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const analyticsSpy = observePort(analyticsPort.emitAnalyticsEvent);

        asReject(await accountService.logoutEverywhere(userId, testCallerContext));

        expect(analyticsSpy).not.toHaveBeenCalled();
        expect(auditSpy).toHaveBeenCalledTimes(1);
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_LOGGED_OUT_EVERYWHERE,
                outcome: 'failure'
            })
        );
    });
});

describe('sendVerificationEmail', () => {
    it('issues exactly one verify token, replacing any earlier one', async () => {
        const user = await createUser();

        await accountService.sendVerificationEmail(user, testCallerContext);
        const firstTokens = await readTokens(user.id);
        const first = firstTokens.find(({ type }) => type === EMAIL_VERIFY_TOKEN_TYPE);

        await accountService.sendVerificationEmail(user, testCallerContext);
        const secondTokens = await readTokens(user.id);
        const verifyTokens = secondTokens.filter(({ type }) => type === EMAIL_VERIFY_TOKEN_TYPE);

        /**
         * One live link at any moment, and it is the NEWEST one — the re-send exists for the
         * user whose first mail vanished.
         */
        expect(verifyTokens).toHaveLength(1);
        expect(verifyTokens[0]?.tokenHash).not.toBe(first?.tokenHash);
    });

    it('leaves the other token kinds alone', async () => {
        const user = await createUser();
        await plantSession(user.id, 'live-session', { ttlMs: 60_000 });

        await accountService.sendVerificationEmail(user, testCallerContext);

        const sessions = await sessionRowsOf(user.id);
        expect(
            sessions.find(({ tokenHash }) => tokenHash === hashToken('live-session'))
        ).toBeDefined();
    });
});

describe('requestEmailVerification', () => {
    it('sends the mail and audits the explicit re-send', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await createUser();

        await accountService.requestEmailVerification(user, testCallerContext);

        const tokens = await readTokens(user.id);
        expect(tokens.some(({ type }) => type === EMAIL_VERIFY_TOKEN_TYPE)).toBe(true);
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_EMAIL_VERIFY_REQUESTED,
                outcome: 'success'
            })
        );
    });
});

/**
 * No credential budget sits on the route, and a press that succeeds is the expensive one: the
 * cooldown is the service's job.
 */
describe('requestEmailVerificationFor', () => {
    it('sends, and promises when the next send may be asked for', async () => {
        const user = await createUser({}, 'unverified');

        const first = asSuccess(
            await accountService.requestEmailVerificationFor(user.id, testCallerContext)
        );

        expect(first.data?.resendAfter).toBe(VERIFY_RESEND_SECONDS);
    });

    it('refuses a second send inside the cooldown, with the seconds to wait', async () => {
        const user = await createUser({}, 'unverified');
        await accountService.requestEmailVerificationFor(user.id, testCallerContext);

        const second = asReject(
            await accountService.requestEmailVerificationFor(user.id, testCallerContext)
        );

        expect(second.status).toBe(429);
        const [error] = second.errors;
        expect(error).toMatchObject({
            code: 'EMAIL_VERIFY_RESEND_TOO_SOON',
            details: { retryAfter: expect.any(Number) as number }
        });
    });

    it('allows the send again once the cooldown has passed', async () => {
        const user = await createUser({}, 'unverified');
        await accountService.requestEmailVerificationFor(user.id, testCallerContext);

        await ageTokenSend(user.id, EMAIL_VERIFY_TOKEN_TYPE, (VERIFY_RESEND_SECONDS + 1) * 1000);

        asSuccess(await accountService.requestEmailVerificationFor(user.id, testCallerContext));
    });

    it('refuses an account that is already verified, cooldown or not', async () => {
        const user = await createUser({ verifiedAt: new Date() });

        const response = asReject(
            await accountService.requestEmailVerificationFor(user.id, testCallerContext)
        );

        expect(response.status).toBe(409);
        expect(response.errors[0]?.code).toBe('EMAIL_ALREADY_VERIFIED');
    });
});

/**
 * Moves the live `email-change` token's send time into the past, so the cooldown has run out.
 * Ageing the recorded send, rather than a fake clock — `sentAt` is what the cooldown reads.
 */
const ageEmailChangeSend = (userId: string): Promise<void> =>
    ageTokenSend(userId, EMAIL_CHANGE_TOKEN_TYPE, (VERIFY_RESEND_SECONDS + 1) * 1000);

/**
 * The pending address cannot be re-asked for through `POST /account/email-change` (a restated
 * pending address is a 409), so this is the only way a lost link is mailed again. Same cooldown and
 * same send-spends-no-limiter-budget reasoning as `requestEmailVerificationFor` above.
 */
describe('resendPendingEmailVerificationFor', () => {
    it('answers 200 with the cooldown to count down and replaces the live link with a fresh one', async () => {
        const user = await createUser({ email: 'before@example.com', verifiedAt: new Date() });
        await accountService.requestEmailChange(user.id, 'after@example.com', sessionCallerContext);
        const emailChangeToken = () =>
            readTokens(user.id).then(
                (tokens) =>
                    tokens.find((token) => token.type === EMAIL_CHANGE_TOKEN_TYPE)?.tokenHash
            );
        const mailed = await emailChangeToken();
        await ageEmailChangeSend(user.id);

        const response = asSuccess(
            await accountService.resendPendingEmailVerificationFor(user.id, testCallerContext)
        );

        expect(response.status).toBe(200);
        expect(response.data).toEqual({ resendAfter: VERIFY_RESEND_SECONDS });
        const fresh = await emailChangeToken();
        expect(fresh).toBeDefined();
        expect(fresh).not.toBe(mailed);
        // Exactly one live link: the previous one was revoked, not kept beside it.
        const stored = await readTokens(user.id);
        const live = stored.filter((token) => token.type === EMAIL_CHANGE_TOKEN_TYPE);
        expect(live).toHaveLength(1);
    });

    it('leaves the pending address and the current one as they were', async () => {
        const user = await createUser({ email: 'before@example.com', verifiedAt: new Date() });
        await accountService.requestEmailChange(user.id, 'after@example.com', sessionCallerContext);
        await ageEmailChangeSend(user.id);

        await accountService.resendPendingEmailVerificationFor(user.id, testCallerContext);

        const stored = await userRepository.findByIdWithCredentials(user.id);
        expect(stored?.email).toBe('before@example.com');
        expect(stored?.pendingEmail).toBe('after@example.com');
    });

    it('is a no-op when nothing is pending: 200 with nothing to wait, no token minted, nothing audited', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await createUser({ email: 'before@example.com', verifiedAt: new Date() });

        const response = asSuccess(
            await accountService.resendPendingEmailVerificationFor(user.id, testCallerContext)
        );

        expect(response.status).toBe(200);
        expect(response.data).toEqual({ resendAfter: 0 });
        expect(await readTokens(user.id)).toEqual([]);
        expect(auditSpy).not.toHaveBeenCalledWith(
            expect.objectContaining({ action: accountAuditActions.AUTH_EMAIL_CHANGE_RESENT })
        );
    });

    it('refuses a second send inside the cooldown, with the seconds to wait', async () => {
        const user = await createUser({ email: 'before@example.com', verifiedAt: new Date() });
        // The request itself mailed the first link, so the cooldown is already running.
        await accountService.requestEmailChange(user.id, 'after@example.com', sessionCallerContext);

        const response = asReject(
            await accountService.resendPendingEmailVerificationFor(user.id, testCallerContext)
        );

        expect(response.status).toBe(429);
        const [error] = response.errors;
        expect(error).toMatchObject({
            code: 'EMAIL_VERIFY_RESEND_TOO_SOON',
            details: { retryAfter: expect.any(Number) as number }
        });
    });

    it('is not slowed by a verification link the account asked for separately', async () => {
        /**
         * The cooldown reads the `email-change` token, not the signup-kind one — the two buttons
         * do not share a clock.
         */
        const user = await createUser({ email: 'before@example.com' }, 'unverified');
        await accountService.requestEmailVerificationFor(user.id, testCallerContext);
        await accountService.requestEmailChange(user.id, 'after@example.com', sessionCallerContext);
        await ageEmailChangeSend(user.id);

        const response = asSuccess(
            await accountService.resendPendingEmailVerificationFor(user.id, testCallerContext)
        );

        expect(response.status).toBe(200);
    });

    it('audits AUTH_EMAIL_CHANGE_RESENT when a link was actually sent', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await createUser({ email: 'before@example.com', verifiedAt: new Date() });
        await accountService.requestEmailChange(user.id, 'after@example.com', sessionCallerContext);
        await ageEmailChangeSend(user.id);

        await accountService.resendPendingEmailVerificationFor(user.id, testCallerContext);

        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_EMAIL_CHANGE_RESENT,
                outcome: 'success'
            })
        );
    });

    it('answers 401 for an account that no longer exists', async () => {
        const response = asReject(
            await accountService.resendPendingEmailVerificationFor(MISSING_ID, testCallerContext)
        );

        expect(response.status).toBe(401);
    });
});

describe('confirmEmailVerification', () => {
    it('marks the account verified and audits it', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await createUser({});
        await plantToken(user.id, EMAIL_VERIFY_TOKEN_TYPE, 'verify-token', { ttlMs: 3_600_000 });

        const result = await confirmEmailVerification('verify-token', testCallerContext);

        expect(result.success).toBe(true);
        const stored = await userRepository.findById(user.id);
        expect(stored?.verifiedAt).toBeInstanceOf(Date);
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_EMAIL_VERIFY_COMPLETED,
                actorUserId: user.id,
                outcome: 'success'
            })
        );
    });
});

describe('getOwnProfile', () => {
    it('reports a view and returns the profile', async () => {
        const analyticsSpy = observePort(analyticsPort.emitAnalyticsEvent);
        const user = await createUser({ email: 'viewer@example.com' });

        const profile = await accountService.getOwnProfile(user.id, testCallerContext);

        expect(profile?.email).toBe('viewer@example.com');
        expect(analyticsSpy).toHaveBeenCalledWith(
            expect.objectContaining({ event: accountAnalyticsEvents.USER_PROFILE_VIEWED })
        );
    });
});

describe('scheduleAccountDeletion', () => {
    it('reports the request: audit row, analytics event and no erasure yet', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const analyticsSpy = observePort(analyticsPort.emitAnalyticsEvent);
        const user = await createUser();

        const schedule = await accountService.scheduleAccountDeletion(user, sessionCallerContext);

        expect(schedule.purgeAt.getTime()).toBeGreaterThan(schedule.requestedAt.getTime());
        expect(await userRepository.findById(user.id)).not.toBeNull();
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_ACCOUNT_DELETE_SCHEDULED,
                actorUserId: user.id,
                outcome: 'success'
            })
        );
        expect(analyticsSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                event: accountAnalyticsEvents.ACCOUNT_DELETION_SCHEDULED,
                distinctId: user.id
            })
        );
    });

    it('stores exactly one restore token, the plaintext of which is only in the mail', async () => {
        const user = await createUser();

        await accountService.scheduleAccountDeletion(user, sessionCallerContext);

        const tokens = await readTokens(user.id);
        expect(tokens.filter(({ type }) => type === 'account-restore')).toHaveLength(1);
    });
});

describe('requestPasswordReset', () => {
    /**
     * The audit is written by this service function, not the `postResetRequest` controller.
     * This pins that the "audit fires either way" contract holds there, since an
     * account-enumeration defense that only audits a REAL address would leak the same fact the
     * identical HTTP response is built to hide.
     *
     * @see docs/build/module-lifecycle.md#before-you-start
     */
    it('audits the attempt unconditionally, even for an address with no account', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);

        const sent = await accountService.requestPasswordReset(
            'nobody@example.com',
            testCallerContext
        );

        expect(sent).toBe(false);
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_PASSWORD_RESET_REQUESTED,
                actorUserId: 'anonymous',
                actorRole: 'anonymous',
                outcome: 'success'
            })
        );
    });

    it('queues a reset mail and audits the same way for a registered address', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await createUser();

        const sent = await accountService.requestPasswordReset(user.email, testCallerContext);

        expect(sent).toBe(true);
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_PASSWORD_RESET_REQUESTED,
                actorUserId: 'anonymous',
                actorRole: 'anonymous',
                outcome: 'success'
            })
        );
    });
});

/**
 * Moves the live reset token's send time into the past, so the 60 s pacing has run out. Ageing the
 * recorded send, rather than a fake clock: `sentAt` is what the pacing reads.
 */
const ageResetSend = (userId: string): Promise<void> =>
    ageTokenSend(userId, PASSWORD_RESET_TOKEN_TYPE, (RESET_REQUEST_SECONDS + 1) * 1000);

/** The `password` tokens the account holds, by digest. */
const resetDigests = (userId: string) =>
    readTokens(userId).then((tokens) =>
        tokens
            .filter((token) => token.type === PASSWORD_RESET_TOKEN_TYPE)
            .map(({ tokenHash }) => tokenHash)
    );

describe('one live reset link per account', () => {
    /**
     * Without the rule, every request would push another working link (5 a minute per address, ~300
     * an hour), each valid for its whole TTL.
     */
    it('replaces the previous link when another is requested, so only the newest works', async () => {
        const user = await createUser();

        await accountService.requestPasswordReset(user.email, testCallerContext);
        const first = await resetDigests(user.id);
        await ageResetSend(user.id);
        await accountService.requestPasswordReset(user.email, testCallerContext);
        const second = await resetDigests(user.id);

        expect(first).toHaveLength(1);
        expect(second).toHaveLength(1);
        expect(second).not.toEqual(first);
    });

    it('leaves every other kind of token alone', async () => {
        const user = await createUser();
        await plantSession(user.id, 'keep-this-session', { ttlMs: 60_000 });

        await accountService.requestPasswordReset(user.email, testCallerContext);
        await ageResetSend(user.id);
        await accountService.requestPasswordReset(user.email, testCallerContext);

        const sessions = await sessionRowsOf(user.id);
        expect(sessions.map(({ tokenHash }) => tokenHash)).toEqual([
            hashToken('keep-this-session')
        ]);
    });

    it('holds the setup link to the same rule', async () => {
        const user = await createUser();
        await plantToken(user.id, PASSWORD_RESET_TOKEN_TYPE, 'older-link', { ttlMs: 60_000 });

        await accountService.requestAccountSetup(user.id);

        const digests = await resetDigests(user.id);
        expect(digests).toHaveLength(1);
        expect(digests).not.toContain(hashToken('older-link'));
    });
});

/** The life of the account's one password link, as stored. */
const lifetimeOfPasswordLink = (userId: string) =>
    readTokens(userId).then((rows) => {
        const row = rows.find(({ type }) => type === PASSWORD_RESET_TOKEN_TYPE);
        return row && row.expiresAt.getTime() - row.sentAt.getTime();
    });

describe('how long a password link works', () => {
    /**
     * One hour, in milliseconds. Literals on purpose: the setup mail promises its 7 days in words,
     * so a changed constant has to fail here.
     */
    const HOUR_MS = 60 * 60 * 1000;

    it('gives the setup link of a staff-created account 7 days', async () => {
        const user = await createUser();

        await accountService.requestAccountSetup(user.id);

        expect(await lifetimeOfPasswordLink(user.id)).toBe(7 * 24 * HOUR_MS);
    });

    it('keeps one hour for the link a person asked for', async () => {
        const user = await createUser();

        await accountService.requestPasswordReset(user.email, testCallerContext);

        expect(await lifetimeOfPasswordLink(user.id)).toBe(HOUR_MS);
    });
});

describe('the reset request is paced per account, silently', () => {
    /**
     * A 429 would tell a stranger which addresses have an account — the one thing the uniform 200
     * exists to hide — so a request inside the window is skipped: same answer, nothing sent.
     */
    it('mails nothing and mints nothing for a second request inside the window', async () => {
        const user = await createUser();
        const first = await accountService.requestPasswordReset(user.email, testCallerContext);
        const before = await resetDigests(user.id);

        const second = await accountService.requestPasswordReset(user.email, testCallerContext);

        expect(first).toBe(true);
        expect(second).toBe(false);
        // The link already mailed is still the live one.
        expect(await resetDigests(user.id)).toEqual(before);
    });

    it('still records the attempt in the audit trail, as it does for an unknown address', async () => {
        const user = await createUser();
        await accountService.requestPasswordReset(user.email, testCallerContext);
        const auditSpy = observePort(auditPort.emitAuditEvent);

        await accountService.requestPasswordReset(user.email, testCallerContext);

        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({ action: accountAuditActions.AUTH_PASSWORD_RESET_REQUESTED })
        );
    });

    it('mails again once the window has passed', async () => {
        const user = await createUser();
        await accountService.requestPasswordReset(user.email, testCallerContext);
        await ageResetSend(user.id);

        await expect(
            accountService.requestPasswordReset(user.email, testCallerContext)
        ).resolves.toBe(true);
    });

    it('paces one account without touching another', async () => {
        const first = await createUser({ email: 'pace-one@example.com' });
        const second = await createUser({ email: 'pace-two@example.com' });
        await accountService.requestPasswordReset(first.email, testCallerContext);

        await expect(
            accountService.requestPasswordReset(second.email, testCallerContext)
        ).resolves.toBe(true);
    });
});

describe('an email change is paced per account', () => {
    it('answers 429 EMAIL_CHANGE_TOO_SOON with the countdown, and saves nothing', async () => {
        const user = await createUser({ email: 'pace-change@example.com', verifiedAt: new Date() });
        await accountService.requestEmailChange(
            user.id,
            'first-new@example.com',
            sessionCallerContext
        );

        const refused = asReject(
            await accountService.requestEmailChange(
                user.id,
                'second-new@example.com',
                sessionCallerContext
            )
        );

        expect(refused.status).toBe(429);
        expect(refused.errors[0]).toMatchObject({
            code: 'EMAIL_CHANGE_TOO_SOON',
            details: { retryAfter: expect.any(Number) as number }
        });
        const stored = await userRepository.findByIdWithCredentials(user.id);
        expect(stored?.pendingEmail).toBe('first-new@example.com');
    });

    it('allows another change once the window has passed', async () => {
        const user = await createUser({ email: 'pace-later@example.com', verifiedAt: new Date() });
        await accountService.requestEmailChange(
            user.id,
            'one-new@example.com',
            sessionCallerContext
        );
        await ageEmailChangeSend(user.id);

        const result = await accountService.requestEmailChange(
            user.id,
            'two-new@example.com',
            sessionCallerContext
        );

        expect(result.success).toBe(true);
    });

    it('does not pace a profile save while an email change is pending', async () => {
        const user = await createUser({ email: 'pace-name@example.com', verifiedAt: new Date() });
        await accountService.requestEmailChange(
            user.id,
            'pending-new@example.com',
            sessionCallerContext
        );

        const result = await accountService.updateProfile(
            user.id,
            { username: 'renamed' },
            testCallerContext
        );

        expect(result.success).toBe(true);
    });
});

/** Plants a live reset link for `user` and spends it for the replacement password. */
const resetWithLink = async (user: { id: string }) => {
    await plantToken(user.id, 'password', 'post-reset-link');
    return accountService.completePasswordReset(
        'post-reset-link',
        REPLACEMENT_PASSWORD,
        REPLACEMENT_PASSWORD,
        testCallerContext,
        true
    );
};

describe('what a completed reset leaves behind', () => {
    it('changes the password and audits a reset completion, distinct from a logged-in change', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await createUser({ password: PASSPHRASE_PASSWORD });

        asSuccess(await resetWithLink(user));

        const withNew = await accountService.login({
            email: user.email,
            password: REPLACEMENT_PASSWORD
        });
        expect(withNew.success).toBe(true);
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_PASSWORD_RESET_COMPLETED,
                outcome: 'success'
            })
        );
    });

    /**
     * The reset token reached the account's mailbox and nowhere else, so spending it proves
     * possession as strongly as a `verify` token does. Without this, the visitor whose
     * verification mail never arrived resets from that same inbox and is still held at
     * `unverified` — unable to check out, with a re-send of the failed mail as their only remedy.
     */
    it('proves the address, which is all it takes for an unverified account to become a customer', async () => {
        const user = await createUser({ password: PASSPHRASE_PASSWORD }, 'unverified');

        asSuccess(await resetWithLink(user));

        // The audience is computed from `verifiedAt`: nothing is granted, so no role appears.
        const roles = await accessService.rolesOf(user.id, DEPLOYMENT_TENANT_ID);
        expect(roles.tenant).toBeNull();
        const reloaded = await userRepository.findById(user.id);
        expect(reloaded?.verifiedAt).toBeInstanceOf(Date);
    });

    /**
     * The audit-role lookup after a completed reset caught its own rejection with no
     * logging at all — a swallowed failure had no trail. The reset itself must still succeed:
     * the password already changed, and a missing audit row is the worst case, not a reason to
     * fail the response.
     */
    it('still succeeds, logged, when the post-reset role lookup fails', async () => {
        const user = await createUser({ password: PASSPHRASE_PASSWORD });
        const loggedWarn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);
        jest.spyOn(accessService, 'rolesOf').mockRejectedValueOnce(new Error('lookup unavailable'));

        const result = asSuccess(await resetWithLink(user));

        expect(result.data?.email).toBe(user.email);
        const withNew = await accountService.login({
            email: user.email,
            password: REPLACEMENT_PASSWORD
        });
        expect(withNew.success).toBe(true);
        // Fire-and-forget: give the rejected lookup's own microtask a turn before asserting.
        await Promise.resolve();
        expect(loggedWarn).toHaveBeenCalledWith(expect.objectContaining({ userId: user.id }));
        jest.restoreAllMocks();
    });
});

/**
 * What makes a one-time token LIVE, asserted where the rule now lives.
 *
 * `findLiveToken` is the single statement of the rule — no controller carries a copy — so this is
 * the only place it can be proven. The cases below are exactly the four a caller must not be able
 * to tell apart; see the note on refusals in `services/tokens.ts`.
 */
describe('findLiveToken', () => {
    it('finds the holder of a live token of the right type', async () => {
        const user = await createUser();
        await plantToken(user.id, 'password', 'live-reset', { ttlMs: 3_600_000 });

        const found = await findLiveToken('password', 'live-reset');

        expect(found?.id).toBe(user.id);
    });

    it('refuses a token of another type, so one link cannot be spent as another', async () => {
        const user = await createUser();
        await plantToken(user.id, 'account-restore', 'restore-token', { ttlMs: 3_600_000 });

        await expect(findLiveToken('password', 'restore-token')).resolves.toBeUndefined();
    });

    it('refuses an expired token', async () => {
        /**
         * Planted already expired: `issueToken` cannot produce this state, and it is the one a
         * link reaches by sitting in an inbox overnight while the database's TTL monitor (which
         * runs about once a minute) has yet to delete the row. Reads check the expiry themselves.
         */
        const user = await createUser();
        await plantToken(user.id, 'password', 'stale-reset', { ttlMs: -1000 });

        await expect(findLiveToken('password', 'stale-reset')).resolves.toBeUndefined();
    });

    it('refuses a token that never existed', async () => {
        await createUser();

        await expect(findLiveToken('password', 'invented')).resolves.toBeUndefined();
    });
});

/** One spend in its own transaction, the way every flow takes it. */
const spend = (type: 'password', token: string) =>
    withTransaction((session) => spendLiveToken(type, token, session));

/**
 * Spending is what settles a race, and it is deliberately a second call — see `services/tokens.ts`
 * for why `post-reset-confirm` needs to validate a password between the two.
 */
describe('spendLiveToken', () => {
    it('reports true once and false thereafter, so two clicks cannot both win', async () => {
        const user = await createUser();
        await plantToken(user.id, 'password', 'one-shot', { ttlMs: 3_600_000 });

        await expect(spend('password', 'one-shot')).resolves.toBe(true);
        await expect(spend('password', 'one-shot')).resolves.toBe(false);
    });

    it('leaves a spent token unfindable', async () => {
        const user = await createUser();
        await plantToken(user.id, 'password', 'burn-me', { ttlMs: 3_600_000 });
        await spend('password', 'burn-me');

        await expect(findLiveToken('password', 'burn-me')).resolves.toBeUndefined();
    });
});

/**
 * A refused password must never burn the link it arrived with: the breach check needs the found
 * user, so it sits between the find and the atomic spend (`services/password-reset.ts`).
 */
describe('completePasswordReset', () => {
    /** On the bundled breach list, and within the length bounds, so only the list can refuse it. */
    const BREACHED = 'Password1!';
    const GOOD = 'Fresh_Secret_9!x';

    it('refuses a breached password, and the SAME link still works with a good one', async () => {
        const user = await createUser();
        await plantToken(user.id, 'password', 'reset-link', { ttlMs: 3_600_000 });

        const refused = asReject(
            await accountService.completePasswordReset(
                'reset-link',
                BREACHED,
                BREACHED,
                testCallerContext,
                true
            )
        );
        const accepted = await accountService.completePasswordReset(
            'reset-link',
            GOOD,
            GOOD,
            testCallerContext,
            true
        );

        expect(refused.status).toBe(422);
        expect(asSuccess(accepted).status).toBe(200);
    });

    it('refuses a mistyped pair without touching the link', async () => {
        const user = await createUser();
        await plantToken(user.id, 'password', 'typo-link', { ttlMs: 3_600_000 });

        const refused = asReject(
            await accountService.completePasswordReset(
                'typo-link',
                GOOD,
                `${GOOD}x`,
                testCallerContext,
                true
            )
        );

        expect(refused.status).toBe(422);
        await expect(findLiveToken('password', 'typo-link')).resolves.toBeDefined();
    });

    it('spends the link: a second use of it is refused like a link that never existed', async () => {
        const user = await createUser();
        await plantToken(user.id, 'password', 'once-link', { ttlMs: 3_600_000 });
        await accountService.completePasswordReset(
            'once-link',
            GOOD,
            GOOD,
            testCallerContext,
            true
        );

        const second = asReject(
            await accountService.completePasswordReset(
                'once-link',
                GOOD,
                GOOD,
                testCallerContext,
                true
            )
        );
        const invented = asReject(
            await accountService.completePasswordReset(
                'never-issued',
                GOOD,
                GOOD,
                testCallerContext,
                true
            )
        );

        expect(second.status).toBe(422);
        expect(second.errors).toEqual(invented.errors);
    });

    it('lets exactly one of two simultaneous uses win', async () => {
        const user = await createUser();
        await plantToken(user.id, 'password', 'race-link', { ttlMs: 3_600_000 });

        const results = await Promise.all([
            accountService.completePasswordReset('race-link', GOOD, GOOD, testCallerContext, true),
            accountService.completePasswordReset('race-link', GOOD, GOOD, testCallerContext, true)
        ]);

        expect(results.filter((result) => result.success)).toHaveLength(1);
    });
});

describe('what a dead mailed link says', () => {
    /** The sentence every refused confirm link opens with, but the password one. */
    const DEAD = {
        en: 'This link does not work. It was already used, it is too old, a newer one replaced it, or it was not copied whole.',
        it: 'Questo link non funziona. È già stato usato, è troppo vecchio, uno più recente lo ha sostituito, oppure non è stato copiato per intero.'
    };

    /** The body the password confirm route takes beside its token. */
    const PASSWORDS = { password: REPLACEMENT_PASSWORD, passwordConfirm: REPLACEMENT_PASSWORD };

    it.each([
        [
            'password',
            '/account/password/reset/confirm',
            'This link no longer works.',
            'Questo link non funziona più.'
        ],
        [
            'address confirmation',
            '/account/email-verification/confirm',
            `${DEAD.en} Sign in: if it still needs confirming, you can ask for a new link there. If signing in is refused, use the newest mail asking you to confirm the address or "Forgot password?", or contact us.`,
            `${DEAD.it} Accedi: se l'indirizzo è ancora da confermare, lì puoi chiedere un nuovo link. Se l'accesso viene rifiutato, usa l'email più recente che ti chiede di confermare l'indirizzo o "Password dimenticata?", oppure contattaci.`
        ],
        [
            'new address',
            '/account/email-change/confirm',
            `${DEAD.en} Sign in: your profile shows your address, and can send a new link if one is still waiting. If signing in is refused, use the newest mail asking you to confirm the address, or contact us.`,
            `${DEAD.it} Accedi: il tuo profilo mostra il tuo indirizzo e, se uno è ancora in attesa, può inviare un nuovo link. Se l'accesso viene rifiutato, usa l'email più recente che ti chiede di confermare l'indirizzo, oppure contattaci.`
        ],
        [
            'undo',
            '/account/email-change/undo',
            `${DEAD.en} Look for a newer mail from us, or contact us.`,
            `${DEAD.it} Cerca un'email più recente da parte nostra, oppure contattaci.`
        ],
        [
            'restore',
            '/account/restore',
            `${DEAD.en} Sign in: if there is still time, you can keep it.`,
            `${DEAD.it} Accedi: se c'è ancora tempo, puoi tenere l'account.`
        ]
    ])('says, for the %s link, why it may be dead and what to do', async (_name, route, en, it) => {
        const body = {
            token: 'never-issued',
            ...(route === '/account/password/reset/confirm' && PASSWORDS)
        };

        const english = await api().post(route).set('Accept-Language', 'en').send(body);
        const italian = await api().post(route).set('Accept-Language', 'it').send(body);

        expect([english.status, italian.status]).toEqual([422, 422]);
        expect(english.body.errors[0].message).toBe(en);
        expect(italian.body.errors[0].message).toBe(it);
    });
});

/** A sign-up through the service, as `POST /account/signup` parses it. */
const signUp = (email: string) =>
    accountService.signup(
        {
            email,
            username: 'newcomer',
            password: PASSPHRASE_PASSWORD,
            passwordConfirm: PASSPHRASE_PASSWORD,
            termsAccepted: true
        },
        testCallerContext
    );

/** The token of the link in the last mail queued. */
const lastMailedToken = (): string => {
    const calls = (mailerPort.enqueueEmail as jest.Mock).mock.calls as [
        unknown,
        string,
        { linkUrl: string }
    ][];
    return calls.at(-1)?.[2].linkUrl.split('#token=', 2)[1] ?? '';
};

/** What a sign-up stored on the account. */
const storedFor = (email: string) => userRepository.findOne({ email });

describe('the clock of a new sign-up', () => {
    // Far ahead: the database's own TTL index would delete a link dated before today.
    beforeEach(() => freezeDate(new Date('2030-01-01T09:00:00Z')));

    afterEach(() => jest.useRealTimers());

    it('stores the lock on day 7 and the reminders on days 3 and 6', async () => {
        await signUp('clock@example.com');

        const stored = await storedFor('clock@example.com');
        expect(stored?.unverifiedDueAt).toEqual(new Date('2030-01-08T09:00:00Z'));
        expect(stored?.unverifiedRemindersDue).toEqual([
            new Date('2030-01-04T09:00:00Z'),
            new Date('2030-01-07T09:00:00Z')
        ]);
    });

    it('mails a link that still works on day 36, long past the 24 hours', async () => {
        const signedUp = asSuccess(await signUp('patient@example.com'));
        // What `POST /account/signup` does with the account it made.
        await accountService.sendVerificationEmail(signedUp.data, testCallerContext);
        const token = lastMailedToken();

        advanceDate(36 * 24 * 60 * 60 * 1000);
        const response = await confirmEmailVerification(token, testCallerContext);

        expect(response.success).toBe(true);
    });

    it('tells both dates in the sign-up mail', async () => {
        const signedUp = asSuccess(await signUp('told@example.com'));

        await accountService.sendVerificationEmail(signedUp.data, testCallerContext);

        const mail = (mailerPort.enqueueEmail as jest.Mock).mock.calls.at(-1) as [
            unknown,
            string,
            { intro: string }
        ];
        expect(mail[2].intro).toContain('January 8, 2030');
        expect(mail[2].intro).toContain('February 7, 2030');
    });

    it('stores neither date with delete days 0', async () => {
        setEnvironment({ NODE_UNVERIFIED_DELETE_DAYS: '0' });

        await signUp('off@example.com');

        const stored = await storedFor('off@example.com');
        expect(stored?.unverifiedDueAt).toBeUndefined();
        expect(stored?.unverifiedRemindersDue).toBeUndefined();
    });
});
