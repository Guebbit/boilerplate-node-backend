/**
 * @module
 * The self-hosted option behind the human-challenge port: ALTCHA, a proof-of-work challenge this
 * server issues and verifies itself. No vendor, no third-party script, no traffic leaving the
 * deployment — the reason to pick it over `turnstile`. The cost is that the work runs on the
 * visitor's device, which taxes an honest phone harder than a rented server.
 */

import { createChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import { verify } from 'altcha-lib/frameworks/shared';
import type { HumanChallengeProvider, IssuedChallenge } from './index';
import type { RungVerdict } from '../antibot-verdict';
import { claim, isSpent } from './altcha-store';
import { logger } from '@infrastructure/adapters/logger';
import { isPlainObject } from '@infrastructure/object-guards';
import { ALTCHA_SECRET_MIN_LENGTH, antibotConfig } from '@infrastructure/adapters/config';

/**
 * PBKDF2 rather than Argon2id: it runs on WebCrypto everywhere, while Argon2 is native only on
 * Node 24.7+ and absent on Bun and Deno. A boilerplate should start on the portable one.
 * https://github.com/altcha-org/altcha-lib/blob/main/docs/algorithms.md
 */
const ALGORITHM = 'PBKDF2/SHA-256';

/** How long a challenge stays solvable, in seconds. */
const TTL_SECONDS = 300;

/**
 * The HMAC secret challenge signatures are built on — its own secret, so rotating a login secret
 * never invalidates an in-flight challenge or the reverse.
 *
 * @throws {Error} when the provider is selected without one: an unsigned challenge would let a
 *   caller mint itself a trivial one.
 */
const signatureSecret = (): string => {
    const secret = antibotConfig().NODE_ANTIBOT_ALTCHA_SECRET ?? '';
    if (secret.length < ALTCHA_SECRET_MIN_LENGTH)
        throw new Error('NODE_ANTIBOT_PROVIDER is altcha but its secret is unset or too short.');
    return secret;
};

/**
 * altcha-lib: build a signed challenge for the widget to solve. `expiresAt` is what makes a stale
 * challenge unusable; `cost` is how much work solving it takes.
 * https://github.com/altcha-org/altcha-lib#createchallenge
 */
const issue = (): Promise<IssuedChallenge> =>
    createChallenge({
        algorithm: ALGORITHM,
        /**
         * Iteration count the solver works through, and the dial a deployment turns. Higher taxes a
         * bot's CPU and an honest visitor's alike — raise it only as far as abuse justifies.
         */
        cost: antibotConfig().NODE_ANTIBOT_ALTCHA_COST,
        deriveKey,
        expiresAt: new Date(Date.now() + TTL_SECONDS * 1000),
        hmacSignatureSecret: signatureSecret()
    }).then((challenge) => ({
        parameters: challenge.parameters,
        signature: challenge.signature ?? ''
    }));

/**
 * The id altcha-lib itself would single-use-check, read the same way for both payload types: a
 * `client` payload's `challenge.parameters.data.challengeId`, else its `nonce`; a `server`
 * payload's `id`. altcha-lib keeps that reader private, so this is a copy.
 * https://github.com/altcha-org/altcha-lib
 *
 * @param decoded - the payload, already JSON-parsed and not yet trusted
 * @returns the id, or `undefined` when the payload has no usable one
 */
const challengeIdOf = (decoded: unknown): string | undefined => {
    if (!isPlainObject(decoded)) return undefined;
    if ('verificationData' in decoded)
        return typeof decoded.id === 'string' ? decoded.id : undefined;
    if (!isPlainObject(decoded.challenge) || !isPlainObject(decoded.challenge.parameters))
        return undefined;
    const { data, nonce } = decoded.challenge.parameters;
    const challengeId = isPlainObject(data) ? data.challengeId : undefined;
    // altcha-lib stringifies it; a string or a number is the only thing a real challenge carries.
    if (typeof challengeId === 'string' || typeof challengeId === 'number')
        return String(challengeId);
    return typeof nonce === 'string' ? nonce : undefined;
};

/**
 * The challenge id inside a widget's base64 payload, or `undefined` when it does not decode.
 * `JSON.parse` and `atob` report malformed input only by throwing, hence the one `try`.
 *
 * @param payload - what the widget sent back
 */
const payloadId = (payload: string): string | undefined => {
    // eslint-disable-next-line no-restricted-syntax -- atob and JSON.parse have no non-throwing form; an undecodable payload is a refusal, not a crash
    try {
        return challengeIdOf(JSON.parse(atob(payload)));
    } catch {
        return undefined;
    }
};

/**
 * altcha-lib: verify the payload the widget returns — signature, expiry and the work itself.
 * Single-use is ours, around it: a read-only "already spent?" first, so a replayed payload is
 * refused before the work is checked again, and the claim only for a payload that verified.
 * Our store is not handed to the library's `verify`: the library would record the id itself
 * after verifying, and `claim()` would then find it taken and refuse every valid payload.
 * A payload with no id cannot be made single-use, so it is refused.
 * https://github.com/altcha-org/altcha-lib#verifysolution
 */
const check = (payload: string): Promise<RungVerdict> => {
    const id = payloadId(payload);
    if (id === undefined) return Promise.resolve('refused');

    return (
        isSpent(id)
            /**
             * `signatureSecret`'s throw has to happen INSIDE the chain: raised while evaluating an
             * argument it would escape synchronously, past the `.catch` that makes a broken
             * deployment refuse callers rather than 500 at them.
             */
            .then((spent) =>
                spent
                    ? false
                    : verify(payload, deriveKey, signatureSecret()).then(
                          (result) => result.verification?.verified === true
                      )
            )
            .then((verified) => (verified ? claim(id) : false))
            .then((won) => (won ? 'ok' : 'refused'))
    );
};

/** ALTCHA behind the port: this server issues the challenge and verifies the solution. */
export const altchaProvider: HumanChallengeProvider = {
    name: 'altcha',
    /**
     * The widget needs no key — it is told where to fetch a challenge, named by the caller
     * (the human-challenge module's own controller), never hard-coded in this adapter.
     */
    publicParameters: (challengeUrl) => ({ challengeUrl }),
    issueChallenge: issue,
    verify: (token) =>
        check(token).catch((error: unknown) => {
            // A broken deployment (no secret) or a failed store read: refused, and logged.
            // Stryker disable all
            logger.warn('Altcha verification failed', { provider: 'altcha', error });
            // Stryker restore all
            return 'refused';
        })
};
