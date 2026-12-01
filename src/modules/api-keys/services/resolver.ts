/**
 * @module
 * The `CredentialResolver` this module installs into `kernel/authentication.ts`: turns a
 * presented `sk_...` bearer token into the `Caller` it names, re-floored against its minter's
 * CURRENT permissions on every request. `module.ts` only registers the result, from `onRegistered`
 * —
 * the resolution logic itself lives here, alongside the rest of this module's services.
 *
 * @see docs/understand/security.md#machine-to-machine-credentials
 */

import { logger } from '@infrastructure/adapters/logger';
import type { Resolution, ResolvedCredential } from '@kernel/authentication';
import { isRuleId, keysInScope, assembleCaller } from '@kernel/permissions';
import { heldRules } from '@kernel/ability';
import { accessService } from '@modules/access';
import { userService } from '@modules/users';
import type { Caller } from '@types';
import { apiKeyRepository } from '../repository';
import { verifyApiKey, parseApiKeyToken, displayIdOf } from '../credentials';
import type { ApiKeyDocument } from '../model';

/**
 * How stale a key's `lastUsedAt` may get before a use stamps it again. A busy key would otherwise
 * write on every request; a minute keeps "last used" honest to the minute and caps the writes.
 * Requests already in flight when the minute ends may each still write once.
 */
const LAST_USED_THROTTLE_MS = 60_000;

/** The minter's current tenant caller, and when one of their keys last stamped them as active. */
interface CurrentMinter {
    caller: Caller;
    lastApiKeyUseAt: Date | undefined;
}

/**
 * The minter's CURRENT tenant caller, re-derived rather than trusted from the key's own stored
 * permission snapshot — the check-time half of "a key holds a subset of the minter's permissions,
 * never more" (the mint-time half is `services/api-keys.ts#isMintable`). Same defensive shape as
 * `kernel/permissions.ts#keysInScope`'s own caller flooring: never trust a cached list, re-derive
 * from the authoritative source on every check — `keysInScope` itself is what does that
 * derivation, `roles.tenant` and all, so this stays a call rather than a second copy of it.
 * `heldRules` is what then reads the result — the rules the CASL ability was built from, never its
 * answer to a plain action, which cannot tell a customer's own-rows rule from a staff one.
 *
 * `findAuthenticatableById` — not `findById` — for the same reason `account/module.ts`'s own
 * resolver uses it: a deactivated or soft-deleted minter must stop granting access on their very
 * next request, not merely at their next login. `undefined` here is what makes `fromBearerToken`
 * refuse every key they minted, without this document ever being touched.
 *
 * The loaded user also hands back its `lastApiKeyUseAt`, so the resolver can skip a stamp the
 * day's throttle would refuse anyway.
 */
const currentCallerOf = (apiKey: ApiKeyDocument): Promise<CurrentMinter | undefined> =>
    userService.findAuthenticatableById(apiKey.createdByUserId).then((user) => {
        if (!user) return undefined;

        return accessService.rolesOf(apiKey.createdByUserId, apiKey.tenant).then((roles) => {
            /**
             * The minter's staff role counts only with an authenticator app armed, as for their own
             * session (`callerInScope`): a key never holds more than the person does.
             */
            const permissions = keysInScope(
                user.authenticatorEnabledAt ? roles.tenant : null,
                'tenant'
            );

            return {
                caller: assembleCaller(
                    apiKey.createdByUserId,
                    apiKey.tenant,
                    'tenant',
                    permissions
                ),
                lastApiKeyUseAt: user.lastApiKeyUseAt
            };
        });
    });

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
 * This module's `sk_...` verify path: parse, prefix lookup, hash compare, then re-floor against
 * the minter's current caller. Every refusal — malformed token, unknown prefix, wrong secret,
 * revoked, expired, minter banned or gone (`suspended`) — resolves a `{ miss }`, the same "no
 * caller" outcome `kernel/authentication.ts#resolveCredential` expects; none of them throws.
 * `revoked` and `suspended` also name the key (`credentialId`): its secret matched.
 */
export const fromBearerToken = (token: string): Promise<Resolution<ResolvedCredential>> => {
    const parsed = parseApiKeyToken(token);
    if (!parsed) return Promise.resolve({ miss: 'malformed' });

    return apiKeyRepository.findActiveByPrefix(parsed.publicPrefix).then((apiKey) => {
        if (!apiKey) return missFor(token, parsed.publicPrefix);
        if (!verifyApiKey(token, apiKey.hash)) return { miss: 'invalid_signature' as const };

        return currentCallerOf(apiKey).then((minter) => {
            /**
             * A banned, soft-deleted or erased minter suspends their keys, before anything is
             * stamped: an unban or a restore brings them back untouched.
             */
            if (!minter) {
                return {
                    miss: 'suspended' as const,
                    credentialId: displayIdOf(apiKey.publicPrefix)
                };
            }
            const currentCaller = minter.caller;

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
             * The minter counts as active while their key is in use (the inactivity reaper reads
             * it). Same fire-and-forget: a lost stamp costs a stale reading, nothing more. The
             * loaded stamp lets the service skip the query inside its daily throttle.
             */
            void userService
                .touchApiKeyUse(apiKey.createdByUserId, minter.lastApiKeyUseAt)
                .catch((error: unknown) => {
                    logger.warn({
                        message: 'Could not stamp the minter of an api key as active.',
                        apiKeyId: String(apiKey._id),
                        error
                    });
                });

            /**
             * The literal rules: a minter whose role now gives only the own-rows `read:Note`, not the
             * `display:Note` the credential was minted with, and must not pass for it.
             */
            const minterKeys = heldRules(currentCaller);
            const held = apiKey.permissions.filter((key) => isRuleId(key) && minterKeys.has(key));

            /**
             * Never fewer than a stranger holds: a read scope compiled from `request.caller` (the
             * catalogue's, since `callerScope` takes it) would otherwise hide the public storefront
             * from a key that was minted for something else. `keysInScope(null, ...)` is that
             * baseline, the same one a signed-in session is unioned with.
             */
            const permissions = [...new Set([...held, ...keysInScope(null, 'tenant')])];

            const resolved: ResolvedCredential = {
                caller: assembleCaller(
                    apiKey.createdByUserId,
                    apiKey.tenant,
                    'tenant',
                    permissions
                ),
                credentialId: displayIdOf(apiKey.publicPrefix)
            };

            return { ok: resolved };
        });
    });
};
