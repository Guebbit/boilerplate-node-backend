/**
 * @module
 * What a session answer carries beyond its credential: the caller's abilities, the idle clock and,
 * on a sign-in, the account itself — so a client needs no follow-up read.
 *
 * Used by:  `GET /account`, the sign-in answers (login, its second step, restore) and refresh.
 * One rule: the client's copy of the abilities has NO authority. It decides what to RENDER, never
 *           what is allowed; every request is re-evaluated server-side.
 *
 * @see docs/modules/account.md#the-pipeline
 */

import { packRules } from '@casl/ability/extra';
import { buildAbility } from '@kernel/ability';
import { grantableRoles } from '@modules/access';
import {
    callerInScope,
    permissionModelVersion,
    staffRoleWithheld,
    PERMISSION_RULES
} from '@kernel/permissions';
import type { AppModule } from '@kernel/registry';
import type { UserDocument } from '@modules/users';
import { accountUserService } from '@modules/users/friends/account';
import type {
    Abilities,
    Account,
    AccountView,
    AuthContext,
    AuthTokens,
    PackedRules,
    SessionActivity
} from '@types';
import { accountConfig } from '../config';
import { idleLimitMilliseconds, isStaff, staffCapEndsAt } from './idle';
import { resolveOwner, resolveProof } from './auth-context';
import type { IssuedSession } from './strategy';

/**
 * The permission model's own version.
 *
 * Bumped when the RULES change, not when a role does — a client caches these, and this is what
 * tells it the cache is about a different model rather than merely a different person. A
 * fingerprint of the declared set (see {@link permissionModelVersion}) rather than typed in or a
 * plain count, so a rule rename or swap cannot be forgotten either: only reordering the same set
 * leaves it unchanged, and editing a role never touches it at all.
 */
const modelVersion = permissionModelVersion(PERMISSION_RULES.map((entry) => entry.id));

/**
 * One scope's rules, in CASL's wire format.
 *
 * `packRules` is CASL's own: a tuple per rule with trailing absent members dropped, which is what
 * makes shipping a few dozen of them cheap. The frontend calls `unpackRules` and builds the same
 * `Ability` this server just built.
 * https://casl.js.org/v6/en/cookbook/cache-rules/
 *
 * @param caller - the caller as resolved in ONE scope; never both at once
 */
const rulesFor = (caller: Parameters<typeof buildAbility>[0]): PackedRules =>
    /**
     * The contract cannot spell a CASL tuple (OpenAPI has no tuple), so it declares each position as
     * `string | 0 | 1 | object`. CASL's own tuple type admits `undefined` in the conditions slot
     * only
     * because `RawRule.conditions` is optional; `packRules` writes `0` there (`conditions || 0`)
     * and
     * pops trailing falsy members, so no `undefined` is ever produced and the cast only narrows.
     */
    packRules(buildAbility(caller).rules) as PackedRules;

/**
 * The caller's rules in BOTH scopes, as two separate lists.
 *
 * Both, because a request acts in one scope and a CLIENT renders from two: the tenant's screens read
 * tenant keys, the health dashboard reads `read:ObservabilitySnapshot`, and they share one
 * navigation. The two lists stay apart, because the model refuses to let either satisfy the other.
 *
 * @param context - the resolved signed-in caller
 */
const abilitiesOf = (context: AuthContext): Abilities => {
    const tenant = callerInScope(context, 'tenant');
    return {
        // Absent rather than null for a caller with no tenant: the contract has no nullable field.
        ...(tenant.tenantId ? { tenantId: tenant.tenantId } : {}),
        tenant: rulesFor(tenant),
        platform: rulesFor(callerInScope(context, 'platform')),
        // Same rule as the 409 the user writes answer, so the two cannot drift.
        grantableRoles: grantableRoles('tenant', tenant.permissions),
        secondFactorRequired: staffRoleWithheld(context),
        version: modelVersion
    };
};

/**
 * Whole seconds from `now` to `until`, rounded DOWN so a client's countdown never outlasts the
 * server's, and never below zero.
 */
const secondsUntil = (until: number, now: number): number =>
    Math.max(0, Math.floor((until - now) / 1000));

/**
 * The session's idle clock as it stands now.
 *
 * With no clock on the context (a sign-in answer, which no session has judged yet) the session is
 * brand new, so both countdowns are whole.
 *
 * @param context - the resolved signed-in caller
 * @returns the timeout and its remaining seconds are absent for a caller no idle timeout applies
 *   to (a personal token has no session, so only `lastActiveAt` is answered); the lifetime
 *   remainder is absent for a customer or with the cap off
 */
export const activityOf = (context: AuthContext): SessionActivity => {
    const now = Date.now();
    if (context.tokenRules) return { lastActiveAt: new Date(now).toISOString() };
    const limitMilliseconds = idleLimitMilliseconds(context.roles);
    const lastActive = context.sessionClock?.lastActiveAt.getTime() ?? now;
    const capEndsAt = staffCapEndsAt(
        context.sessionClock?.startedAt ?? new Date(now),
        context.roles
    );
    return {
        lastActiveAt: new Date(now).toISOString(),
        ...(limitMilliseconds > 0 && {
            idleTimeoutSeconds: limitMilliseconds / 1000,
            idleRemainingSeconds: secondsUntil(lastActive + limitMilliseconds, now)
        }),
        ...(capEndsAt && { lifetimeRemainingSeconds: secondsUntil(capEndsAt.getTime(), now) })
    };
};

/**
 * What `account` itself fills in the answer: the account's own fields, `abilities`, `activity` and
 * `unverifiedLockAt`. A module's part cannot name them, so it can never overwrite one.
 */
type BaseAccountKeys = keyof Account | 'abilities' | 'activity' | 'unverifiedLockAt';

/**
 * What one module's `accountView` may answer: members of `AccountView` that `account` does not
 * fill, plus the base keys as `never` so none can be set. A mapped type, not `Partial<Omit<…>>`,
 * so a build where no module adds a member does not resolve it to the empty object type.
 */
type AccountViewPart = {
    [K in Exclude<keyof AccountView, BaseAccountKeys>]?: AccountView[K];
} & Partial<Record<BaseAccountKeys, never>>;

/**
 * Adds `accountView` to the kernel's module type: only `account` reads it, so a build without
 * `account` neither has the field nor the contract type behind it.
 */
declare module '@kernel/registry' {
    interface AppModule {
        /**
         * What this module adds to the account answer: `GET /account` and the three sign-in answers
         * (`AuthTokens.account`). `account` merges every module's answer for the signed-in person, so it
         * names no module. The members must be the ones this module's own `openapi.root.yaml` adds to the
         * contract's `AccountView`, the same rule as `publicConfig`, so a build without the module
         * neither answers nor declares them. Rejecting fails the whole answer. Most modules add nothing.
         *
         * @param userId - whose account the answer is about
         * @see docs/build/contract-fragmentation-other-bundles.md#extending-another-modules-contract
         */
        accountView?: (userId: string) => Promise<AccountViewPart>;
    }
}

/** The members other modules add to the account answer, empty until the app tier supplies them. */
let accountViews: readonly NonNullable<AppModule['accountView']>[] = [];

/**
 * Declare the modules' account-view parts, replacing any previous list. Called once at boot, from
 * `../module.ts`'s `onRegistered`; tests call it again to install a fixture and to restore an empty one.
 *
 * @param registered - every enabled module's `accountView`
 */
export const setAccountViews = (
    registered: readonly NonNullable<AppModule['accountView']>[]
): void => {
    accountViews = registered;
};

/**
 * The earliest moment this account can be locked because nobody confirmed its address. The stored
 * date alone is not enough: until the job's next run it outlives a staff role, the lock being
 * switched off, and its own moment.
 *
 * @param user - the account
 * @param roles - the caller's roles; staff are never locked
 * @returns the moment, or `undefined` when no lock is planned
 * @see docs/understand/data-retention-accounts.md#never-confirmed-locked-then-erased
 */
const unverifiedLockOf = (
    { verifiedAt, unverifiedDueAt }: Pick<UserDocument, 'verifiedAt' | 'unverifiedDueAt'>,
    roles: AuthContext['roles']
): Date | undefined =>
    accountConfig().NODE_UNVERIFIED_DELETE_DAYS > 0 &&
    !verifiedAt &&
    !isStaff(roles) &&
    unverifiedDueAt &&
    unverifiedDueAt.getTime() > Date.now()
        ? unverifiedDueAt
        : undefined;

/**
 * What `GET /account` answers: the account plus the abilities, the idle clock and the lock date of
 * an unconfirmed address, and whatever other modules add for this person (see
 * `AppModule.accountView`).
 *
 * @param user - the account, as the users module reads it (with its pending email)
 * @param context - the resolved signed-in caller
 */
export const accountViewOf = (user: UserDocument, context: AuthContext): Promise<AccountView> =>
    Promise.all(accountViews.map((part) => part(context.id))).then((parts) => {
        const lockAt = unverifiedLockOf(user, context.roles);
        const view: AccountView = {
            ...accountUserService.toAccount(user, context.roles.tenant),
            abilities: abilitiesOf(context),
            activity: activityOf(context),
            ...(lockAt && { unverifiedLockAt: lockAt.toISOString() })
        };
        // Each module's members are ones the base answer lacks, so merge order decides nothing.
        for (const part of parts) Object.assign(view, part);
        return view;
    });

/**
 * The abilities a refresh answers with, so a role granted mid-session shows within one refresh.
 *
 * @param userId - whose session was refreshed
 * @returns `undefined` when the account may no longer authenticate
 */
export const abilitiesOfUser = (userId: string): Promise<Abilities | undefined> =>
    resolveOwner(userId).then((context) => (context ? abilitiesOf(context) : undefined));

/**
 * The sign-in answer: the minted credential plus the account view, so no follow-up read is needed.
 *
 * @param issued - what the session strategy minted
 * @param userId - whose session it is
 * @param proof - how and when the sign-in was proved (the new session's own `amr`)
 * @returns the credential alone when the account vanished between the mint and this read
 */
export const withAccountView = (
    issued: IssuedSession,
    userId: string,
    proof: { amr: readonly string[]; provedAt: number; epoch: number }
): Promise<AuthTokens> =>
    Promise.all([
        resolveProof(userId, {
            authTime: Math.floor(proof.provedAt / 1000),
            amr: proof.amr,
            epoch: proof.epoch
        }),
        accountUserService.findByIdWithPendingEmail(userId)
    ]).then(([context, user]) =>
        context && user
            ? accountViewOf(user, context).then((account) => ({ ...issued, account }))
            : issued
    );
