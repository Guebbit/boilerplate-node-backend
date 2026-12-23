/**
 * @module
 * From "this session proved itself at `authTime` as `amr`" to the `AuthContext` a guard reads —
 * the half of resolving a request that both session modes share. The mode only decides how a
 * credential becomes a proof; what a proof means (the account may still sign in, the epoch has not
 * passed it, the roles it holds right now) is decided here, once.
 */

import { accessService } from '@modules/access';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { accountUserService } from '@modules/users/friends/account';
import type { UserDocument } from '@modules/users';
import type { AuthContext } from '@types';
import { sessionEnded } from '../domain/epoch';

/** What a session has proved: when the account last actually proved itself, how, and against which epoch. */
export interface SessionProof {
    /** Epoch seconds of the last real proof — copied forward on a refresh, renewed only by reauth. */
    authTime: number;
    /** How it was proved, RFC 8176 values. */
    amr: readonly string[];
    /** The account's session epoch (ms) the session was proved under; absent on a row that has none. */
    epoch: number | undefined;
}

/**
 * The caller context of an account that may authenticate, carrying `proof`. Roles are read fresh:
 * the stored memberships are what a role assignment actually IS — the user document carries no
 * `role` of its own.
 *
 * @param user - the account, as `findAuthenticatableById` returned it
 * @param proof - what the credential proved
 */
const contextOf = (user: UserDocument, proof: Omit<SessionProof, 'epoch'>): Promise<AuthContext> =>
    accessService.rolesOf(user.id, DEPLOYMENT_TENANT_ID).then((roles): AuthContext => ({
        id: user.id,
        email: user.email,
        username: user.username,
        /**
         * `rolesOf`'s membership lookup, with no fallback: a staff role lives in exactly one
         * place. `null` in either scope means genuinely no role there, which `keysInScope`
         * (`kernel/permissions.ts`) turns into the audience's keys alone (tenant) or an
         * empty set (platform), never a guess.
         */
        roles,
        /**
         * The one site this deployment is — a fixed constant, never anything the request
         * could name.
         */
        tenantId: DEPLOYMENT_TENANT_ID,
        imageUrl: user.imageUrl,
        authTime: proof.authTime,
        amr: [...proof.amr],
        /**
         * Read fresh, like `analyticsConsent`: arming or removing a factor applies to the
         * very next request, whatever the session carries.
         */
        twoFactorArmed: user.twoFactorEnabledAt !== undefined,
        authenticatorArmed: user.authenticatorEnabledAt !== undefined,
        /**
         * Read fresh like the factor above: verifying the address makes the account a
         * customer on its very next request, with no role to promote.
         */
        verified: Boolean(user.verifiedAt),
        /**
         * A consent WITHDRAWAL has to apply to the very next event, not wait for the
         * caller to log in again. Left out until the account has answered, so a banner
         * choice made before sign-in still counts, but never over a stored answer.
         */
        ...(user.analyticsConsentAt === undefined
            ? {}
            : { analyticsConsent: user.analyticsConsent === true })
    }));

/**
 * Resolve an account and its proof into the caller context, or `undefined` when nobody may act.
 *
 * Scoped, not `findById`: a deactivated or soft-deleted account stops authenticating on its very
 * next request, not merely at its next login. A session whose epoch the account no longer holds is
 * refused exactly like an unknown account, so nothing downstream tells them apart. The context
 * carries that epoch, so a credential write can be refused when the session ended meanwhile.
 *
 * @param userId - the account the session belongs to
 * @param proof - what the session proved
 * @returns the caller context, or `undefined` for an account that may not authenticate
 */
export const resolveProof = (
    userId: string,
    proof: SessionProof
): Promise<AuthContext | undefined> =>
    accountUserService.findAuthenticatableById(userId).then((user) => {
        if (!user || sessionEnded(proof.epoch, user)) return undefined;
        return contextOf(user, proof).then((context) => ({
            ...context,
            sessionEpoch: proof.epoch
        }));
    });

/**
 * The caller context of the account a personal token belongs to, or `undefined` when it may not
 * authenticate (banned, removed, waiting for deletion). The same context a session gets, minus
 * the epoch check and the epoch itself: a token outlives every session, and only the owner's
 * account state decides. The kernel then overrides the proof (`authTime: 0`, no `amr`), so a
 * token never counts as a login.
 *
 * @param userId - the token's owner
 */
export const resolveOwner = (userId: string): Promise<AuthContext | undefined> =>
    accountUserService
        .findAuthenticatableById(userId)
        .then((user) => (user ? contextOf(user, { authTime: 0, amr: [] }) : undefined));

/**
 * Whether a session proved under `epoch` still counts: its account may authenticate and still holds
 * that epoch. The check a credential's maker asks again after its insert, to catch a session that
 * ended while it ran.
 *
 * @param userId - the session's account
 * @param epoch - the account's session epoch the session was proved under, ms
 */
export const sessionIsCurrent = (userId: string, epoch: number): Promise<boolean> =>
    accountUserService
        .findAuthenticatableById(userId)
        .then((user) => user !== null && !sessionEnded(epoch, user));
