/**
 * @module
 * Repository for `personaltokens`, plus the reads the generic factory has no shape for: the
 * resolver's lookup, which must filter revoked and expired rows AT THE QUERY, and the wholesale
 * revokes.
 */

import type { ClientSession } from 'mongoose';
import { createRepository, type Repository } from '@infrastructure/persistence/create-repository';
import {
    personalTokenModel,
    applyPersonalTokenTransform,
    type PersonalTokenDocument
} from './model';
import type { PersonalToken } from '@types';

/**
 * A stored token as the wire carries it, minus `status`, `owner` and `actions`: who owns it and
 * whether the owner may act are facts about ANOTHER collection, added after the read.
 */
export type StoredPersonalToken = Omit<PersonalToken, 'status' | 'actions' | 'owner'>;

/** The shared factory's CRUD, scoped to `personaltokens`. No free-text filter: an order, and exact matches. */
const base = createRepository<PersonalTokenDocument, StoredPersonalToken>(personalTokenModel, {
    transform: applyPersonalTokenTransform,
    searchable: {
        sortable: { createdAt: 'createdAt', expiresAt: 'expiresAt', lastUsedAt: 'lastUsedAt' },
        exact: { credential: 'publicPrefix', owner: 'userId' }
    }
});

/** A token that works: not revoked, not past its expiry. Filtered in the query, never after the fetch. */
const LIVE = () => ({ revokedAt: null, expiresAt: { $gt: new Date() } });

/**
 * The one live token named by this prefix, or `null`. A revoked or expired token fails lookup
 * exactly like one that was never made.
 *
 * @param publicPrefix - the token's public, non-secret prefix
 */
const findActiveByPrefix = (publicPrefix: string): Promise<PersonalTokenDocument | null> =>
    personalTokenModel.findOne({ publicPrefix, ...LIVE() }).exec();

/**
 * The token this prefix names in ANY state. Only for naming why a live lookup missed;
 * authenticating from this row would defeat {@link findActiveByPrefix}.
 *
 * @param publicPrefix - the token's public, non-secret prefix
 */
const findAnyByPrefix = (publicPrefix: string): Promise<PersonalTokenDocument | null> =>
    personalTokenModel.findOne({ publicPrefix }).exec();

/**
 * Stamp the token's own `lastUsedAt`. Fire-and-forget from the resolver, which decides how often
 * to call it; a lost update costs nothing more than a stale reading. Never the owner's activity.
 */
const touchLastUsed = (id: string): Promise<void> =>
    personalTokenModel
        .updateOne({ _id: id }, { $set: { lastUsedAt: new Date() } })
        .exec()
        .then(() => undefined);

/**
 * Every token this person made that still works.
 *
 * @param userId - the account that made the tokens
 */
const findLiveByOwner = (userId: string): Promise<PersonalTokenDocument[]> =>
    personalTokenModel.find({ userId, ...LIVE() }).exec();

/**
 * One token, only when it is this person's in this tenant. Both conditions ride in the query: a
 * token of someone else answers exactly like one that does not exist, whoever asks.
 *
 * @param id - the token
 * @param tenant - the caller's tenant
 * @param userId - the caller's own id
 */
const findOwn = (
    id: string,
    tenant: string,
    userId: string
): Promise<PersonalTokenDocument | null> =>
    personalTokenModel.findOne({ _id: id, tenant, userId }).exec();

/** How many live tokens this person holds, for the cap at creation. */
const countLiveByOwner = (userId: string): Promise<number> =>
    personalTokenModel.countDocuments({ userId, ...LIVE() }).exec();

/**
 * Revoke these tokens at `at`, skipping any a concurrent request already revoked, so a token's
 * `revokedAt` is the first moment it died and never moves.
 *
 * @param ids - the tokens' ids
 * @param at - the revocation time
 * @returns how many were still live, and so are now revoked by this call
 */
const revokeMany = (ids: readonly string[], at: Date): Promise<number> =>
    personalTokenModel
        .updateMany({ _id: { $in: ids }, revokedAt: null }, { $set: { revokedAt: at } })
        .exec()
        .then((result) => result.modifiedCount);

/**
 * Delete every token a person made: what an erasure owes this collection.
 *
 * @param userId - the erased account
 * @param session - the erasure's transaction
 */
const deleteByOwner = (userId: string, session: ClientSession): Promise<void> =>
    personalTokenModel
        .deleteMany({ userId }, { session })
        .exec()
        .then(() => undefined);

/**
 * Who owns each of these tokens. The wire shape leaves `userId` out, so the staff list asks for it
 * here when it needs the owners' names.
 *
 * @param ids - token ids
 * @returns token id → owner's user id
 */
const ownersOf = (ids: readonly string[]): Promise<Map<string, string>> =>
    personalTokenModel
        .find({ _id: { $in: ids } }, { userId: 1 })
        .exec()
        .then((rows) => new Map(rows.map((row) => [String(row._id), row.userId] as const)));

/** Explicit annotation: same TS7056 reason as every other module's repository — see `webhooks/repository.ts`. */
export const personalTokenRepository: Repository<PersonalTokenDocument, StoredPersonalToken> & {
    findActiveByPrefix: typeof findActiveByPrefix;
    findAnyByPrefix: typeof findAnyByPrefix;
    touchLastUsed: typeof touchLastUsed;
    findLiveByOwner: typeof findLiveByOwner;
    findOwn: typeof findOwn;
    countLiveByOwner: typeof countLiveByOwner;
    revokeMany: typeof revokeMany;
    deleteByOwner: typeof deleteByOwner;
    ownersOf: typeof ownersOf;
} = {
    ...base,
    findActiveByPrefix,
    findAnyByPrefix,
    touchLastUsed,
    findLiveByOwner,
    findOwn,
    countLiveByOwner,
    revokeMany,
    deleteByOwner,
    ownersOf
};
