/**
 * @module
 * The user collection's persistence layer: standard CRUD from the repository factory, plus the
 * credential and token operations `account` needs from the other side of the domain-primitives
 * edge.
 *
 * @see docs/modules/users.md#the-pipeline
 */

import {
    reencryptOf,
    type ReencryptSpec,
    type ReencryptReport
} from '@infrastructure/security/reencrypt';
import { AUTHENTICATABLE_FILTER } from './authenticatable';
import {
    ARMED_AUTHENTICATOR,
    swapAuthenticatorPipeline,
    twoFactorWritePipeline,
    type AuthenticatorSwap,
    type TwoFactorWrite,
    type TwoFactorWriteOutcome
} from './two-factor-write';
import { userModel, applyUserTransform, DELIVERED_CODE_FIELDS } from './model';
import type {
    UserDocument,
    OAuthAccount,
    UserWire,
    MfaReservation,
    DeliveredCodeSlot,
    DeliveredCodeState
} from './model';
import { trusted } from 'mongoose';
import type { UpdateQuery, QueryFilter, UpdateWriteOpResult, ClientSession, Types } from 'mongoose';
import { fencedSave } from '@infrastructure/persistence/versioning';
import { EXTERNAL_KEY_QUERY } from '@infrastructure/persistence/external-key-query';
import {
    createRepository,
    toObjectId,
    type Repository
} from '@infrastructure/persistence/create-repository';
import type { ImageWriteback } from '@infrastructure/adapters/image.worker';
import { imageWritebackFor } from '@infrastructure/persistence/image-writeback';
import { DAY_MS } from '@domain-primitives/time';

/**
 * `password`, the 2FA secret fields, `reauthCode`, `oauthAccounts` and `pendingEmail` are
 * `select: false` on the schema, so plain finders never load them. `findByIdWithCredentials`,
 * `findOneWithCredentials` and the sign-in finders are the ONLY sanctioned way to get them back,
 * keeping re-selection in one place instead of scattered `.select('+password')` calls.
 */
const CREDENTIAL_FIELDS =
    '+password +twoFactorMethods +pendingAuthenticator +twoFactorBackupCodes +twoFactorBackupCodeSalt +reauthCode +oauthAccounts +pendingEmail +previousEmail +emailUndoUntil +emailChangeRequestedAt';

/**
 * A user's last proof of life, as an aggregation `$expr`: `lastActiveAt` (stamped on every session
 * mint and refresh, see `touchLastActive`, and by a staff restore), or `createdAt` for an account
 * that never signed in.
 * An API key's use is nobody's activity: a key acts as itself.
 * `$max` ignores a missing field. Shared by every `findInactive*` query below so "how recently was
 * this account used" is answered once rather than reimplemented per query and drifting.
 */
const LAST_ACTIVE_EXPR = { $max: ['$lastActiveAt', '$createdAt'] };

/**
 * The account that still holds `email` for its undo link: the address was moved away from it and
 * the link to take it back is live.
 */
const reservedBy = (email: string) => ({
    previousEmail: email,
    emailUndoUntil: trusted({ $gt: new Date() })
});

/** The two dates of an account `reap:unverified-accounts` follows. */
export type UnverifiedDates = Pick<UserDocument, 'unverifiedDueAt' | 'unverifiedRemindersDue'>;

/** What decides when and for how long the wrong-code window locks — `account`'s call, passed on every reservation. */
export interface MfaLockPolicy {
    /** Reservations a window may hand out before it locks. */
    maxFailures: number;
    /** How long the first lock of a run lasts; each further one doubles it. */
    lockMs: number;
    /** The longest a lock may last. */
    lockMaxMs: number;
}

/** The three fields a 2FA write is read back through: enough to learn its outcome with no second read. */
interface StoredTwoFactorOutcome {
    twoFactorEnabledAt?: Date;
    twoFactorBackupCodeSalt?: string;
    twoFactorBackupCodes?: string[];
}

/**
 * Options of a 2FA pipeline write. `updatePipeline: true` is Mongoose's opt-in to an
 * aggregation-pipeline update, `returnDocument: 'after'` gives the document as written, and
 * `projection` keeps it to the three derived fields. `timestamps: false`: a factor's bookkeeping
 * is not an edit of the account.
 * https://mongoosejs.com/docs/api/model.html#Model.findOneAndUpdate()
 */
const writeOptions = (session?: ClientSession) => ({
    timestamps: false,
    updatePipeline: true,
    returnDocument: 'after' as const,
    projection: { twoFactorEnabledAt: 1, twoFactorBackupCodeSalt: 1, twoFactorBackupCodes: 1 },
    session
});

/** A stored 2FA state as the outcome a caller reads, or `undefined` when the write matched nothing. */
const outcomeOf = (stored: StoredTwoFactorOutcome | null): TwoFactorWriteOutcome | undefined =>
    stored
        ? {
              enabledAt: stored.twoFactorEnabledAt,
              backupCodeSalt: stored.twoFactorBackupCodeSalt,
              backupCodeCount: stored.twoFactorBackupCodes?.length ?? 0
          }
        : undefined;

/** One day in milliseconds: the throttle of the activity stamp. */
const ACTIVITY_THROTTLE_MS = DAY_MS;

/**
 * Whether the reaper has not yet warned an account for its CURRENT stretch of inactivity: never
 * warned, or active again since the warning. The second half is what lets a returning user be
 * warned again later without a write on login.
 */
const NOT_WARNED_THIS_STRETCH = {
    $or: [
        { $eq: [{ $type: '$inactivityWarnedAt' }, 'missing'] },
        { $gt: [LAST_ACTIVE_EXPR, '$inactivityWarnedAt'] }
    ]
};

/**
 * Stamp the account's `lastActiveAt`, at most once a day: the filter matches only an account
 * with no stamp yet or one older than the throttle. `$max` keeps the stamp from ever moving
 * backwards; `timestamps: false`, since activity is not an edit of the profile.
 */
const stampDaily = (id: string, now: Date) =>
    userModel
        .updateOne(
            {
                _id: toObjectId(id),
                $or: [
                    { lastActiveAt: { $exists: false } },
                    { lastActiveAt: { $lt: new Date(now.getTime() - ACTIVITY_THROTTLE_MS) } }
                ]
            },
            { $max: { lastActiveAt: now } },
            { timestamps: false }
        )
        .exec()
        .then(() => undefined);

/** One delivered-code field. */
type CodeField = (typeof DELIVERED_CODE_FIELDS)[number];

/**
 * The filter that finds one delivered code's slot on an account. A step-up code sits at
 * `reauthCode.*`; a method's code sits inside its array entry, matched together by `$elemMatch`
 * so every condition holds for the SAME entry (and `$` in the update points at it).
 *
 * @param id - the account
 * @param slot - which code
 * @param conditions - the field conditions, built with the path function it is handed
 */
const codeSlotFilter = (
    id: string,
    slot: DeliveredCodeSlot,
    conditions: (field: (name: CodeField) => string) => Record<string, unknown>
): QueryFilter<UserDocument> =>
    slot.kind === 'reauth'
        ? { _id: toObjectId(id), ...conditions((name) => `reauthCode.${name}`) }
        : {
              _id: toObjectId(id),
              twoFactorMethods: {
                  $elemMatch: { method: slot.method, ...conditions((name) => name) }
              }
          };

/** The update path of one delivered-code field in a slot. */
const codeSlotPath = (slot: DeliveredCodeSlot, name: CodeField): string =>
    slot.kind === 'reauth' ? `reauthCode.${name}` : `twoFactorMethods.$.${name}`;

/**
 * {@link AUTHENTICATABLE_FILTER} for a query that also sanitizes its filter: the operator in it is
 * ours, so it is marked `trusted()` and survives the sanitizing that wipes an outsider's.
 * https://mongoosejs.com/docs/api/mongoose.html#Mongoose.prototype.trusted()
 */
const TRUSTED_AUTHENTICATABLE_FILTER = {
    active: trusted({ ...AUTHENTICATABLE_FILTER.active }),
    deletedAt: AUTHENTICATABLE_FILTER.deletedAt
};

/**
 * An account `reap:unverified-accounts` may still warn or lock: it can sign in and nobody has
 * proven its address.
 */
const OPEN_UNCONFIRMED_FILTER = { ...AUTHENTICATABLE_FILTER, verifiedAt: null } as const;

/** An account that job locked and may erase: our lock, still unconfirmed and not banned. */
const lockedUnverified = (now: Date) => ({
    active: { $ne: false },
    deletedBy: 'unverified' as const,
    verifiedAt: null,
    unverifiedDueAt: { $lte: now }
});

/** Unsets the two dates of that job. */
const UNSET_UNVERIFIED_DATES = { unverifiedDueAt: '', unverifiedRemindersDue: '' } as const;

/**
 * Who may be offered a sign-in: {@link TRUSTED_AUTHENTICATABLE_FILTER}'s accounts, plus an
 * owner-scheduled deletion still inside its grace (it is offered the restore, never a session).
 * The `$or` operators are ours, so they are marked `trusted()` like the filter above.
 *
 * @param now - the moment `purgeAt` is judged against
 */
const trustedSignInFilter = (now: Date) => ({
    active: TRUSTED_AUTHENTICATABLE_FILTER.active,
    $or: [{ deletedAt: null }, { deletedBy: 'owner' as const, purgeAt: trusted({ $gt: now }) }]
});

/** Clear `fields` on every account matching `where`, and answer how many changed. No edit stamp. */
const unsetOnEvery = (
    where: QueryFilter<UserDocument>,
    fields: Record<string, ''>
): Promise<number> =>
    userModel
        .updateMany(where, { $unset: fields }, { timestamps: false })
        .exec()
        .then(({ modifiedCount }) => modifiedCount);

/** An `$unset` document that clears every field of the code in a slot. */
const clearedCode = (slot: DeliveredCodeSlot): Record<string, ''> =>
    Object.fromEntries(DELIVERED_CODE_FIELDS.map((name) => [codeSlotPath(slot, name), '']));

/**
 * Standard CRUD via the repository factory, plus credential reads and soft-delete scoping. The
 * type is written out because Mongoose's generics are too large for TypeScript to serialize an
 * inferred one at an export boundary (TS7056) — the same reason `Repository` exists.
 */
export const userRepository: Repository<UserDocument, UserWire> & {
    reencrypt: (spec: ReencryptSpec<UserDocument>, dryRun?: boolean) => Promise<ReencryptReport>;
    updateMany: (
        filter: QueryFilter<UserDocument>,
        update: UpdateQuery<UserDocument>
    ) => Promise<UpdateWriteOpResult>;
    findByIdWithCredentials: (id: string, session?: ClientSession) => Promise<UserDocument | null>;
    findOneWithCredentials: (where: QueryFilter<UserDocument>) => Promise<UserDocument | null>;
    findByIdWithPendingEmail: (id: string) => Promise<UserDocument | null>;
    findByIdWithEmailsInFlight: (
        id: string,
        session?: ClientSession
    ) => Promise<UserDocument | null>;
    emailOrPendingEmailTaken: (email: string, excludingId: string) => Promise<boolean>;
    emailTaken: (email: string, session?: ClientSession) => Promise<boolean>;
    findStaffContacts: (ids: readonly string[]) => Promise<UserDocument[]>;
    findAuthenticatableById: (id: string) => Promise<UserDocument | null>;
    findForSignInByEmail: (email: string, now: Date) => Promise<UserDocument | null>;
    findForSignInByOAuthIdentity: (
        provider: string,
        providerId: string,
        now: Date
    ) => Promise<UserDocument | null>;
    clearLapsedPreviousEmail: (now: Date) => Promise<number>;
    linkOAuthAccount: (
        userId: string,
        account: OAuthAccount,
        session?: ClientSession
    ) => Promise<boolean>;
    unlinkOAuthAccount: (
        userId: string,
        provider: string,
        session?: ClientSession
    ) => Promise<boolean>;
    reserveMfaAttempt: (id: string, policy: MfaLockPolicy) => Promise<MfaReservation>;
    countFactorMiss: (id: string) => Promise<number>;
    resetMfaAttempts: (id: string) => Promise<void>;
    bumpSessionEpoch: (id: string, at: Date, session?: ClientSession) => Promise<Date | undefined>;
    claimTotpStep: (id: string, entryId: string, step: number) => Promise<boolean>;
    setPendingAuthenticator: (
        id: string,
        pending: { _id: Types.ObjectId; secret: string; startedAt: Date }
    ) => Promise<boolean>;
    swapAuthenticator: (
        id: string,
        swap: AuthenticatorSwap & { pendingId: string; notBefore: Date },
        session?: ClientSession
    ) => Promise<TwoFactorWriteOutcome | undefined>;
    spendBackupCode: (id: string, digest: string) => Promise<boolean>;
    spendDeliveredCode: (
        id: string,
        slot: DeliveredCodeSlot,
        hash: string,
        now: Date,
        maxAttempts: number
    ) => Promise<boolean>;
    recordDeliveredMiss: (
        id: string,
        slot: DeliveredCodeSlot,
        hash: string,
        maxAttempts: number
    ) => Promise<void>;
    armReauthCode: (id: string, state: DeliveredCodeState) => Promise<boolean>;
    writeTwoFactor: (
        id: string,
        write: TwoFactorWrite,
        session?: ClientSession
    ) => Promise<TwoFactorWriteOutcome | undefined>;
    writebackImage: ImageWriteback;
    touchLastActive: (id: string, now: Date) => Promise<void>;
    markInactivityMinimised: (id: string, at: Date) => Promise<void>;
    markInactivityWarned: (id: string, at: Date) => Promise<void>;
    saveWithoutEdit: (user: UserDocument, session?: ClientSession) => Promise<UserDocument>;
    findInactiveUnminimised: (cutoff: Date) => Promise<UserDocument[]>;
    findInactiveUnwarned: (cutoff: Date) => Promise<UserDocument[]>;
    findWarnedStillInactive: (warnedBefore: Date) => Promise<UserDocument[]>;
    findReaperSoftDeletedPastGrace: (cutoff: Date) => Promise<UserDocument[]>;
    findScheduledDeletionsDue: (now: Date) => Promise<UserDocument[]>;
    restoreScheduledDeletion: (id: string, now: Date, session?: ClientSession) => Promise<boolean>;
    setOwnerDeletionState: (
        id: string,
        schedule: { requestedAt: Date; purgeAt: Date } | null
    ) => Promise<boolean>;
    claimScheduledErasure: (id: string, now: Date, session: ClientSession) => Promise<boolean>;
    forgetUnverifiedClocks: (all: boolean) => Promise<void>;
    dropUnverifiedClock: (id: string, session?: ClientSession) => Promise<void>;
    findUnverifiedWithoutClock: () => Promise<UserDocument[]>;
    startUnverifiedClock: (id: string, clock: UnverifiedDates) => Promise<void>;
    findUnverifiedReminderDue: (now: Date) => Promise<UserDocument[]>;
    claimUnverifiedReminder: (
        id: string,
        now: Date,
        session: ClientSession
    ) => Promise<UserDocument | null>;
    findUnverifiedToLock: (now: Date) => Promise<UserDocument[]>;
    claimUnverifiedLock: (
        id: string,
        dates: { now: Date; eraseAt: Date },
        session: ClientSession
    ) => Promise<boolean>;
    findUnverifiedToErase: (now: Date) => Promise<UserDocument[]>;
    claimUnverifiedErasure: (id: string, now: Date, session: ClientSession) => Promise<boolean>;
    postponeUnverified: (
        id: string,
        until: Date,
        session: ClientSession
    ) => Promise<Date | undefined>;
    endUnverifiedClock: (id: string, session: ClientSession) => Promise<void>;
} = {
    reencrypt: reencryptOf(userModel),
    ...createRepository<UserDocument, UserWire>(userModel, {
        transform: applyUserTransform,
        searchable: {
            objectIds: { id: '_id' },
            text: ['email', 'username'],
            regex: { email: 'email', username: 'username' },
            /**
             * `active` filters the real column, not `deletedAt: { $exists: … }`: "show me
             * deactivated accounts" and "show me deleted accounts" are different questions.
             */
            /**
             * No `role` filter here: the document carries no `role` column to match against —
             * see `@modules/access`. Filtering a search by role needs a two-step resolve
             * (membership rows holding that role, then the users among those ids) that this
             * generic `exact` filter can't express; deliberately not rebuilt yet.
             */
            booleans: { active: 'active' },
            softDelete: 'deletedAt',
            sortable: { createdAt: 'createdAt', email: 'email', username: 'username' }
        }
    }),

    /**
     * Update multiple user documents matching the filter.
     */
    updateMany: (filter: QueryFilter<UserDocument>, update: UpdateQuery<UserDocument>) =>
        userModel.updateMany(filter, update).exec(),

    /**
     * Fetch a user by id WITH its credential fields. Use only where they are actually needed.
     */
    findByIdWithCredentials: (id: string, session?: ClientSession) =>
        userModel
            .findById(id)
            .select(CREDENTIAL_FIELDS)
            .session(session ?? null)
            .exec(),

    /**
     * Fetch the first user matching the filter WITH its credential fields.
     */
    findOneWithCredentials: (where: QueryFilter<UserDocument>) =>
        userModel.findOne(where).setOptions(EXTERNAL_KEY_QUERY).select(CREDENTIAL_FIELDS).exec(),

    /**
     * Fetch a user by id WITH `pendingEmail` — for the caller's own profile
     * (`GET /account`), which shows a pending change as a banner but has no other use for
     * `password`/2FA material, unlike {@link findByIdWithCredentials}'s callers.
     */
    findByIdWithPendingEmail: (id: string) => userModel.findById(id).select('+pendingEmail').exec(),

    /**
     * Fetch a user by id WITH both in-flight addresses (`pendingEmail`, `previousEmail`), which
     * are `select: false`. The erasure reads both to find held mail, the export to show them.
     *
     * @param session - the erasure's transaction, so the read sees what the erasure sees
     */
    findByIdWithEmailsInFlight: (id: string, session?: ClientSession) =>
        userModel
            .findById(id)
            .select('+pendingEmail +previousEmail')
            .session(session ?? null)
            .exec(),

    /**
     * Whether `email` already backs another account: its proven `email`, its `pendingEmail` in
     * flight, or an address reserved for its undo ({@link reservedBy}). The REQUEST-TIME half of
     * the collision rule; `users_pending_email` and `users_email` (both unique) are the swap-time
     * half, since the swap comes later and only the indexes are still there for both: up to 24 hours
     * for a confirmed account, up to seven days past the planned erasure for one never confirmed.
     *
     * @see docs/modules/account.md#proving-an-address
     * @param email - the address being requested
     * @param excludingId - the caller's own id, so re-requesting the address already pending for
     *   THEM doesn't read as a collision
     */
    emailOrPendingEmailTaken: (email: string, excludingId: string) =>
        userModel
            .exists({
                _id: trusted({ $ne: toObjectId(excludingId) }),
                $or: [{ email }, { pendingEmail: email }, reservedBy(email)]
            })
            .setOptions(EXTERNAL_KEY_QUERY)
            .then((match) => match !== null),

    /**
     * Whether any account holds this email, as its address or reserved for its undo
     * ({@link reservedBy}). The duplicate-email check of everything that creates or takes an
     * address; it often comes from a request body.
     *
     * @param email - the address, already normalised
     * @param session - a write's transaction, when the answer must hold inside it
     */
    emailTaken: (email: string, session?: ClientSession) =>
        userModel
            .exists({ $or: [{ email }, reservedBy(email)] })
            .session(session ?? null)
            .setOptions(EXTERNAL_KEY_QUERY)
            .then((match) => match !== null),

    /**
     * The live, enabled accounts among `ids` that have an authenticator app armed. Only those can
     * use a staff role (it is withheld without one), so only those can act on a staff notice.
     *
     * @param ids - candidate account ids
     */
    findStaffContacts: (ids: readonly string[]) =>
        userModel
            .find({
                _id: trusted({ $in: ids.map((id) => toObjectId(id)) }),
                ...TRUSTED_AUTHENTICATABLE_FILTER,
                authenticatorEnabledAt: trusted({ $exists: true })
            })
            .select('email locale')
            .exec(),

    /**
     * Fetch a user by id, but only if the account may still authenticate — `active` is not
     * `false` and `deletedAt` is unset. The narrower sibling of `findById`: `account`'s session,
     * auth and delete paths call it (`friends/account.ts`), since every OTHER `findById` call in
     * the codebase deliberately needs the unscoped read (a deactivated account in the admin panel,
     * a payer who no longer exists, historical work attached to a gone user). Named for the
     * question it answers, like `findByIdWithCredentials`.
     */
    findAuthenticatableById: (id: string) =>
        /**
         * `id` as given: Mongoose casts it and a malformed one rejects (a client error upstream),
         * where `toObjectId` would throw before any promise exists.
         */
        userModel.findOne({ _id: id, ...AUTHENTICATABLE_FILTER }).exec(),

    /**
     * Fetch the account a sign-in by email may be about: one that may authenticate, or one whose
     * owner scheduled its deletion and is still inside the grace ({@link trustedSignInFilter}).
     * The caller tells them apart with `isAuthenticatable` / `isRestorable`. WITH credential fields
     * (`select: false`), since the caller is always about to compare a password hash.
     * `login` (`account/services/login.ts`) is the only caller.
     */
    findForSignInByEmail: (email: string, now: Date) =>
        userModel
            .findOne({ email, ...trustedSignInFilter(now) })
            .setOptions(EXTERNAL_KEY_QUERY)
            .select(CREDENTIAL_FIELDS)
            .exec(),

    /**
     * The account already linked to a federated identity, under the same sign-in filter as
     * {@link findForSignInByEmail}, credential fields included: the caller may build a 2FA
     * challenge off `twoFactorMethods` right after.
     */
    findForSignInByOAuthIdentity: (provider: string, providerId: string, now: Date) =>
        userModel
            .findOne({
                'oauthAccounts.provider': provider,
                'oauthAccounts.providerId': providerId,
                ...trustedSignInFilter(now)
            })
            .setOptions(EXTERNAL_KEY_QUERY)
            .select(CREDENTIAL_FIELDS)
            .exec(),

    /**
     * Forget what an ended undo window left: the old address, its dates, and a change still waiting
     * when the window ended. Kept past the link, all of it is personal data kept for nothing. An
     * old address with no date is forgotten too: nothing reserves it. Nightly job only: an
     * unindexed whole-collection `updateMany`.
     *
     * @param now - the moment a window is compared against
     * @returns how many accounts were cleared
     */
    clearLapsedPreviousEmail: (now: Date) => {
        const dates = {
            previousEmail: '',
            emailUndoUntil: '',
            emailChangeRequestedAt: ''
        } as const;

        // The two filters cannot match one account: the first requires the date, the second its absence.
        return Promise.all([
            unsetOnEvery(
                { emailUndoUntil: trusted({ $lte: now }) },
                { ...dates, pendingEmail: '' }
            ),
            unsetOnEvery(
                {
                    previousEmail: trusted({ $exists: true }),
                    emailUndoUntil: trusted({ $exists: false })
                },
                dates
            )
        ]).then(([lapsed, undated]) => lapsed + undated);
    },

    /**
     * Link a provider identity to an account — atomic `$push`, never read-modify-write, same rule
     * every array write here follows: `oauthAccounts` is `select: false`, so the document
     * `account/services/oauth.ts` already holds never carries the array to mutate in place.
     *
     * The link vouches for NOTHING: it never sets `verifiedAt` or promotes `unverified` on the
     * provider's word alone — that would be exactly the account-takeover vector this repo
     * refuses. `loginOrCreateFromOAuth` only ever reaches here for an account that already proved
     * the address itself, so there is nothing left for a second write to promote.
     */
    linkOAuthAccount: (userId: string, account: OAuthAccount, session?: ClientSession) =>
        userModel
            .updateOne(
                /**
                 * One entry per provider: a link for a provider the account already holds matches
                 * nothing, so a repeated callback cannot grow the array.
                 */
                { _id: toObjectId(userId), 'oauthAccounts.provider': { $ne: account.provider } },
                { $push: { oauthAccounts: account } },
                { timestamps: false, session }
            )
            .exec()
            .then(({ modifiedCount }) => modifiedCount > 0),

    /**
     * Remove the link to one provider — atomic `$pull`, the mirror of {@link linkOAuthAccount} and
     * for the same reason: `oauthAccounts` is `select: false`, so there is no loaded array to
     * filter. `timestamps: false`: disconnecting a provider is not an edit of the profile.
     *
     * @param provider - the registry name to disconnect
     * @returns whether a link was actually removed (false: it was never linked)
     */
    unlinkOAuthAccount: (userId: string, provider: string, session?: ClientSession) =>
        userModel
            .updateOne(
                { _id: toObjectId(userId) },
                { $pull: { oauthAccounts: { provider } } },
                { timestamps: false, session }
            )
            .exec()
            .then(({ modifiedCount }) => modifiedCount > 0),

    /**
     * Reserve one wrong-code attempt BEFORE the code is compared, in a single atomic write.
     *
     * Reserve-then-check, not check-then-`$inc`: with a read in between, N parallel guesses all
     * read "under the cap" and all get compared. Here the filter refuses a locked account outright
     * (no matching document: the caller must not compare anything), and the pipeline `$set`s count
     * and lock together, so the last reservation a window can hand out is the one that locks. An
     * expired lock restarts the count from zero in the same write. A right code gives its
     * reservation back through `resetMfaAttempts`. `timestamps: false` — a guess is not an edit.
     *
     * The lock's length doubles with each lock of the run, read off the stored running total:
     * `min(lockMs × 2^(k−1), lockMaxMs)`, `k = max(1, ceil(total / maxFailures))`. It is computed
     * here, in the same write, so two parallel reservations at the edge agree on it.
     *
     * @param id - the account
     * @param policy - reservations a window may hand out before it locks, and the first and longest lock
     */
    reserveMfaAttempt: (id: string, { maxFailures, lockMs, lockMaxMs }: MfaLockPolicy) => {
        const now = new Date();
        const lockLength = {
            $min: [
                lockMaxMs,
                {
                    $multiply: [
                        lockMs,
                        {
                            $pow: [
                                2,
                                {
                                    $subtract: [
                                        {
                                            $max: [
                                                1,
                                                {
                                                    $ceil: {
                                                        $divide: [
                                                            { $ifNull: ['$mfaTotalFailures', 0] },
                                                            maxFailures
                                                        ]
                                                    }
                                                }
                                            ]
                                        },
                                        1
                                    ]
                                }
                            ]
                        }
                    ]
                }
            ]
        };
        return (
            userModel
                // https://mongoosejs.com/docs/api/model.html#Model.findOneAndUpdate()
                .findOneAndUpdate(
                    {
                        _id: toObjectId(id),
                        $or: [{ mfaLockedUntil: null }, { mfaLockedUntil: { $lte: now } }]
                    },
                    [
                        {
                            $set: {
                                mfaFailures: {
                                    $add: [
                                        {
                                            // A date here is an EXPIRED lock (the filter admits no other).
                                            $cond: [
                                                { $eq: [{ $type: '$mfaLockedUntil' }, 'date'] },
                                                0,
                                                { $ifNull: ['$mfaFailures', 0] }
                                            ]
                                        },
                                        1
                                    ]
                                }
                            }
                        },
                        {
                            $set: {
                                mfaLockedUntil: {
                                    $cond: [
                                        { $gte: ['$mfaFailures', maxFailures] },
                                        { $add: [now, lockLength] },
                                        '$$REMOVE'
                                    ]
                                }
                            }
                        }
                    ],
                    // `updatePipeline`: Mongoose refuses an array update without it.
                    { returnDocument: 'after', timestamps: false, updatePipeline: true }
                )
                .exec()
                .then((document) => ({
                    reserved: document !== null,
                    lockedNow: (document?.mfaFailures ?? 0) >= maxFailures
                }))
        );
    },

    /**
     * Clear the counter and any lock — a right code, or a completed password reset. Conditional,
     * so the overwhelmingly common clean login writes nothing. `timestamps: false`.
     */
    resetMfaAttempts: (id: string) =>
        userModel
            .updateOne(
                {
                    _id: toObjectId(id),
                    $or: [
                        { mfaFailures: { $gt: 0 } },
                        { mfaTotalFailures: { $gt: 0 } },
                        { mfaLockedUntil: { $ne: null } }
                    ]
                },
                { $set: { mfaFailures: 0, mfaTotalFailures: 0 }, $unset: { mfaLockedUntil: '' } },
                { timestamps: false }
            )
            .exec()
            .then(() => undefined),

    /**
     * Count one wrong code in the running total, atomically. `timestamps: false` — a guess is not
     * an edit.
     *
     * @param id - the account
     * @returns the total after this miss (0 when the account is gone)
     */
    countFactorMiss: (id: string) =>
        userModel
            .findOneAndUpdate(
                { _id: toObjectId(id) },
                { $inc: { mfaTotalFailures: 1 } },
                { returnDocument: 'after', timestamps: false, projection: { mfaTotalFailures: 1 } }
            )
            .lean<{ mfaTotalFailures?: number } | null>()
            .exec()
            .then((document) => document?.mfaTotalFailures ?? 0),

    /**
     * Move the account's session epoch to `max(at, stored + 1 ms)`, in ONE atomic update, and
     * answer the value now stored. The `+ 1 ms` is what makes two moves in the same millisecond
     * two different epochs, and the `max` over the stored value is what keeps it from ever going
     * down, whatever clock `at` came from. `timestamps: false`, since revoking is not an edit of
     * the profile.
     *
     * @param id - the account
     * @param at - the moment the sessions end, from the caller's clock
     * @param session - the caller's transaction, so the epoch commits with its other writes
     * @returns the stored epoch, or `undefined` when the account is gone
     */
    bumpSessionEpoch: (id: string, at: Date, session?: ClientSession) =>
        userModel
            .findOneAndUpdate(
                { _id: toObjectId(id) },
                [
                    {
                        $set: {
                            tokensValidAfter: {
                                $max: [
                                    { $literal: at },
                                    { $add: [{ $ifNull: ['$tokensValidAfter', new Date(0)] }, 1] }
                                ]
                            }
                        }
                    }
                ],
                { ...writeOptions(session), projection: { tokensValidAfter: 1 } }
            )
            .lean<{ tokensValidAfter: Date } | null>()
            .exec()
            .then((stored) => stored?.tokensValidAfter),

    /**
     * Claim a TOTP time step, atomically: only a step LATER than the last accepted one is taken,
     * so two concurrent requests carrying one code cannot both pass. `$elemMatch` keeps both
     * conditions on the same entry, found by its `_id`: a claim made against an app that was
     * swapped out meanwhile finds nothing, and cannot mark the new one. `timestamps: false`.
     *
     * @param entryId - the `_id` of the method entry the code was checked against
     * @param step - the RFC 6238 step the code matched
     * @returns whether THIS call took the step
     */
    claimTotpStep: (id: string, entryId: string, step: number) =>
        userModel
            .updateOne(
                {
                    _id: toObjectId(id),
                    twoFactorMethods: {
                        $elemMatch: {
                            _id: toObjectId(entryId),
                            $or: [{ lastUsedStep: null }, { lastUsedStep: { $lt: step } }]
                        }
                    }
                },
                { $set: { 'twoFactorMethods.$.lastUsedStep': step } },
                { timestamps: false }
            )
            .exec()
            .then(({ modifiedCount }) => modifiedCount > 0),

    /**
     * Spend one backup code: pull its digest from the stored list, but only while it is still
     * there. The filter is the guard — of two requests holding the same code, one matches and the
     * other finds nothing. A regenerated set has other digests, so a stale spend misses too.
     * `timestamps: false`, like every factor bookkeeping write.
     *
     * @param id - the account
     * @param digest - the stored form of the code, from `hashBackupCode`
     * @returns whether THIS call spent the code
     */
    spendBackupCode: (id: string, digest: string) =>
        userModel
            .updateOne(
                { _id: toObjectId(id), twoFactorBackupCodes: digest },
                { $pull: { twoFactorBackupCodes: digest } },
                { timestamps: false }
            )
            .exec()
            .then(({ modifiedCount }) => modifiedCount > 0),

    /**
     * Spend the delivered code in `slot`: unset it, but only while the SAME code (`hash`) is still
     * in flight, unexpired, and under its attempt ceiling. Of two requests carrying one code,
     * exactly one matches. `timestamps: false`: a code is bookkeeping, not an edit.
     *
     * @param id - the account
     * @param slot - where the code lives
     * @param hash - the stored digest the caller matched
     * @param now - the clock the expiry is judged against
     * @param maxAttempts - the ceiling on wrong guesses
     * @returns whether THIS call spent the code
     */
    spendDeliveredCode: (id, slot, hash, now, maxAttempts) =>
        userModel
            .updateOne(
                codeSlotFilter(id, slot, (field) => ({
                    [field('codeHash')]: hash,
                    [field('codeExpiresAt')]: { $gt: now },
                    $or: [
                        { [field('codeAttempts')]: null },
                        { [field('codeAttempts')]: { $lt: maxAttempts } }
                    ]
                })),
                { $unset: clearedCode(slot) },
                { timestamps: false }
            )
            .exec()
            .then(({ modifiedCount }) => modifiedCount > 0),

    /**
     * Count one wrong guess against the code `hash` in `slot`, then burn the code if that reached
     * the ceiling. Two writes, each atomic: `$inc` never loses a count to a parallel guess, and the
     * burn is conditional on the stored counter, not on this caller's loaded copy.
     *
     * @param id - the account
     * @param slot - where the code lives
     * @param hash - the code in flight the guess was made against
     * @param maxAttempts - the ceiling on wrong guesses
     */
    recordDeliveredMiss: (id, slot, hash, maxAttempts) =>
        userModel
            .updateOne(
                codeSlotFilter(id, slot, (field) => ({
                    [field('codeHash')]: hash,
                    $or: [
                        { [field('codeAttempts')]: null },
                        { [field('codeAttempts')]: { $lt: maxAttempts } }
                    ]
                })),
                { $inc: { [codeSlotPath(slot, 'codeAttempts')]: 1 } },
                { timestamps: false }
            )
            .exec()
            .then(() =>
                userModel
                    .updateOne(
                        codeSlotFilter(id, slot, (field) => ({
                            [field('codeHash')]: hash,
                            [field('codeAttempts')]: { $gte: maxAttempts }
                        })),
                        { $unset: clearedCode(slot) },
                        { timestamps: false }
                    )
                    .exec()
            )
            .then(() => undefined),

    /**
     * Arm the step-up code: replace the slot whole. `timestamps: false`, so sending a code is not
     * an edit of the account (no `editRevision` move, no false 412 for an admin's open editor).
     *
     * @param id - the account
     * @param state - the freshly armed code's fields
     * @returns whether the account still existed
     */
    armReauthCode: (id, state) =>
        userModel
            .updateOne(
                { _id: toObjectId(id) },
                { $set: { reauthCode: state } },
                { timestamps: false }
            )
            .exec()
            .then(({ matchedCount }) => matchedCount > 0),

    /**
     * Apply one request's 2FA changes as a single atomic update: per-method field writes, entries
     * added or dropped, and the account-level fields of the same change — see
     * `./two-factor-write.ts` for why this is not a `save()`.
     *
     * `timestamps: false`: a factor's bookkeeping is not an edit of the account, so it neither
     * moves `updatedAt` nor `editRevision` (the same rule `claimTotpStep` follows).
     *
     * @param id - the account
     * @param write - what the request changed, from `planTwoFactorWrite`
     * @returns what the write left in the document (flag, stored code set), or `undefined` when
     *   the account is gone
     */
    writeTwoFactor: (id: string, write: TwoFactorWrite, session?: ClientSession) =>
        userModel
            // `writeOptions`: the pipeline opt-in, and the read-back of the outcome in the same step.
            .findOneAndUpdate(
                { _id: toObjectId(id) },
                twoFactorWritePipeline(write),
                writeOptions(session)
            )
            .lean<StoredTwoFactorOutcome | null>()
            .exec()
            .then(outcomeOf),

    /**
     * Park a new authenticator secret beside the armed one, replacing an earlier pending one. A
     * plain `$set`: the armed `totp` entry is not touched, so an abandoned replace changes nothing
     * a sign-in reads. `timestamps: false`.
     *
     * @param id - the account
     * @param pending - the encrypted secret, its own id (the AAD) and when the replace started
     * @returns whether the account exists and still holds an armed authenticator app
     */
    setPendingAuthenticator: (
        id: string,
        pending: { _id: Types.ObjectId; secret: string; startedAt: Date }
    ) =>
        userModel
            .updateOne(
                // Only beside an armed app: one removed meanwhile leaves nothing to replace.
                { _id: toObjectId(id), twoFactorMethods: ARMED_AUTHENTICATOR },
                { $set: { pendingAuthenticator: pending } },
                { timestamps: false }
            )
            .exec()
            .then(({ matchedCount }) => matchedCount > 0),

    /**
     * Swap the pending authenticator in for the armed one, in ONE filtered write: it lands only
     * while the pending entry is the one the caller verified (`pendingId`), started after
     * `notBefore` (the ten-minute expiry) and not before the account's session epoch, and while an
     * armed app still exists to be replaced. Anything else matches nothing, and nothing is written.
     *
     * @param id - the account
     * @param swap - the pending id and the cut-offs the filter checks, then what the swap writes
     * @param session - the caller's transaction, when the swap belongs to one
     * @returns what the write left in the document, or `undefined` when the filter matched nothing
     */
    swapAuthenticator: (
        id: string,
        {
            pendingId,
            notBefore,
            ...swap
        }: AuthenticatorSwap & { pendingId: string; notBefore: Date },
        session?: ClientSession
    ) =>
        userModel
            .findOneAndUpdate(
                {
                    _id: toObjectId(id),
                    twoFactorMethods: ARMED_AUTHENTICATOR,
                    'pendingAuthenticator._id': toObjectId(pendingId),
                    $expr: {
                        $and: [
                            { $gt: ['$pendingAuthenticator.startedAt', notBefore] },
                            {
                                $lte: [
                                    { $ifNull: ['$tokensValidAfter', new Date(0)] },
                                    '$pendingAuthenticator.startedAt'
                                ]
                            }
                        ]
                    }
                },
                swapAuthenticatorPipeline(swap),
                writeOptions(session)
            )
            .lean<StoredTwoFactorOutcome | null>()
            .exec()
            .then(outcomeOf),

    /**
     * The image digest pipeline's writeback for the `users` collection — see `ImageTarget` in
     * `kernel/registry.ts`. Conditional on `pendingImageKey` still matching `key`, so a stale or
     * duplicate job delivery can't overwrite a later upload, and a hard-deleted user is a
     * detectable miss rather than a write to nothing. `timestamps: false` — the digest finishing
     * isn't an edit the account holder made.
     */
    writebackImage: imageWritebackFor(userModel),

    /**
     * Stamp the account's `lastActiveAt`, at most once a day: the filter matches only an account
     * with no stamp yet or one older than a day, so a busy account costs one write a day.
     *
     * @param id - the account
     * @param now - the moment to stamp
     */
    touchLastActive: (id: string, now: Date) => stampDaily(id, now),

    /**
     * Stamp that every minimise hook has run for this account. `timestamps: false`: minimising is
     * not an edit of the profile.
     *
     * @param id - the account
     * @param at - the moment to stamp
     */
    markInactivityMinimised: (id: string, at: Date) =>
        userModel
            .updateOne(
                { _id: toObjectId(id) },
                { $set: { inactivityMinimisedAt: at } },
                { timestamps: false }
            )
            .exec()
            .then(() => undefined),

    /**
     * Stamp that the reaper has warned this account, so it is not warned twice. `timestamps:
     * false`: the stamp is off the wire and is the reaper's bookkeeping, not an edit of the
     * profile.
     *
     * @param id - the account
     * @param at - the moment to stamp
     */
    markInactivityWarned: (id: string, at: Date) =>
        userModel
            .updateOne(
                { _id: toObjectId(id) },
                { $set: { inactivityWarnedAt: at } },
                { timestamps: false }
            )
            .exec()
            .then(() => undefined),

    /**
     * Save a loaded account without stamping `updatedAt`, so `editRevision` does not move: the
     * write changed nothing an editor can see. Still fenced by an open `If-Match` like `save`.
     *
     * @param user - the loaded account, with its changes applied
     * @param session - the transaction this write belongs to, when the caller owns one
     */
    saveWithoutEdit: (user: UserDocument, session?: ClientSession) =>
        /**
         * Mongoose: `timestamps: false` on save skips the `updatedAt` stamp, and with it the
         * revision plugin's `$inc`. https://mongoosejs.com/docs/timestamps.html
         */
        fencedSave(user, () => user.save({ session, timestamps: false })),

    /**
     * Every live account quiet since before `cutoff` that has not been minimised for this stretch
     * of inactivity: never minimised, or active again since the last time. Disabled accounts are
     * included — minimising drops data and deletes nothing, so a ban is no reason to keep it.
     *
     * @param cutoff - last activity must be older than this
     */
    findInactiveUnminimised: (cutoff: Date) =>
        userModel
            .find({
                deletedAt: null,
                $expr: {
                    $and: [
                        { $lt: [LAST_ACTIVE_EXPR, cutoff] },
                        {
                            $or: [
                                { $eq: [{ $type: '$inactivityMinimisedAt' }, 'missing'] },
                                { $gt: [LAST_ACTIVE_EXPR, '$inactivityMinimisedAt'] }
                            ]
                        }
                    ]
                }
            })
            .exec(),

    /**
     * Every enabled, live account inactive past the warning threshold and not yet warned for this
     * stretch of inactivity — `reap:inactive-accounts`'s first stage.
     */
    findInactiveUnwarned: (cutoff: Date) =>
        userModel
            .find({
                ...AUTHENTICATABLE_FILTER,
                $expr: { $and: [{ $lt: [LAST_ACTIVE_EXPR, cutoff] }, NOT_WARNED_THIS_STRETCH] }
            })
            .exec(),

    /**
     * Every enabled, live account warned before `warnedBefore` and not active since the warning —
     * the reaper's soft-delete stage. The grace runs from the WARNING, so one run can never warn
     * and soft-delete the same account.
     */
    findWarnedStillInactive: (warnedBefore: Date) =>
        userModel
            .find({
                ...AUTHENTICATABLE_FILTER,
                inactivityWarnedAt: { $lt: warnedBefore },
                $expr: { $lt: [LAST_ACTIVE_EXPR, '$inactivityWarnedAt'] }
            })
            .exec(),

    /** Every enabled account soft-deleted by the reaper before `cutoff` — the hard-delete stage. */
    findReaperSoftDeletedPastGrace: (cutoff: Date) =>
        userModel
            .find({
                active: { $ne: false },
                /**
                 * `deletedBy` is the explicit marker that THIS reaper made the soft delete: a
                 * person's soft delete never carries it, whatever the account's warning history.
                 */
                deletedBy: 'reaper',
                deletedAt: { $lt: cutoff }
            })
            .exec(),

    /** Every owner-scheduled account whose grace has run out — the purge job's read. */
    findScheduledDeletionsDue: (now: Date) =>
        userModel.find({ deletedBy: 'owner', purgeAt: { $lte: now } }).exec(),

    /**
     * Undo an owner-scheduled deletion, conditionally: only a row still inside its grace is
     * restored. The mirror of {@link claimScheduledErasure} (`purgeAt > now` here, `<= now` there),
     * so the two can never both match one row. `timestamps: false`: restoring is not a profile
     * edit.
     *
     * @param session - the caller's transaction, when the restore must commit with other writes
     * @returns whether THIS call restored the account
     */
    restoreScheduledDeletion: (id: string, now: Date, session?: ClientSession) =>
        userModel
            .updateOne(
                { _id: toObjectId(id), deletedBy: 'owner', purgeAt: { $gt: now } },
                { $unset: { deletedAt: '', deletedBy: '', purgeAt: '' } },
                // `session`: the caller's transaction, so the cancel commits with its announcement.
                { timestamps: false, session }
            )
            .exec()
            .then(({ modifiedCount }) => modifiedCount === 1),

    /**
     * Put an account's owner-deletion state back to a known value, unconditionally: the write
     * `ops:reapply-erasures` makes on a restored database. Unlike {@link restoreScheduledDeletion}
     * it has no `purgeAt > now` condition, since a restored lock may already be past its date.
     * Clearing touches only an OWNER lock; staff's soft delete is not this state.
     * `timestamps: false`: bookkeeping, not a profile edit.
     *
     * @param schedule - the lock to set, or `null` to clear it
     * @returns whether the document changed (a repeat of the same state changes nothing)
     */
    setOwnerDeletionState: (id: string, schedule: { requestedAt: Date; purgeAt: Date } | null) =>
        (schedule
            ? userModel.updateOne(
                  { _id: toObjectId(id) },
                  {
                      $set: {
                          deletedAt: schedule.requestedAt,
                          deletedBy: 'owner',
                          purgeAt: schedule.purgeAt
                      },
                      // Same as the original request: every token issued before it dies.
                      $max: { tokensValidAfter: schedule.requestedAt }
                  },
                  { timestamps: false }
              )
            : userModel.updateOne(
                  { _id: toObjectId(id), deletedBy: 'owner' },
                  { $unset: { deletedAt: '', deletedBy: '', purgeAt: '' } },
                  { timestamps: false }
              )
        )
            .exec()
            .then(({ modifiedCount }) => modifiedCount === 1),

    /**
     * The first write of the purge transaction: a conditional touch of a row whose grace has run
     * out. A restore that committed first leaves nothing to match, and one that commits after is a
     * write conflict, so a restored account is never erased. The touch rewrites `purgeAt` to `now`
     * (Mongoose drops a `__v` bump): the row is deleted in the same transaction, and any real
     * write takes the claim.
     *
     * @param session - the purge's transaction
     * @returns whether THIS transaction holds the row
     */
    claimScheduledErasure: (id: string, now: Date, session: ClientSession) =>
        userModel
            .updateOne(
                { _id: toObjectId(id), deletedBy: 'owner', purgeAt: { $lte: now } },
                { $set: { purgeAt: now } },
                { timestamps: false, session }
            )
            .exec()
            .then(({ modifiedCount }) => modifiedCount === 1),

    /**
     * Let go of the clocks `reap:unverified-accounts` may no longer act on. `$exists` on every
     * filter keeps each one on the partial index.
     *
     * @param all - `true` when the job is switched off: every account that is not deleted, banned
     *   included. `false` otherwise: one that is banned, or locked by anyone else; our own lock on
     *   an account banned since loses its `deletedBy` too, and becomes staff's
     */
    forgetUnverifiedClocks: (all: boolean) => {
        const clocked = { unverifiedDueAt: { $exists: true } };

        if (all)
            return unsetOnEvery({ ...clocked, deletedAt: null }, UNSET_UNVERIFIED_DATES).then(
                () => undefined
            );

        return Promise.all([
            unsetOnEvery({ ...clocked, deletedAt: null, active: false }, UNSET_UNVERIFIED_DATES),
            unsetOnEvery(
                { ...clocked, deletedAt: { $ne: null }, deletedBy: { $ne: 'unverified' } },
                UNSET_UNVERIFIED_DATES
            ),
            unsetOnEvery(
                { ...clocked, deletedBy: 'unverified', active: false },
                { ...UNSET_UNVERIFIED_DATES, deletedBy: '' }
            )
        ]).then(() => undefined);
    },

    /** Take one account off the job's clock, whatever state it is in. */
    dropUnverifiedClock: (id: string, session?: ClientSession) =>
        userModel
            .updateOne(
                { _id: toObjectId(id) },
                { $unset: UNSET_UNVERIFIED_DATES },
                { timestamps: false, session }
            )
            .exec()
            .then(() => undefined),

    /** Open, unconfirmed accounts the job does not follow yet. Reads the whole collection. */
    findUnverifiedWithoutClock: () =>
        userModel.find({ ...OPEN_UNCONFIRMED_FILTER, unverifiedDueAt: { $exists: false } }).exec(),

    /** Start the clock, only while the account is still one of those. */
    startUnverifiedClock: (id: string, clock: UnverifiedDates) =>
        userModel
            .updateOne(
                {
                    _id: toObjectId(id),
                    ...OPEN_UNCONFIRMED_FILTER,
                    unverifiedDueAt: { $exists: false }
                },
                { $set: clock },
                { timestamps: false }
            )
            .exec()
            .then(() => undefined),

    /** Open, unconfirmed accounts with a reminder that has come. */
    findUnverifiedReminderDue: (now: Date) =>
        userModel
            .find({
                ...OPEN_UNCONFIRMED_FILTER,
                unverifiedDueAt: { $exists: true },
                unverifiedRemindersDue: { $lte: now }
            })
            .exec(),

    /**
     * Take every reminder that has come off the list, so one mail covers them all, and keep the
     * lock at least a day away (`$max`: never earlier).
     *
     * @returns the account after the write, with `pendingEmail`; `null` when there is nothing to send
     */
    claimUnverifiedReminder: (id: string, now: Date, session: ClientSession) =>
        userModel
            .findOneAndUpdate(
                {
                    _id: toObjectId(id),
                    ...OPEN_UNCONFIRMED_FILTER,
                    unverifiedDueAt: { $exists: true },
                    unverifiedRemindersDue: { $lte: now }
                },
                {
                    $pull: { unverifiedRemindersDue: { $lte: now } },
                    $max: { unverifiedDueAt: new Date(now.getTime() + DAY_MS) }
                },
                { timestamps: false, session, returnDocument: 'after' }
            )
            .select('+pendingEmail')
            .exec(),

    /** Open, unconfirmed accounts whose lock date has come. */
    findUnverifiedToLock: (now: Date) =>
        userModel.find({ ...OPEN_UNCONFIRMED_FILTER, unverifiedDueAt: { $lte: now } }).exec(),

    /**
     * Lock the account, only while the lock is still due: the date becomes the erasure's.
     *
     * @returns whether THIS call locked it
     */
    claimUnverifiedLock: (
        id: string,
        { now, eraseAt }: { now: Date; eraseAt: Date },
        session: ClientSession
    ) =>
        userModel
            .updateOne(
                {
                    _id: toObjectId(id),
                    ...OPEN_UNCONFIRMED_FILTER,
                    unverifiedDueAt: { $lte: now }
                },
                {
                    $set: { deletedAt: now, deletedBy: 'unverified', unverifiedDueAt: eraseAt },
                    $unset: { unverifiedRemindersDue: '' }
                },
                { timestamps: false, session }
            )
            .exec()
            .then(({ modifiedCount }) => modifiedCount === 1),

    /** Accounts this job locked whose erasure date has come. */
    findUnverifiedToErase: (now: Date) => userModel.find(lockedUnverified(now)).exec(),

    /**
     * The first write of the erasure transaction, as {@link claimScheduledErasure}: a confirm that
     * committed first leaves nothing to match. It unsets the date, a write even when the date is
     * already `now` (erase days 0).
     *
     * @returns whether THIS transaction holds the row
     */
    claimUnverifiedErasure: (id: string, now: Date, session: ClientSession) =>
        userModel
            .updateOne(
                { _id: toObjectId(id), ...lockedUnverified(now) },
                { $unset: { unverifiedDueAt: '' } },
                { timestamps: false, session }
            )
            .exec()
            .then(({ modifiedCount }) => modifiedCount === 1),

    /**
     * Move an open account's lock no earlier than `until`.
     *
     * @returns the stored date, or `undefined` for an account without a clock
     */
    postponeUnverified: (id: string, until: Date, session: ClientSession) =>
        userModel
            .findOneAndUpdate(
                {
                    _id: toObjectId(id),
                    ...AUTHENTICATABLE_FILTER,
                    unverifiedDueAt: { $exists: true }
                },
                { $max: { unverifiedDueAt: until } },
                { timestamps: false, session, returnDocument: 'after' }
            )
            .exec()
            .then((user) => user?.unverifiedDueAt),

    /** Open the lock this job made, and no other, then drop both of its dates. */
    endUnverifiedClock: (id: string, session: ClientSession) =>
        userModel
            .updateOne(
                { _id: toObjectId(id), deletedBy: 'unverified' },
                { $unset: { deletedAt: '', deletedBy: '' } },
                { timestamps: false, session }
            )
            .exec()
            .then(() => userRepository.dropUnverifiedClock(id, session))
};
