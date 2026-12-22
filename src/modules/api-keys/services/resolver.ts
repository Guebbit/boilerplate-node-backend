/**
 * @module
 * The `CredentialResolver` this module installs into `kernel/authentication.ts`: turns a
 * presented `sk_...` bearer token into the `Caller` it names. The key acts as itself: its id is
 * the caller id and its rules are the ones it was created with, fixed, plus what a stranger
 * holds. Only a banned owner suspends it. `module.ts` only registers the result, from
 * `onRegistered`; the resolution logic itself lives here.
 *
 * @see docs/understand/security.md#machine-to-machine-credentials
 */

import { logger } from '@infrastructure/adapters/logger';
import type { Resolution, ResolvedCredential } from '@kernel/authentication';
import { isRuleId, keysInScope, assembleCaller } from '@kernel/permissions';
import { userService } from '@modules/users';
import { apiKeyRepository } from '../repository';
import { verifyApiKey, parseApiKeyToken, displayIdOf } from '../credentials';

/**
 * How stale a key's `lastUsedAt` may get before a use stamps it again. A busy key would otherwise
 * write on every request; a minute keeps "last used" honest to the minute and caps the writes.
 * Requests already in flight when the minute ends may each still write once.
 */
const LAST_USED_THROTTLE_MS = 60_000;

/**
 * Why an active lookup found nothing usable. A key that no longer exists, or whose secret is wrong,
 * is `invalid_signature`; only a presented secret that DOES match a retired row is `revoked` or
 * `expired`, so a guessed prefix can never be told apart from a never-minted one. A revoked key
 * is named for the trail (its secret matched); an expired one is not.
 */
const missFor = (token: string, publicPrefix: string): Promise<Resolution<ResolvedCredential>> =>
    apiKeyRepository.findAnyByPrefix(publicPrefix).then((apiKey) => {
        if (!apiKey || !verifyApiKey(token, apiKey.hash)) return { miss: 'invalid_signature' };
        return apiKey.revokedAt
            ? { miss: 'revoked', credentialId: displayIdOf(apiKey.publicPrefix) }
            : { miss: 'expired' };
    });

/**
 * This module's `sk_...` verify path: parse, prefix lookup, hash compare, then the owner's ban
 * state. Every refusal — malformed token, unknown prefix, wrong secret, revoked, expired, owner
 * banned (`suspended`) — resolves a `{ miss }`, the same "no caller" outcome
 * `kernel/authentication.ts#resolveCredential` expects; none of them throws. `revoked` and
 * `suspended` also name the key (`credentialId`): its secret matched.
 *
 * The owner is read with `getById`, which includes a soft-deleted account: a deletion request or a
 * staff removal does not stop the key (an owner who is erased has no row to read).
 */
export const fromBearerToken = (token: string): Promise<Resolution<ResolvedCredential>> => {
    const parsed = parseApiKeyToken(token);
    if (!parsed) return Promise.resolve({ miss: 'malformed' });

    return apiKeyRepository.findActiveByPrefix(parsed.publicPrefix).then((apiKey) => {
        if (!apiKey) return missFor(token, parsed.publicPrefix);
        if (!verifyApiKey(token, apiKey.hash)) return { miss: 'invalid_signature' as const };

        // No owner id: the account was erased, and there is nobody to ask.
        const ownerLookup = apiKey.createdByUserId
            ? userService.getById(apiKey.createdByUserId)
            : Promise.resolve(undefined);

        return ownerLookup.then((owner) => {
            // A banned owner suspends the key, before anything is stamped: an unban brings it back.
            if (owner && !(owner.active ?? true)) {
                return {
                    miss: 'suspended' as const,
                    credentialId: displayIdOf(apiKey.publicPrefix)
                };
            }

            /**
             * Fire-and-forget — see `repository.ts#touchLastUsed`'s own doc comment for why this
             * path never awaits it. A rejection has nobody else to catch it, so it is logged here
             * rather than left to surface as an unhandled rejection with nothing to tie it back to
             * this key. At most one write a minute: the key was loaded above, so its stamp is
             * compared in memory.
             */
            if (
                !apiKey.lastUsedAt ||
                Date.now() - apiKey.lastUsedAt.getTime() >= LAST_USED_THROTTLE_MS
            ) {
                void apiKeyRepository.touchLastUsed(String(apiKey._id)).catch((error: unknown) => {
                    logger.warn({
                        message: 'Could not stamp the last-used time on an api key.',
                        apiKeyId: String(apiKey._id),
                        error
                    });
                });
            }

            /**
             * The owner counts as active while their key is in use (the inactivity reaper reads
             * it). Same fire-and-forget: a lost stamp costs a stale reading, nothing more. The
             * loaded stamp lets the service skip the query inside its daily throttle.
             */
            if (owner) {
                void userService
                    .touchApiKeyUse(String(owner._id), owner.lastApiKeyUseAt)
                    .catch((error: unknown) => {
                        logger.warn({
                            message: 'Could not stamp the owner of an api key as active.',
                            apiKeyId: String(apiKey._id),
                            error
                        });
                    });
            }

            /**
             * The rules it was created with, fixed: never re-derived from its owner. Never fewer
             * than a stranger holds: a read scope compiled from `request.caller` (the catalogue's,
             * since `callerScope` takes it) would otherwise hide the public storefront from a key
             * that was created for something else. `keysInScope(null, ...)` is that baseline, the
             * same one a signed-in session is unioned with.
             */
            const permissions = [
                ...new Set([...apiKey.permissions.filter(isRuleId), ...keysInScope(null, 'tenant')])
            ];

            const resolved: ResolvedCredential = {
                caller: assembleCaller(String(apiKey._id), apiKey.tenant, 'tenant', permissions),
                credentialId: displayIdOf(apiKey.publicPrefix)
            };

            return { ok: resolved };
        });
    });
};
