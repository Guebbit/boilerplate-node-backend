/**
 * @module
 * The `CredentialResolver` this module installs into `kernel/authentication.ts` for kind
 * `personal_token`: turns a presented `pat_…` bearer into the token and the person it acts for.
 * The kernel builds the request's context from that owner and caps the token at the owner's rules
 * at this very call; this file never decides what the token may do.
 *
 * @see docs/modules/personal-tokens.md#the-token
 */

import { logger } from '@infrastructure/adapters/logger';
import type { Resolution, ResolvedCredential } from '@kernel/authentication';
import { ownerContextOf } from '@modules/account/friends/personal-tokens';
import { personalTokenRepository } from '../repository';
import { verifyPersonalToken, parsePersonalToken, displayIdOf } from '../credentials';

/**
 * How stale a token's `lastUsedAt` may get before a use stamps it again: a busy token would
 * otherwise write on every request. Requests already in flight when the minute ends may each still
 * write once.
 */
const LAST_USED_THROTTLE_MS = 60_000;

/**
 * Why a live lookup found nothing usable. A token that does not exist, or whose secret is wrong, is
 * `invalid_signature`, so a guessed prefix is never told apart from a never-made one. Only a
 * presented secret that DOES match a retired row is `revoked` or `expired`, and both name the token.
 */
const missFor = (token: string, publicPrefix: string): Promise<Resolution<ResolvedCredential>> =>
    personalTokenRepository.findAnyByPrefix(publicPrefix).then((row) => {
        if (!row || !verifyPersonalToken(token, row.hash)) return { miss: 'invalid_signature' };
        return {
            miss: row.revokedAt ? 'revoked' : 'expired',
            credentialId: displayIdOf(row.publicPrefix)
        };
    });

/**
 * This module's `pat_…` verify path: parse, prefix lookup, hash compare, then the owner. Every
 * refusal resolves a `{ miss }`; none throws. An owner who may not authenticate (banned, removed,
 * waiting for deletion) is `suspended`, naming the token, and an unban brings it back.
 *
 * Stamps the token's own `lastUsedAt` at most once a minute, never the owner's activity: a script
 * running all night must not keep an account out of the inactivity sweep.
 */
export const fromBearerToken = (token: string): Promise<Resolution<ResolvedCredential>> => {
    const parsed = parsePersonalToken(token);
    if (!parsed) return Promise.resolve({ miss: 'malformed' });

    return personalTokenRepository.findActiveByPrefix(parsed.publicPrefix).then((row) => {
        if (!row) return missFor(token, parsed.publicPrefix);
        if (!verifyPersonalToken(token, row.hash)) return { miss: 'invalid_signature' as const };

        const credentialId = displayIdOf(row.publicPrefix);

        return ownerContextOf(row.userId).then((owner) => {
            if (!owner) return { miss: 'suspended' as const, credentialId };

            if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() >= LAST_USED_THROTTLE_MS) {
                // Fire-and-forget, as `api-keys`: a rejection has nobody else to catch it.
                void personalTokenRepository
                    .touchLastUsed(String(row._id))
                    .catch((error: unknown) => {
                        logger.warn({
                            message: 'Could not stamp the last-used time on a personal token.',
                            personalTokenId: String(row._id),
                            error
                        });
                    });
            }

            return {
                ok: {
                    kind: 'personal_token' as const,
                    owner,
                    permissions: row.permissions,
                    credentialId
                }
            };
        });
    });
};
