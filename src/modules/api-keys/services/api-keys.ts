/**
 * @module
 * Credential CRUD: list, mint (validates the subset, mints, audits), revoke (soft, audits, mails),
 * and what an owner's erasure does to their keys.
 * Tenant-scoped throughout — every read and write narrows to `context.caller.tenantId`, which any
 * `<action>:ApiKey` caller always carries (every `ApiKey` rule is `scope: tenant` in
 * `shared/authorization-keys.generated.yaml`, and `Caller.tenantId` is null only in platform scope).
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
import { userService } from '@modules/users';
import { sessionIsCurrent, madeByEndedSession } from '@modules/account/friends/api-keys';
import type { TenantCallerContext } from '@types';
import { readAll, MAX_CONFIGURED_PAGE_SIZE } from '@infrastructure/persistence/search';
import { mayHoldOnCredential } from '@kernel/ability';
import type { AfterErase, PersonalDataSubject } from '@kernel/registry';
import { systemCallerContext } from '@kernel/permissions';
import type {
    CreateApiKeyRequest,
    ApiKeyCreated,
    ApiKey,
    ApiKeysResponse,
    ExportApiKey
} from '@types';
import { latestExpiry } from '@infrastructure/security/opaque-credential';
import { apiKeyRepository, type StoredApiKey } from '../repository';
import { mintApiKey, displayIdOf } from '../credentials';
import { apiKeysAuditActions } from '../audit';
import { ERROR_CODES } from '@api/error-codes';
import { apiKeyStatus, presentApiKey } from '../presenter';
import { actionsForRows } from './actions';
import { notifyReplace, notifyRevokedByManager } from './notices';
import { apiKeyMintedEmail, apiKeysRevokedEmail, type KeysRevokedReason } from '../emails';
import type { ApiKeyDocument } from '../model';

/**
 * Tell the minter, out of band, that a credential now exists. Fire-and-forget: the key already
 * exists, and a queue that is briefly down must not turn a mint into an error. The address is
 * resolved fresh from the minter's id, never stored on the key.
 *
 * @param minterId - who minted it
 * @param apiKey - the stored credential
 */
const notifyMinted = (minterId: string, apiKey: ApiKeyDocument): void => {
    void userService
        .getById(minterId)
        .then((minter) => {
            if (!minter) return;
            const locale = minter.locale ?? getDefaultLocale();
            const expires = longUtcDateTime(locale, apiKey.expiresAt);
            const mail = apiKeyMintedEmail(
                locale,
                apiKey.name,
                displayIdOf(apiKey.publicPrefix),
                expires
            );
            return enqueueEmail(
                { to: minter.email, subject: mail.subject },
                mail.template,
                mail.data
            );
        })
        .catch((error: unknown) => {
            logger.warn({ message: 'Could not mail the minter of a new API key.', error });
        });
};

/**
 * Every credential this account created, newest first — for the account's own data export.
 * Metadata only, never a secret — the same transform the admin list already applies
 * (`model.ts#applyApiKeyTransform` omits `hash`) drops the secret here too; nothing
 * module-specific to redact beyond what the wire shape already never carries. Unpaginated on
 * purpose: an export is a one-time full answer, not a listing a client pages through.
 *
 * @param userId - the caller's own id
 */
export const findOwnApiKeys = (userId: string): Promise<ExportApiKey[]> =>
    // The subject is exporting their own data, so they are not banned (`false`).
    readAll(
        (page) =>
            apiKeyRepository
                .search(
                    { page, pageSize: MAX_CONFIGURED_PAGE_SIZE },
                    { createdByUserId: userId },
                    { createdAt: -1 }
                )
                .then((result) => result.items),
        MAX_CONFIGURED_PAGE_SIZE
    ).then((rows) => rows.map((row) => ({ ...row, status: apiKeyStatus(row, false) })));

/**
 * What a hard account deletion owes this collection — the `personalData.erase` hook (see
 * `module.ts`'s manifest), joining the caller's own hard-delete transaction.
 *
 * A key outlives its owner's departure, so an erased account's keys lose their owner and keep
 * working; only a BANNED owner's live keys are revoked (the ban said they should not act), in the
 * same transaction. After the commit, the key managers are told which keys need replacing, naming
 * keys only, never the person.
 *
 * @param subject - who is erased; `active` tells a ban from a departure
 * @param session - the erasure's transaction
 */
export const eraseOwnedKeys = (
    subject: PersonalDataSubject,
    session: ClientSession
): Promise<AfterErase | undefined> =>
    apiKeyRepository.findActiveByOwner(subject.userId, session).then((live) => {
        const banned = !subject.active;
        const revoke = banned
            ? apiKeyRepository.revokeMany(
                  live.map((key) => String(key._id)),
                  new Date(),
                  session
              )
            : Promise.resolve(0);

        return revoke
            .then(() => apiKeyRepository.clearOwner(subject.userId, session))
            .then(() =>
                live.length === 0
                    ? undefined
                    : () => {
                          if (banned)
                              recordAudit(systemCallerContext('ApiKey'), {
                                  action: apiKeysAuditActions.SYSTEM_API_KEYS_REVOKED_ON_ERASURE,
                                  outcome: 'success',
                                  targetType: 'user',
                                  targetId: subject.userId,
                                  metadata: { count: live.length }
                              });
                          return Promise.all(
                              live.map((key) =>
                                  notifyReplace(
                                      key,
                                      banned ? 'owner-erased-banned' : 'owner-erased'
                                  )
                              )
                          ).then(() => undefined);
                      }
            );
    });

/**
 * Gives each stored row its `status` and `owner`: whether the owner is banned, and who they are,
 * are facts about the users collection — one lookup per DISTINCT owner, not per row.
 *
 * @param rows - the stored credentials of one page
 * @param context - the caller, whose keys decide each row's `actions`
 */
const withStatus = (rows: StoredApiKey[], context: TenantCallerContext): Promise<ApiKey[]> =>
    apiKeyRepository.ownersOf(rows.map((row) => row.id)).then((ownerOf) =>
        Promise.all(
            [...new Set(ownerOf.values())].map((ownerId) =>
                userService.getById(ownerId).then((user) => [ownerId, user] as const)
            )
        ).then((entries) => {
            const owners = new Map(entries);
            const actionsFor = actionsForRows(context);
            return rows.map((row) => {
                const owner = owners.get(ownerOf.get(row.id) ?? '');
                return {
                    ...row,
                    ...(owner
                        ? { owner: { id: String(owner._id), username: owner.username } }
                        : {}),
                    status: apiKeyStatus(row, owner?.active === false),
                    actions: actionsFor(row)
                };
            });
        })
    );

/**
 * List this tenant's credentials, newest first unless `sort` says otherwise. Never returns a
 * secret — see `model.ts`'s transform. `maxExpiresAt` is the latest expiry a mint accepts now.
 */
export const list = (
    context: TenantCallerContext,
    filters: { page?: unknown; pageSize?: unknown; sort?: string[] }
): Promise<ApiKeysResponse> =>
    apiKeyRepository.search(filters, { tenant: context.caller.tenantId }).then(({ items, meta }) =>
        withStatus(items, context).then((rows) => ({
            items: rows,
            meta,
            maxExpiresAt: latestExpiry().toISOString()
        }))
    );

/**
 * One of this tenant's credentials, with the same `status` the list gives it. Never a secret.
 *
 * @param id - the credential
 * @param context - the caller; another tenant's credential is the same 404 as a missing one
 * @returns the credential, or the 404
 */
export const get = (
    id: string,
    context: TenantCallerContext
): Promise<ResponseSuccess<ApiKey> | ResponseReject> =>
    apiKeyRepository.findById(id).then((apiKey) => {
        if (apiKey?.tenant !== context.caller.tenantId)
            return generateReject(404, [t('generic.error-item-gone')]);
        return withStatus([presentApiKey(apiKey)], context).then(([row]) => generateSuccess(row));
    });

/**
 * Mint a credential. `body.permissions` must be a non-empty subset of what the minter currently
 * holds — checked here, once, at creation. The key then holds exactly those rules, fixed: a minter
 * demoted afterwards leaves a key that keeps working, and the key managers are mailed to replace it
 * (`./owner-changes.ts`).
 *
 * The key stores the session epoch its minting session was proved under, and the session is read
 * once more after the insert: when its epoch moved, the row is deleted and the answer is 401, so a
 * mint held until the sessions ended leaves no live key. Nothing reads that mark when a key is USED.
 *
 * @returns a 422 on `expiresAt` when it is not in the future or is more than a year ahead, and a
 *   422 naming the offending keys when `permissions` asks for anything the minter doesn't hold,
 *   isn't a declared tenant key at all, or is one a key cannot use
 */
export const mint = (
    body: CreateApiKeyRequest,
    context: TenantCallerContext
): Promise<ResponseSuccess<ApiKeyCreated> | ResponseReject> => {
    const now = new Date();
    const expiresAt = new Date(body.expiresAt);
    // A past end date mints a credential that is dead on arrival: refused, not stored.
    if (expiresAt <= now)
        return Promise.resolve(
            generateReject(422, [fieldError('expiresAt', t('api-keys.expiry-past'))])
        );
    // A credential that never expires is one that is never rotated: bounded at mint, not at use.
    if (expiresAt > latestExpiry(now))
        return Promise.resolve(
            generateReject(422, [fieldError('expiresAt', t('api-keys.expiry-too-far'))])
        );

    const invalid = body.permissions.filter(
        (key) => !mayHoldOnCredential(key, 'api_key', context.caller)
    );
    if (invalid.length > 0)
        return Promise.resolve(
            // `permissions` beside `field`: a client gives each refused key its own message.
            generateReject(422, [
                fieldError(
                    'permissions',
                    t('api-keys.permission-not-mintable'),
                    ERROR_CODES.VALIDATION_ERROR,
                    { permissions: invalid }
                )
            ])
        );

    // A caller no session carries has no epoch to make a key under: refused like a session that ended.
    const { sessionEpoch } = context;
    if (sessionEpoch === undefined) return Promise.resolve(generateReject(401));

    const { plaintext, publicPrefix, hash } = mintApiKey();

    return apiKeyRepository
        .create({
            tenant: context.caller.tenantId,
            name: body.name,
            publicPrefix,
            hash,
            permissions: body.permissions,
            /**
             * `router.use(getAuth, isAuth)` demands a live session before any route here is
             * reached, so `id` is never the stranger case `Caller` otherwise allows for.
             */
            createdByUserId: context.caller.id!,
            sessionEpoch,
            expiresAt
        })
        .then((apiKey) =>
            // Read again after the insert: a mint held until the sessions ended must not leave a live key.
            sessionIsCurrent(context.caller.id!, sessionEpoch).then((current) =>
                current ? apiKey : apiKeyRepository.deleteOne(apiKey).then(() => undefined)
            )
        )
        .then((apiKey) => {
            if (!apiKey) return generateReject(401);
            notifyMinted(context.caller.id!, apiKey);
            recordAudit(context, {
                action: apiKeysAuditActions.ADMIN_API_KEY_MINTED,
                outcome: 'success',
                targetType: 'api_key',
                targetId: String(apiKey._id),
                metadata: { permissions: body.permissions }
            });
            return generateSuccess(
                {
                    ...presentApiKey(apiKey),
                    secret: plaintext
                },
                201
            );
        });
};

/**
 * Revoke a credential. Idempotent: revoking an already-revoked key is a no-op success, not a 404.
 * A concurrent revoke is a no-op too, audited once: only the request that stamped the key writes the row.
 *
 * Not protected like a staff account: revoking only takes access away, so an administrator may
 * revoke a fellow administrator's leaked key. Stripe and GitHub let any org admin do the same.
 * The route's own key and the tenant check are the whole gate. A revoke that changed the row
 * mails the key's owner and the other key managers (`./notices.ts#notifyRevokedByManager`).
 */
export const revoke = (
    id: string,
    context: TenantCallerContext
): Promise<ResponseSuccess<undefined> | ResponseReject> =>
    apiKeyRepository.findById(id).then((apiKey) => {
        if (apiKey?.tenant !== context.caller.tenantId)
            return generateReject(404, [t('generic.error-item-gone')]);
        if (apiKey.revokedAt) return generateSuccess(undefined);

        // Guarded update: stamps only a still-live key, so a request that lost the race changes 0.
        return apiKeyRepository.revokeMany([id], new Date()).then((changed) => {
            if (changed > 0) {
                recordAudit(context, {
                    action: apiKeysAuditActions.ADMIN_API_KEY_REVOKED,
                    outcome: 'success',
                    targetType: 'api_key',
                    targetId: id,
                    metadata: { credential: displayIdOf(apiKey.publicPrefix) }
                });
                // Fire-and-forget: the revoke already holds.
                if (context.caller.id) notifyRevokedByManager(apiKey, context.caller.id);
            }
            return generateSuccess(undefined);
        });
    });

/**
 * Tell the owner which credentials just stopped working, and why. Fire-and-forget like
 * {@link notifyMinted}: the revocation already holds.
 *
 * @param userId - the minter
 * @param reason - which event revoked them
 * @param revoked - the credentials that were live and are now revoked
 */
const notifyRevoked = (
    userId: string,
    reason: KeysRevokedReason,
    revoked: readonly ApiKeyDocument[]
): Promise<void> =>
    userService
        .getById(userId)
        .then((owner) => {
            if (!owner) return;
            const mail = apiKeysRevokedEmail(
                owner.locale ?? getDefaultLocale(),
                reason,
                revoked.map((key) => `${key.name} (${displayIdOf(key.publicPrefix)})`)
            );
            return enqueueEmail(
                { to: owner.email, subject: mail.subject },
                mail.template,
                mail.data
            );
        })
        .catch((error: unknown) => {
            logger.warn({
                message: 'Could not mail the owner of revoked API keys.',
                userId,
                error
            });
        });

/**
 * Revoke every live credential a person minted — what `account` asks for when their sessions are
 * ended wholesale (logout everywhere, a password reset, an email change undone: each means "I may
 * be compromised"). A key outlives every session. Audited as the system's act, then the owner is
 * mailed the list and the key managers are asked to replace each key. A person with nothing live
 * gets neither.
 *
 * @param userId - the minter
 * @param reason - which `account` event asked for this
 * @param endedAt - when the sessions ended, the epoch that move stored; a key made under that or a
 *   later epoch is left alone, one with no epoch is taken
 */
export const revokeAllMintedBy = (
    userId: string,
    reason: KeysRevokedReason,
    endedAt: Date
): Promise<void> =>
    apiKeyRepository.findActiveByOwner(userId).then((found) => {
        // Only keys made by a session that ended: a relay that delivers twice must not revoke
        // the replacement the person made after the first delivery.
        const live = found.filter((key) => madeByEndedSession(key.sessionEpoch, endedAt));
        if (live.length === 0) return undefined;

        return apiKeyRepository
            .revokeMany(
                live.map((key) => String(key._id)),
                new Date()
            )
            .then(() => {
                recordAudit(systemCallerContext('ApiKey'), {
                    action: apiKeysAuditActions.SYSTEM_API_KEYS_REVOKED_ON_COMPROMISE,
                    outcome: 'success',
                    targetType: 'user',
                    targetId: userId,
                    metadata: { count: live.length, reason }
                });
                return Promise.all([
                    notifyRevoked(userId, reason, live),
                    ...live.map((key) => notifyReplace(key, 'owner-compromised'))
                ]).then(() => undefined);
            });
    });
