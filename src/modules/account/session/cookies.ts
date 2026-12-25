/**
 * @module
 * Cookie service — HTTP cookie creation and destruction, decoupled from how a session is kept. Two
 * cookies, two jobs: `__Host-session` carries the credential (the refresh token in `jwt` mode, the
 * session id in `cookie` mode), `__Host-isAuth` is a non-secret UI hint so the client shell can render
 * the right chrome before its first request answers. The flag-by-flag rationale is on the linked
 * page.
 *
 * @see docs/modules/account-sessions.md#the-cookie-flag-by-flag
 */

import type { Response } from 'express';
import { SESSION_COOKIE } from '@kernel/cookies';
import { cookieData } from '@infrastructure/http/cookies.generated';
import { isRelaxedEnvironment } from '@infrastructure/runtime/config';

/**
 * Flags shared by every cookie this module treats as a credential — `createSessionCookie`,
 * `destroySessionCookie`: unreadable from script (`httpOnly`), HTTPS-only
 * outside development and test (`secure`), confined to same-site navigation (`sameSite: 'lax'`), and sent
 * on every path this app serves (`path: '/'`) since the endpoint that sets one is rarely the
 * endpoint that reads or clears it. A function, not a constant, so each call reads `NODE_ENV`
 * fresh rather than freezing it at import time.
 */
const secureCookieOptions = () => ({
    httpOnly: true,
    secure: !isRelaxedEnvironment(),
    sameSite: 'lax' as const,
    path: '/'
});

/**
 * The session cookie's flags: {@link secureCookieOptions} with `Secure` forced on in every
 * environment, which the `__Host-` prefix requires. Browsers accept `Secure` cookies from
 * `http://localhost`, so a developer machine is unaffected; a LAN-IP dev over plain HTTP is not,
 * and would need HTTPS or a hostname that is not an address. Every browser-held cookie of this
 * module that is host-bound uses it: the session, the device cookie and the OAuth ones.
 */
export const hostCookieOptions = () => ({ ...secureCookieOptions(), secure: true });

/**
 * Set the secure httpOnly session cookie.
 *
 * @param credential - the refresh token (`jwt` mode) or the `ses_…` id (`cookie` mode)
 * @param maxAgeMs - how long the cookie persists, in milliseconds. `undefined` sets a
 *   browser-session cookie (no `Max-Age`/`Expires`): the browser drops it on close, while the
 *   session's own server-side TTL stays the real limit. A rotated token passes its OWN remaining
 *   lifetime, copied forward from the token it replaced rather than any configured tier.
 */
export const createSessionCookie = (response: Response, credential: string, maxAgeMs?: number) => {
    response.cookie(SESSION_COOKIE, credential, {
        ...hostCookieOptions(),
        /**
         * Express: `maxAge` undefined emits no `Max-Age`/`Expires`, i.e. a session cookie.
         * https://expressjs.com/en/api.html#res.cookie
         */
        maxAge: maxAgeMs
    });
    /**
     * Set beside the credential, with the same lifetime, so a client can tell whether to try
     * restoring a session. A dead credential is cleared alone (`destroyCredentialCookie`): the hint
     * stays until the frontend's restore fails and removes it, with the 'session expired' notice.
     */
    createLoggedCookie(response, maxAgeMs);
};

/** Destroy the credential cookie alone, with the flags it was set with; the `__Host-isAuth` hint stays. */
export const destroyCredentialCookie = (response: Response) => {
    response.clearCookie(SESSION_COOKIE, hostCookieOptions());
};

/**
 * Destroy the session cookie and its hint. Must match the flags `createSessionCookie` set — a browser matches a
 * clear by path/domain/attributes, not by name alone.
 */
export const destroySessionCookie = (response: Response) => {
    destroyCredentialCookie(response);
    destroyLoggedCookie(response);
};

/**
 * Script-readable UI-hint cookie indicating logged-in state.
 *
 * @param maxAgeMs - milliseconds, or `undefined` for a browser-session cookie — see
 *   `createSessionCookie`, which this is always set alongside with the same value.
 */
const createLoggedCookie = (response: Response, maxAgeMs?: number) => {
    response.cookie(cookieData.isAuth.name, 'true', {
        // No `httpOnly`: the client reads it. `Secure`, because the `__Host-` prefix requires it.
        secure: true,
        maxAge: maxAgeMs,
        sameSite: 'lax',
        path: '/'
    });
};

/**
 * Destroy the logged-in indicator cookie.
 */
const destroyLoggedCookie = (response: Response) => {
    response.clearCookie(cookieData.isAuth.name, {
        secure: true,
        path: '/'
    });
};
