/**
 * @module
 * The worked example behind the human-challenge port: Cloudflare Turnstile. Shipped as a
 * reference implementation, not a recommendation — a deployment that selects it accepts a
 * third-party script in its pages and the data-protection question that comes with it.
 */

import type { HumanChallengeProvider } from './index';
import type { RungVerdict } from '../antibot-verdict';
import { antibotConfig } from '@infrastructure/adapters/config';
import { logger } from '@infrastructure/adapters/logger';
import { readCappedJson, DEFAULT_BODY_CAP_BYTES } from '@infrastructure/http/read-capped-body';

/** Where a token is exchanged for a verdict. */
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** How long to wait on Cloudflare before treating the answer as a refusal. */
const VERIFY_TIMEOUT_MS = 5000;

/**
 * The secret half of the Turnstile key pair, read fresh so a rotation needs no restart.
 *
 * @throws {Error} when the provider is selected without one — verifying against an absent secret
 *   would pass every caller, which is worse than refusing every caller.
 */
const secretKey = (): string => {
    const secret = antibotConfig().NODE_ANTIBOT_TURNSTILE_SECRET ?? '';
    if (!secret) throw new Error('NODE_ANTIBOT_PROVIDER is turnstile but its secret is unset.');
    return secret;
};

/**
 * The `error-codes` that say the DEPLOYMENT is wrong (no secret, or a wrong one) and not the
 * visitor: every caller is refused until someone fixes it, so they log at `error`.
 * https://developers.cloudflare.com/turnstile/get-started/server-side-validation/#error-codes
 */
const SECRET_ERROR_CODES = new Set(['missing-input-secret', 'invalid-input-secret']);

/** The `error-codes` that blame the visitor's token: an ordinary refusal, so nothing is logged. */
const TOKEN_ERROR_CODES = new Set([
    'missing-input-response',
    'invalid-input-response',
    'timeout-or-duplicate'
]);

/**
 * Logs why Cloudflare did not pass a token, when the reason is ours or theirs and not the
 * visitor's. Never the token or the secret: only the codes Cloudflare answered with.
 *
 * @param errorCodes - the `error-codes` of a body that did not say `success: true`
 */
const logRefusal = (errorCodes: readonly string[]): void => {
    // Stryker disable all
    if (errorCodes.some((code) => SECRET_ERROR_CODES.has(code))) {
        logger.error('Turnstile refused the deployment secret', {
            provider: 'turnstile',
            errorCodes
        });
    } else if (errorCodes.length === 0 || errorCodes.some((code) => !TOKEN_ERROR_CODES.has(code))) {
        logger.warn('Turnstile verification failed', { provider: 'turnstile', errorCodes });
    }
    // Stryker restore all
};

/**
 * Cloudflare Turnstile: exchange the client's token for a pass/fail, server side. `secret` and
 * `response` are the two required fields; `remoteip` is optional and only sharpens their scoring.
 * A non-200, a timeout or a malformed body all read as `refused` — never as a pass.
 * https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
 */
const siteverify = (token: string, remoteAddress?: string): Promise<RungVerdict> =>
    fetch(VERIFY_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            secret: secretKey(),
            response: token,
            ...(remoteAddress ? { remoteip: remoteAddress } : {})
        }),
        // Node: abort the request rather than hold a signup open on a slow dependency.
        signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
        // fetch: a redirect is an error, not something to follow to a host nobody chose.
        redirect: 'error'
    })
        .then((response) => {
            if (response.ok) return readCappedJson(response, DEFAULT_BODY_CAP_BYTES);
            // Stryker disable all
            logger.warn('Turnstile verification failed', {
                provider: 'turnstile',
                status: response.status
            });
            // Stryker restore all
            return undefined;
        })
        .then((body): RungVerdict => {
            /**
             * `readCappedJson` answers `unknown`; only Cloudflare's `success` flag and
             * `error-codes` are read, and anything else is `refused`.
             */
            const answer = body as { success?: boolean; 'error-codes'?: unknown } | undefined;
            if (answer === undefined) return 'refused';
            if (answer.success === true) return 'ok';
            const codes = answer['error-codes'];
            // A body is data from outside: keep only what is an array of strings.
            logRefusal(
                Array.isArray(codes) ? codes.filter((code) => typeof code === 'string') : []
            );
            return 'refused';
        });

/** Turnstile behind the port: public site key out, token verified against Cloudflare. */
export const turnstileProvider: HumanChallengeProvider = {
    name: 'turnstile',
    publicParameters: () => ({
        siteKey: antibotConfig().NODE_ANTIBOT_TURNSTILE_SITE_KEY ?? '',
        scriptUrl: 'https://challenges.cloudflare.com/turnstile/v0/api.js'
    }),
    verify: (token, remoteAddress) =>
        siteverify(token, remoteAddress).catch((error: unknown) => {
            // A timeout, a network failure or a malformed body: refused, and logged as ours to fix.
            // Stryker disable all
            logger.warn('Turnstile verification failed', { provider: 'turnstile', error });
            // Stryker restore all
            return 'refused';
        })
};
