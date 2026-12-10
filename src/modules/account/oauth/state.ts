/**
 * @module
 * The per-attempt cookies an OAuth login needs before it ever leaves for the provider:
 * `state`, the CSRF handshake — a double-submit cookie, not a server-side session: the value is
 * minted and handed to the provider in the SAME response that sets it as a cookie, and the
 * callback trusts a request only when the two agree; the PKCE `verifier`, which defeats a
 * stolen authorization CODE the way `state` defeats a forged CALLBACK (why both ship is the linked
 * page's); and `continue`, the
 * frontend path to send the browser back to once the round trip is done, and `locale`, the
 * language the visitor was reading — the two pieces of this handshake that are untrusted input and
 * so the cookies read back out validated, never trusted blind. Neither `state` nor `verifier` needs a new server secret, unlike a signed token would.
 *
 * @see docs/understand/defences/authentication.md#federated-login
 */

import { randomBytes, createHash } from 'node:crypto';
import type { Response } from 'express';
import { cookieData } from '@infrastructure/http/cookies.generated';
import { hostCookieOptions } from '../session/cookies';

/** The CSRF cookie — cleared by both a successful and a failed callback. */
export const OAUTH_STATE_COOKIE = cookieData.oauthState.name;

/** The PKCE verifier cookie — same lifetime and clearing points as {@link OAUTH_STATE_COOKIE}. */
export const OAUTH_VERIFIER_COOKIE = cookieData.oauthVerifier.name;

/** The saved `?continue=` cookie — same lifetime and clearing points as {@link OAUTH_STATE_COOKIE}. */
export const OAUTH_CONTINUE_COOKIE = cookieData.oauthContinue.name;

/** The saved `?locale=` cookie — same lifetime and clearing points as {@link OAUTH_STATE_COOKIE}. */
export const OAUTH_LOCALE_COOKIE = cookieData.oauthLocale.name;

/** The connect-attempt cookie: present only when a SIGNED-IN account is linking a provider. */
export const OAUTH_LINK_COOKIE = cookieData.oauthLink.name;

/** Minutes-scale on purpose: long enough to pick a Google account, short enough to bound reuse. */
const OAUTH_COOKIE_TTL_MS = cookieData.oauthState.maxAgeMs;

/** A fresh CSRF token for one login attempt — 128 bits, same entropy `hashToken`'s callers rely on. */
export const generateOAuthState = (): string => randomBytes(16).toString('hex');

/**
 * A fresh PKCE verifier for one login attempt — RFC 7636 §4.1 asks for 43-128 characters from an
 * unreserved-character alphabet; 32 random bytes base64url-encoded gives 43 with no padding.
 * https://www.rfc-editor.org/rfc/rfc7636#section-4.1
 */
export const generateCodeVerifier = (): string => randomBytes(32).toString('base64url');

/**
 * RFC 7636 §4.2's S256 transform — what this app sends the provider as `code_challenge`, and what
 * the provider re-derives from the `code_verifier` it is handed back at redemption.
 * https://www.rfc-editor.org/rfc/rfc7636#section-4.2
 */
export const codeChallengeOf = (verifier: string): string =>
    createHash('sha256').update(verifier).digest('base64url');

/**
 * Flags shared by the OAuth cookies — `hostCookieOptions()` plus this attempt's own TTL.
 *
 * The `__Host-` prefix is what keeps a sibling subdomain from planting them: a browser refuses to
 * let a script or a response from another host overwrite a `__Host-` cookie, so the double-submit
 * `state` check cannot be won by injecting both halves.
 * https://developer.mozilla.org/en-US/docs/Web/HTTP/Cookies#cookie_prefixes
 */
const oauthCookieOptions = () => ({
    ...hostCookieOptions(),
    maxAge: OAUTH_COOKIE_TTL_MS
});

/** Set the state cookie for one login attempt. */
export const createStateCookie = (response: Response, state: string): void => {
    response.cookie(OAUTH_STATE_COOKIE, state, oauthCookieOptions());
};

/** Clear the state cookie — called once a callback has used it, success or failure. */
export const destroyStateCookie = (response: Response): void => {
    response.clearCookie(OAUTH_STATE_COOKIE, oauthCookieOptions());
};

/** Set the PKCE verifier cookie for one login attempt. */
export const createVerifierCookie = (response: Response, verifier: string): void => {
    response.cookie(OAUTH_VERIFIER_COOKIE, verifier, oauthCookieOptions());
};

/** Clear the verifier cookie — called at every point {@link destroyStateCookie} is. */
export const destroyVerifierCookie = (response: Response): void => {
    response.clearCookie(OAUTH_VERIFIER_COOKIE, oauthCookieOptions());
};

/** Set the connect-attempt cookie: the `oauth-link` token that names the account connecting. */
export const createLinkCookie = (response: Response, token: string): void => {
    response.cookie(OAUTH_LINK_COOKIE, token, oauthCookieOptions());
};

/** Clear the connect-attempt cookie — called at every point {@link destroyStateCookie} is. */
export const destroyLinkCookie = (response: Response): void => {
    response.clearCookie(OAUTH_LINK_COOKIE, oauthCookieOptions());
};

/** Set the `continue` cookie for one login attempt — only ever called with an already-validated path. */
export const createContinueCookie = (response: Response, continueTo: string): void => {
    response.cookie(OAUTH_CONTINUE_COOKIE, continueTo, oauthCookieOptions());
};

/** Clear the `continue` cookie — called at every point {@link destroyStateCookie} is. */
export const destroyContinueCookie = (response: Response): void => {
    response.clearCookie(OAUTH_CONTINUE_COOKIE, oauthCookieOptions());
};

/** Set the `locale` cookie for one login attempt — only ever called with an already-validated tag. */
export const createLocaleCookie = (response: Response, locale: string): void => {
    response.cookie(OAUTH_LOCALE_COOKIE, locale, oauthCookieOptions());
};

/** Clear the `locale` cookie — called at every point {@link destroyStateCookie} is. */
export const destroyLocaleCookie = (response: Response): void => {
    response.clearCookie(OAUTH_LOCALE_COOKIE, oauthCookieOptions());
};

/**
 * Whether the callback's `state` query param matches the cookie set at the start of this attempt.
 * Neither side is secret — this defeats a forged callback, not a guessed one — so a plain
 * comparison is enough; nothing here compares a token against a stored secret the way a password
 * check does.
 */
export const stateMatches = (cookieValue: unknown, queryValue: unknown): boolean =>
    typeof cookieValue === 'string' &&
    typeof queryValue === 'string' &&
    cookieValue.length > 0 &&
    cookieValue === queryValue;

/**
 * A stand-in origin to resolve a relative value against; any path that resolves elsewhere left it.
 */
const PLACEHOLDER_ORIGIN = 'http://same-origin.invalid';

/**
 * Whether `value` is a same-origin, relative path — the one shape a `continue` target is ever
 * allowed to take, the same rule as the frontend's own `isSameOriginPath`
 * check rather than a second one.
 *
 * Two checks, both on the WHATWG-resolved URL:
 *   - the origin is ours: rules out an absolute URL, `//evil.example` and `/\evil.example`;
 *   - the pathname equals the path as written: rules out dot segments, tabs and newlines that
 *     resolve to a different path (`/..//evil.example`). The query and hash are kept as given.
 *
 * Applied twice — once at the start controller, against the query param, and again at the
 * callback, against the cookie it was saved into, since a cookie is client-writable and never
 * trusted on its value alone.
 */
export const isSameOriginPath = (value: unknown): value is string => {
    if (typeof value !== 'string' || !value.startsWith('/')) return false;
    if (!URL.canParse(value, PLACEHOLDER_ORIGIN)) return false;
    /**
     * WHATWG URL parsing is what a browser does: it reads `/\evil.example` (backslash as slash),
     * strips tabs and newlines and removes dot segments, so the resolved origin and pathname are
     * the truth a prefix check cannot see.
     * https://url.spec.whatwg.org/#concept-basic-url-parser
     */
    const resolved = new URL(value, PLACEHOLDER_ORIGIN);
    // Everything before the first `?` or `#`: the part of the input that is the path.
    const [inputPath] = value.split(/[?#]/, 1);
    return resolved.origin === PLACEHOLDER_ORIGIN && resolved.pathname === inputPath;
};

/**
 * Language subtags of a BCP 47 tag, `it`, `pt-BR`, `zh-Hant-TW`: 2-3 letters, then up to three
 * 2-8 character alphanumeric subtags. Deliberately looser than the set of locales the deployment
 * serves — the frontend decides what it speaks; this only keeps a value that will be echoed into
 * a redirect URL from being anything but a tag.
 */
const LOCALE_TAG = /^[A-Z]{2,3}(?:-[\dA-Z]{2,8}){0,3}$/i;

/**
 * Whether `value` is shaped like a locale tag — the one form a saved `locale` is ever allowed to
 * take. Applied at the start controller and again at the callback, for the same reason
 * {@link isSameOriginPath} is: a cookie is client-writable.
 */
export const isLocaleTag = (value: unknown): value is string =>
    typeof value === 'string' && LOCALE_TAG.test(value);
