/**
 * @module
 * Token CRUD: list and read (own, or every person's for staff), what a creation accepts, create
 * (validates the rules, makes, audits, mails), revoke (soft, audits, mails when staff did it), and
 * what an owner's erasure does to their tokens. Tenant-scoped throughout.
 *
 * The own reads and revokes filter on `userId = caller.id` in the query itself, never through
 * `accessibleFilterFor`: `readAll` and `deleteAll` also answer the plain verbs, so an
 * administrator's filter would lose the owner condition and "my tokens" would show everyone's.
 */

import type { ClientSession } from 'mongoose';
import { t } from '@infrastructure/i18n';
import {
    fieldError,
    generateReject,
    generateSuccess,
    type ResponseSuccess,
    type ResponseReject
} from '@infrastructure/http/response';
import { recordAudit } from '@infrastructure/observability/audit';
import { logger } from '@infrastructure/adapters/logger';
import { enqueueEmail } from '@infrastructure/adapters/mailer';
import { getDefaultLocale, longUtcDateTime } from '@infrastructure/i18n';
import { readAll, MAX_CONFIGURED_PAGE_SIZE } from '@infrastructure/persistence/search';
import { toStoredId } from '@infrastructure/persistence/create-repository';
import { latestExpiry } from '@infrastructure/security/opaque-credential';
import { heldRules, permitsOnRows, mayHoldOnCredential } from '@kernel/ability';
import { PERSONAL_TOKEN_PREFIX } from '@kernel/authentication';
import { systemCallerContext } from '@kernel/permissions';
import { userService, isAuthenticatable } from '@modules/users';
import { sessionIsCurrent, madeByEndedSession } from '@modules/account/friends/personal-tokens';
import { ERROR_CODES } from '@api/error-codes';
import type {
    CreatePersonalTokenRequest,
    ExportPersonalToken,
    PersonalToken,
    PersonalTokenCreated,
    PersonalTokenOptions,
    PersonalTokensResponse,
    TenantCallerContext
} from '@types';
import { personalTokenRepository, type StoredPersonalToken } from '../repository';
import { mintPersonalToken, displayIdOf } from '../credentials';
import { personalTokensAuditActions } from '../audit';
import { personalTokenStatus, presentPersonalToken } from '../presenter';
import {
    personalTokenCreatedEmail,
    personalTokenRevokedByStaffEmail,
    personalTokensRevokedEmail,
    type TokensRevokedReason
} from '../emails';
import type { PersonalTokenDocument } from '../model';

/** The most live tokens one person may hold: each is a credential that outlives their sessions. */
const MAX_LIVE_TOKENS = 50;

/** `name (display id)`: how a mail names a token. */
const labelOf = (token: Pick<PersonalTokenDocument, 'name' | 'publicPrefix'>): string =>
    `${token.name} (${displayIdOf(token.publicPrefix)})`;

/**
 * Mail the owner, in their own language. Fire-and-forget: the state change already holds, and a
 * queue that is briefly down must not undo it.
 *
 * @param userId - the account to mail
 * @param build - the mail for the owner's locale
 * @param failure - what the warning says when it cannot be queued
 */
const mailOwner = (
    userId: string,
    build: (locale: string) => ReturnType<typeof personalTokenCreatedEmail>,
    failure: string
): void => {
    void userService
        .getById(userId)
        .then((owner) => {
            if (!owner) return;
            const mail = build(owner.locale ?? getDefaultLocale());
            return enqueueEmail(
                { to: owner.email, subject: mail.subject },
                mail.template,
                mail.data
            );
        })
        .catch((error: unknown) => {
            logger.warn({ message: failure, userId, error });
        });
};

/**
 * The page of rows as the wire carries them: `status` from the owner's account, `actions` from the
 * caller's own rules, and `owner` when the caller reads other people's tokens.
 *
 * @param rows - the stored tokens of one page
 * @param context - the caller, whose rules decide each row's `actions`
 * @param withOwner - whether to name the owner (the staff list)
 */
const withStatus = (
    rows: StoredPersonalToken[],
    context: TenantCallerContext,
    withOwner: boolean
): Promise<PersonalToken[]> =>
    personalTokenRepository.ownersOf(rows.map((row) => row.id)).then((ownerOf) =>
        Promise.all(
            [...new Set(ownerOf.values())].map((ownerId) =>
                userService.getById(ownerId).then((user) => [ownerId, user] as const)
            )
        ).then((entries) => {
            const owners = new Map(entries);
            const permits = permitsOnRows(context.caller, 'PersonalToken', ['delete']);
            return rows.map((row) => {
                const ownerId = ownerOf.get(row.id) ?? '';
                const owner = owners.get(ownerId);
                return {
                    ...row,
                    ...(withOwner && owner
                        ? { owner: { id: String(owner._id), username: owner.username } }
                        : {}),
                    status: personalTokenStatus(row, owner ? !isAuthenticatable(owner) : false),
                    // A revoked token is revoked for good: the call would change nothing.
                    actions: { revoke: permits({ userId: ownerId }).delete && !row.revokedAt }
                };
            });
        })
    );

/** What a creation accepts from this caller right now: the rules, sorted, and the latest expiry. */
export const creationOptions = (context: TenantCallerContext): PersonalTokenOptions => ({
    permissions: [...heldRules(context.caller)]
        .filter((id) => mayHoldOnCredential(id, 'personal_token', context.caller))
        .toSorted(),
    maxExpiresAt: latestExpiry().toISOString()
});

/** The caller's own tokens, newest first unless `sort` says otherwise. Never a secret. */
export const listOwn = (
    context: TenantCallerContext,
    filters: { page?: unknown; pageSize?: unknown; sort?: string[] }
): Promise<PersonalTokensResponse> =>
    personalTokenRepository
        .search(filters, { tenant: context.caller.tenantId, userId: context.caller.id })
        .then(({ items, meta }) =>
            withStatus(items, context, false).then((rows) => ({ items: rows, meta }))
        );

/** Every person's tokens, with the owner's name: the staff list. */
export const listAll = (
    context: TenantCallerContext,
    filters: {
        page?: unknown;
        pageSize?: unknown;
        sort?: string[];
        credential?: string;
        owner?: string;
    }
): Promise<PersonalTokensResponse> => {
    // Stored without `pat_`. A bare `pat_` stays: stripped it is blank, and blank means "no filter".
    const typed = filters.credential?.trim();
    const credential =
        typed?.startsWith(PERSONAL_TOKEN_PREFIX) && typed !== PERSONAL_TOKEN_PREFIX
            ? typed.slice(PERSONAL_TOKEN_PREFIX.length)
            : typed;
    // A stored id is lower case; one typed in upper case must still find it.
    const owner = filters.owner === undefined ? undefined : toStoredId(filters.owner.trim());

    return personalTokenRepository
        .search({ ...filters, credential, owner }, { tenant: context.caller.tenantId })
        .then(({ items, meta }) =>
            withStatus(items, context, true).then((rows) => ({ items: rows, meta }))
        );
};

/**
 * The caller's own token, or `null`: another person's, an unknown id and another tenant's all
 * answer alike. A caller with no id (the stranger case) owns nothing, and is not sent to the
 * query, where an undefined `userId` would drop its condition.
 */
const ownTokenOf = (
    id: string,
    context: TenantCallerContext
): Promise<PersonalTokenDocument | null> =>
    context.caller.id
        ? personalTokenRepository.findOwn(id, context.caller.tenantId, context.caller.id)
        : Promise.resolve(null);

/**
 * One of the caller's own tokens. Another person's token, an unknown id and another tenant's are
 * the same 404, an administrator's request included.
 *
 * @param id - the token
 * @param context - the caller
 */
export const getOwn = (
    id: string,
    context: TenantCallerContext
): Promise<ResponseSuccess<PersonalToken> | ResponseReject> =>
    ownTokenOf(id, context).then((token) => {
        if (!token) return generateReject(404, [t('generic.error-item-gone')]);
        return withStatus([presentPersonalToken(token)], context, false).then(([row]) =>
            generateSuccess(row)
        );
    });

/** The 409 both limit checks in {@link create} answer with. */
const rejectLimitReached = (): ResponseReject =>
    generateReject(409, [
        {
            code: ERROR_CODES.PERSONAL_TOKEN_LIMIT_REACHED,
            message: t('personal-tokens.limit-reached')
        }
    ]);

/**
 * Make a token. `body.permissions`: rules the caller holds now and a token can hold, checked once,
 * here; each call then caps them at what the owner holds.
 *
 * Ending every session (not a plain logout) ends the tokens they made, by the session epoch each
 * row stores. After the insert the session is read again: a moved epoch deletes the row, secret
 * unsent, even one inserted after the revoke ran. The tokens are then counted again, so requests
 * sent together leave no more than 50 unless that count or its delete fails. A burst past 50 may
 * be refused while places are free: trying again is enough.
 *
 * @returns a 422 on `expiresAt` that is not in the future or is more than a year ahead, a 422
 *   naming the refused rules, a 409 `PERSONAL_TOKEN_LIMIT_REACHED` past 50 live tokens, and a 401
 *   when the session ended meanwhile
 */
export const create = (
    body: CreatePersonalTokenRequest,
    context: TenantCallerContext
): Promise<ResponseSuccess<PersonalTokenCreated> | ResponseReject> => {
    const now = new Date();
    const expiresAt = new Date(body.expiresAt);
    if (expiresAt <= now)
        return Promise.resolve(
            generateReject(422, [fieldError('expiresAt', t('personal-tokens.expiry-past'))])
        );
    if (expiresAt > latestExpiry(now))
        return Promise.resolve(
            generateReject(422, [fieldError('expiresAt', t('personal-tokens.expiry-too-far'))])
        );

    const invalid = body.permissions.filter(
        (key) => !mayHoldOnCredential(key, 'personal_token', context.caller)
    );
    if (invalid.length > 0)
        return Promise.resolve(
            // `permissions` beside `field`: a client gives each refused rule its own message.
            generateReject(422, [
                fieldError(
                    'permissions',
                    t('personal-tokens.permission-not-allowed'),
                    ERROR_CODES.VALIDATION_ERROR,
                    { permissions: invalid }
                )
            ])
        );

    // Every account route guards with `isAuth`, a live session, so `id` is never the stranger case.
    const userId = context.caller.id!;
    // A caller no session carries (a key, a token) has no epoch to make a token under.
    const { sessionEpoch } = context;
    if (sessionEpoch === undefined) return Promise.resolve(generateReject(401));

    return personalTokenRepository.countLiveByOwner(userId).then((live) => {
        if (live >= MAX_LIVE_TOKENS) return rejectLimitReached();

        const { plaintext, publicPrefix, hash } = mintPersonalToken();
        return personalTokenRepository
            .create({
                tenant: context.caller.tenantId,
                userId,
                name: body.name,
                publicPrefix,
                hash,
                permissions: body.permissions,
                sessionEpoch,
                expiresAt
            })
            .then((token) =>
                sessionIsCurrent(userId, sessionEpoch).then((current) => {
                    if (!current)
                        return personalTokenRepository
                            .deleteOne(token)
                            .then(() => generateReject(401));
                    // Again, with this row in it: requests sent together all passed the count above.
                    return personalTokenRepository.countLiveByOwner(userId).then((stored) => {
                        if (stored > MAX_LIVE_TOKENS)
                            return personalTokenRepository
                                .deleteOne(token)
                                .then(rejectLimitReached);
                        notifyCreated(userId, token);
                        recordAudit(context, {
                            action: personalTokensAuditActions.AUTH_PERSONAL_TOKEN_CREATED,
                            outcome: 'success',
                            targetType: 'personal_token',
                            targetId: String(token._id),
                            metadata: { permissions: body.permissions }
                        });
                        return generateSuccess(
                            { ...presentPersonalToken(token), secret: plaintext },
                            201
                        );
                    });
                })
            );
    });
};

/**
 * Tell the owner a token now exists. The address is resolved fresh from the owner's id, never
 * stored on the token.
 */
const notifyCreated = (userId: string, token: PersonalTokenDocument): void => {
    mailOwner(
        userId,
        (locale) =>
            personalTokenCreatedEmail(
                locale,
                token.name,
                displayIdOf(token.publicPrefix),
                longUtcDateTime(locale, token.expiresAt)
            ),
        'Could not mail the owner of a new personal token.'
    );
};

/** What a revoke answers: a refusal now, or the revoke's own success once it has run. */
type RevokeAnswer =
    | ResponseReject
    | ResponseSuccess<undefined>
    | Promise<ResponseSuccess<undefined> | ResponseReject>;

/**
 * Revoke a token if it is in `context`'s tenant. Idempotent: an already-revoked token is a success.
 * Only the request that stamped the token audits and mails.
 *
 * @param token - the stored token, already matched to the caller by the door that called this
 * @param context - the caller
 * @param staff - whether staff did it (audited as admin, and the owner is mailed who did)
 */
const revokeToken = (
    token: PersonalTokenDocument,
    context: TenantCallerContext,
    staff: boolean
): Promise<ResponseSuccess<undefined>> => {
    if (token.revokedAt) return Promise.resolve(generateSuccess(undefined));

    return personalTokenRepository.revokeMany([String(token._id)], new Date()).then((changed) => {
        if (changed === 0) return generateSuccess(undefined);

        recordAudit(context, {
            action: staff
                ? personalTokensAuditActions.ADMIN_PERSONAL_TOKEN_REVOKED
                : personalTokensAuditActions.AUTH_PERSONAL_TOKEN_REVOKED,
            outcome: 'success',
            targetType: 'personal_token',
            targetId: String(token._id),
            metadata: { credential: displayIdOf(token.publicPrefix) }
        });
        // Revoking your own sends none; staff revoking someone else's tells the owner who did.
        if (staff && context.caller.id !== token.userId)
            notifyRevokedByStaff(token, context.caller.id);
        return generateSuccess(undefined);
    });
};

/** Tell the owner staff revoked their token, naming who. */
const notifyRevokedByStaff = (
    token: PersonalTokenDocument,
    revokerId: string | null | undefined
): void => {
    void (revokerId ? userService.getById(revokerId) : Promise.resolve(undefined))
        .then((revoker) => {
            mailOwner(
                token.userId,
                (locale) =>
                    personalTokenRevokedByStaffEmail(
                        locale,
                        labelOf(token),
                        revoker?.username ?? ''
                    ),
                'Could not mail the owner of a personal token revoked by staff.'
            );
        })
        .catch((error: unknown) => {
            logger.warn({ message: 'Could not name who revoked a personal token.', error });
        });
};

/**
 * Revoke one of the caller's own tokens. Another person's, an unknown id and another tenant's are
 * the same 404, an administrator's request included.
 */
export const revokeOwn = (
    id: string,
    context: TenantCallerContext
): Promise<ResponseSuccess<undefined> | ResponseReject> =>
    ownTokenOf(id, context).then((token): RevokeAnswer => {
        if (!token) return generateReject(404, [t('generic.error-item-gone')]);
        return revokeToken(token, context, false);
    });

/** Revoke any person's token in this tenant: the staff door. The owner is mailed who did it. */
export const revokeAny = (
    id: string,
    context: TenantCallerContext
): Promise<ResponseSuccess<undefined> | ResponseReject> =>
    personalTokenRepository.findById(id).then((token): RevokeAnswer => {
        if (token?.tenant !== context.caller.tenantId)
            return generateReject(404, [t('generic.error-item-gone')]);
        return revokeToken(token, context, true);
    });

/**
 * Revoke every live token a person's ended sessions made: what `account` asks for when
 * sessions end wholesale (a password change or reset, logout everywhere, an email change undone).
 * A token outlives every session. Audited as the system's act, then the owner is mailed the list.
 * A person with nothing live gets neither.
 *
 * Only tokens made by a session the change ended: the relay may deliver twice, and a token made
 * after the change by a new login must survive the second delivery, while one made after it by an
 * old session (stamped after `endedAt`, the commit still to come) must not.
 *
 * @param userId - the owner
 * @param reason - which `account` event asked for this
 * @param endedAt - the epoch the change stored
 */
export const revokeAllMadeBy = (
    userId: string,
    reason: TokensRevokedReason,
    endedAt: Date
): Promise<void> =>
    personalTokenRepository.findLiveByOwner(userId).then((found) => {
        const live = found.filter((token) => madeByEndedSession(token.sessionEpoch, endedAt));
        if (live.length === 0) return undefined;

        return personalTokenRepository
            .revokeMany(
                live.map((token) => String(token._id)),
                new Date()
            )
            .then(() => {
                recordAudit(systemCallerContext('PersonalToken'), {
                    action: personalTokensAuditActions.SYSTEM_PERSONAL_TOKENS_REVOKED_ON_COMPROMISE,
                    outcome: 'success',
                    targetType: 'user',
                    targetId: userId,
                    metadata: { count: live.length, reason }
                });
                mailOwner(
                    userId,
                    (locale) =>
                        personalTokensRevokedEmail(
                            locale,
                            reason,
                            live.map((token) => labelOf(token))
                        ),
                    'Could not mail the owner of revoked personal tokens.'
                );
            });
    });

/**
 * The account data export's section: the person's own tokens, metadata only. No hash and no public
 * prefix, so nothing in the download can be used to find or forge a token; the id only names a row
 * the owner's own routes read.
 *
 * @param userId - the caller's own id
 */
export const findOwnPersonalTokens = (userId: string): Promise<ExportPersonalToken[]> =>
    readAll(
        (page) =>
            personalTokenRepository
                .search({ page, pageSize: MAX_CONFIGURED_PAGE_SIZE }, { userId }, { createdAt: -1 })
                .then((result) => result.items),
        MAX_CONFIGURED_PAGE_SIZE
    ).then((rows) =>
        rows.map(({ id, name, permissions, lastUsedAt, expiresAt, revokedAt, createdAt }) => ({
            id,
            name,
            permissions,
            status: personalTokenStatus({ revokedAt, expiresAt }, false),
            ...(lastUsedAt && { lastUsedAt }),
            expiresAt,
            ...(revokedAt && { revokedAt }),
            createdAt
        }))
    );

/**
 * What a hard account deletion owes this collection: the person's tokens are deleted in the
 * erasure's own transaction.
 *
 * @param userId - the erased account
 * @param session - the erasure's transaction
 */
export const eraseOwnedTokens = (userId: string, session: ClientSession): Promise<undefined> =>
    personalTokenRepository.deleteByOwner(userId, session).then(() => undefined);
