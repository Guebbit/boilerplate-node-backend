/**
 * @module
 * Express router for the account module: auth (login, signup, refresh, logout), password reset,
 * email verification, and sessions. Another module may mount under the same `/account` prefix from
 * its own routes (`audit-logs` does). A personal token holding `read:Account` or `write:Account`
 * reaches the own-profile, own-sessions-list, export-status and email-door routes; every other
 * route here is a session's alone. Destructive and session-eviction routes
 * (`DELETE /`, `DELETE /sessions`, `DELETE /sessions/:sessionId`) and an email change
 * (`POST /email-change`) additionally require a fresh session
 * (`requireFreshAuth`/`requireFreshAuthWhen`).
 * Mount point: `./module.ts`.
 *
 * @see docs/modules/account.md#the-story
 */

import type { Request } from 'express';
import { Router } from 'express';
import { uploadLimiter } from '@infrastructure/http/middlewares/rate-limit';
import {
    credentialLimiters,
    signedInCredentialLimiters,
    signupLimiters,
    resetRequestLimiters,
    passwordCheckLimiters,
    mfaChallengeLimiter,
    mfaSendLimiter,
    accountCodeSendLimiter,
    loginChallengeGate
} from './rate-limits';
import { mailRecipientLimiter } from './mail-budget';
import { humanChallengeGate } from '@infrastructure/http/middlewares/human-challenge';
import { idempotencyKey } from '@infrastructure/http/middlewares/idempotency';
import {
    getAuth,
    isAuth,
    isAuthOrOwnerToken,
    requireFreshAuth,
    requireFreshAuthWhen,
    requirePermission
} from '@kernel/middlewares/authorizations';
import { upload } from '@infrastructure/http/middlewares/upload';
import { getAccount } from './controllers/get-account';
import { replaceAccount, updateAccount } from './controllers/update-account';
import { cancelPendingEmail } from './controllers/delete-email-change';
import { postEmailChange } from './controllers/post-email-change';
import { postPendingEmailResend } from './controllers/post-email-change-resend';
import { postLogin } from './controllers/post-login';
import { postSignup } from './controllers/post-signup';
import { postResetRequest } from './controllers/post-reset-request';
import { postResetConfirm } from './controllers/post-reset-confirm';
import { postPasswordChange } from './controllers/post-password-change';
import { postPasswordCheck } from './controllers/post-password-check';
import { postReauth } from './controllers/post-reauth';
import { getReauthMethods } from './controllers/get-reauth-methods';
import { postReauthMethodSend } from './controllers/post-reauth-method-send';
import { postLoginTwoFactor } from './controllers/post-login-2fa';
import { postLoginTwoFactorSend } from './controllers/post-login-2fa-send';
import { get2fa } from './controllers/get-2fa';
import { post2faSetup } from './controllers/post-2fa-setup';
import { post2faConfirm } from './controllers/post-2fa-confirm';
import { post2faMethodSend } from './controllers/post-2fa-method-send';
import { post2faMethodRemove } from './controllers/post-2fa-method-remove';
import { post2faDisable } from './controllers/post-2fa-disable';
import { post2faBackupCodes } from './controllers/post-2fa-backup-codes';
import { getRefreshToken } from './controllers/get-refresh-token';
import { postLogout } from './controllers/post-logout';
import { postLogoutEverywhere } from './controllers/post-logout-everywhere';
import { getSessions } from './controllers/get-sessions';
import { deleteSession } from './controllers/delete-session';
import { postVerifyRequest } from './controllers/post-verify-request';
import { postVerifyConfirm } from './controllers/post-verify-confirm';
import { postEmailChangeConfirm } from './controllers/post-email-change-confirm';
import { postEmailChangeUndo } from './controllers/post-email-change-undo';
import { postAccountExport } from './controllers/post-account-export';
import { getAccountExport, getAccountExportStatus } from './controllers/get-account-export';
import { deleteAccount } from './controllers/delete-account';
import { postAccountRestore } from './controllers/post-account-restore';
import { postLoginRestore } from './controllers/post-login-restore';
import { postSessionTouch } from './controllers/post-session-touch';
import { getSession } from './controllers/get-session';
import { getOAuthLinks } from './controllers/get-oauth-links';
import { deleteOAuthLink } from './controllers/delete-oauth-link';
import { postOAuthLinkStart } from './controllers/post-oauth-link-start';
import { getOAuthStart } from './controllers/get-oauth-start';
import { getOAuthCallback } from './controllers/get-oauth-callback';
import { noStore } from '@infrastructure/http/middlewares/cache';
import { requireAllowedOrigin } from '@infrastructure/http/middlewares/origin';

/**
 * Whether the caller's account has a second factor armed — the condition under which the identity
 * routes (email, password, delete) demand an `otp` proof as well as a fresh session.
 */
const callerHasTwoFactor = (request: Request): boolean =>
    request.authContext?.twoFactorArmed === true;

/**
 * What an armed account must have proved to pass an identity route: a second-factor code, in the
 * re-authentication that earned the fresh session. A password-only re-auth no longer carries one
 * over from login — see `amrAfterReauth`.
 */
const OTP_PROOF = { methods: ['otp'] } as const;

/** Express router for account/auth endpoints (login, signup, password reset, token refresh). */
export const router = Router();

// All routes apply getAuth so request.authContext is populated when a token is present
router.use(getAuth);

/**
 * Credentials and auth-state changes: never cacheable. Mounted here rather than per controller so
 * a route added later cannot silently omit it — see `noStore`. Covers `GET /account` too,
 * deliberately: `setCache`'s `Cache-Control` REPLACES the header this sets, so a route mounting
 * both would cache the caller's own profile for an hour. `noStore` marks the response and
 * `setCache` refuses to run on one it finds marked — see both in
 * `infrastructure/http/middlewares/cache.ts`.
 */
router.use(noStore);

// GET /account — current user profile (a session or a personal token holding `read:Account`)
router.get('/', isAuthOrOwnerToken, requirePermission('read', 'Account'), getAccount);

/**
 * PUT /account (replace) and PATCH /account (merge) — own profile, a session or a personal token
 * holding `write:Account`. The upload mirrors signup's, and runs AFTER the permission, so a token
 * that may not write stores no file. No fresh-auth gate: the fields here (username, locale, image,
 * consent) are not a sign-in or recovery channel. The email is, and has its own door below.
 */
router.put(
    '/',
    uploadLimiter,
    isAuthOrOwnerToken,
    requirePermission('write', 'Account'),
    upload.image(),
    replaceAccount
);

// PATCH /account — merge the fields sent; same guards and upload as the PUT above.
router.patch(
    '/',
    uploadLimiter,
    isAuthOrOwnerToken,
    requirePermission('write', 'Account'),
    upload.image(),
    updateAccount
);

/**
 * POST /account/email-change — start an email change (requires auth). The address is a sign-in and
 * recovery channel, so the step-up is unconditional: sensitive tier, plus an `otp` proof when a
 * second factor is armed. `signedInCredentialLimiters` after `isAuth`, as on /password: its budget
 * is per account, and bounds a signed-in caller probing which addresses are taken.
 */
router.post(
    '/email-change',
    isAuth,
    requireFreshAuthWhen(callerHasTwoFactor, 'sensitive', OTP_PROOF),
    requireFreshAuth('sensitive'),
    signedInCredentialLimiters,
    postEmailChange
);

/**
 * DELETE /account/email-change — cancel a pending email change (`write:Account`). No fresh-auth
 * gate: it only discards a change, the same trust level as reading the profile that shows it.
 */
router.delete(
    '/email-change',
    isAuthOrOwnerToken,
    requirePermission('write', 'Account'),
    cancelPendingEmail
);

/**
 * POST /account/email-change/resend — mail the pending address a fresh link (`write:Account`). No
 * fresh-auth gate: the address was already asked for under one, and nothing about the account
 * changes. Bounded by the service's cooldown and the mailbox budget, not the credential budgets:
 * it takes no secret.
 */
router.post(
    '/email-change/resend',
    isAuthOrOwnerToken,
    requirePermission('write', 'Account'),
    postPendingEmailResend
);

/**
 * DELETE /account — lock the account and schedule its erasure (requires auth). Critical:
 * destruction. An account with a second factor must also have proved a code in that fresh session.
 */
router.delete(
    '/',
    isAuth,
    requireFreshAuthWhen(callerHasTwoFactor, 'critical', OTP_PROOF),
    requireFreshAuth('critical'),
    deleteAccount
);

/**
 * POST /account/restore — cancel the scheduled deletion with the mailed token. Public, the token is
 * the credential: `credentialLimiters` bound the guesses like `/email-verification/confirm`.
 */
router.post('/restore', credentialLimiters, postAccountRestore);

/**
 * POST /account/login — authenticate and get tokens. `loginChallengeGate` (rung 3, off by
 * default) only engages once `credentialLimiters`' identity or block budget is mostly spent —
 * never on an honest first attempt, see rate-limits.ts.
 */
router.post('/login', credentialLimiters, loginChallengeGate, postLogin);

/**
 * POST /account/signup — register new user. `signupLimiters`, not `credentialLimiters`: the
 * abuse here (a Sybil account) gets a 201, which `credentialLimiters`' skipSuccessfulRequests
 * would spend nothing on — see rate-limits.ts. `humanChallengeGate` is rung 3, off by default.
 * JSON only: no upload middleware is mounted, because a stranger writes nothing to the image store
 * before registering — the avatar is a follow-up `PATCH /account` from the signed-in session.
 */
router.post(
    '/signup',
    signupLimiters,
    mailRecipientLimiter,
    humanChallengeGate,
    idempotencyKey,
    postSignup
);

/**
 * POST /account/password/reset — request password reset email. `resetRequestLimiters`, same reasoning as
 * signup: this route always answers 200, so only a budget spent by success bounds anything.
 */
router.post(
    '/password/reset',
    resetRequestLimiters,
    mailRecipientLimiter,
    humanChallengeGate,
    postResetRequest
);

// POST /account/password/reset/confirm — complete password reset with token
router.post('/password/reset/confirm', credentialLimiters, postResetConfirm);

/**
 * POST /account/password — change password by proving the current one (requires auth). An account
 * with a second factor must also have a fresh session that proved a code; one without is asked
 * nothing new.
 * `isAuth` runs BEFORE `signedInCredentialLimiters` here and on /reauth: the body names no account,
 * so the signed-in budget can only be per account if it reads the signed-in account's.
 */
router.post(
    '/password',
    isAuth,
    requireFreshAuthWhen(callerHasTwoFactor, 'sensitive', OTP_PROOF),
    signedInCredentialLimiters,
    postPasswordChange
);

/**
 * POST /account/password/check — advisory breach check, unauthenticated (signup needs it before
 * an account exists). `passwordCheckLimiters`, not `credentialLimiters`: this body carries no
 * email/username, so `credentialLimiters`' identity key would fall back to the caller's address
 * block. Address- and block-keyed directly instead.
 */
router.post('/password/check', passwordCheckLimiters, postPasswordCheck);

/**
 * GET /account/reauth — which methods this account can step up with. Plain `isAuth`: a stale
 * session has to be able to ask, or it could never learn how to get fresh.
 */
router.get('/reauth', isAuth, getReauthMethods);

/**
 * POST /account/reauth — step-up: re-prove a password or a mailed code, refresh auth_time
 * (requires auth)
 */
router.post('/reauth', isAuth, signedInCredentialLimiters, postReauth);

/**
 * POST /account/reauth/methods/:method/send — mail the step-up code to an account with no
 * password. No fresh-auth guard (it is what earns one); the delivery budget is the 2FA send's,
 * since both spend the same mailbox.
 */
router.post('/reauth/methods/:method/send', isAuth, accountCodeSendLimiter, postReauthMethodSend);

/**
 * POST /account/refresh — create a new access token from the refresh cookie. A POST, since it
 * rotates the token (a state change a GET must not make), and origin-checked: the cookie alone
 * authenticates it, so a request from someone else's page must not act.
 */
router.post('/refresh', requireAllowedOrigin, getRefreshToken);

/**
 * POST /account/logout — revoke THIS session's refresh token (cookie is the credential), behind the
 * same origin check as refresh.
 */
router.post('/logout', requireAllowedOrigin, postLogout);

/**
 * DELETE /account/sessions — revoke all refresh tokens (requires auth). Sensitive: evicting the
 * owner is an attack, not just an action, if a stolen-but-unfresh session could do it.
 */
router.delete('/sessions', isAuth, requireFreshAuth('sensitive'), postLogoutEverywhere);

// GET /account/sessions — list live refresh tokens as sessions (`read:Account`)
router.get('/sessions', isAuthOrOwnerToken, requirePermission('read', 'Account'), getSessions);

// POST /account/sessions/current/touch — counts the session as active and answers its idle clock.
router.post('/sessions/current/touch', isAuth, postSessionTouch);

// GET /account/sessions/:sessionId — one of the caller's own live sessions (`read:Account`)
router.get(
    '/sessions/:sessionId',
    isAuthOrOwnerToken,
    requirePermission('read', 'Account'),
    getSession
);

/**
 * DELETE /account/sessions/:sessionId — revoke one session (requires auth). Sensitive, same
 * reasoning as logout-all.
 */
router.delete('/sessions/:sessionId', isAuth, requireFreshAuth('sensitive'), deleteSession);

/**
 * POST /account/email-verification/resend — re-send the verification email (`write:Account`). Bounded
 * by the service's cooldown and the mailbox budget, not the credential budgets: it takes no secret.
 */
router.post(
    '/email-verification/resend',
    isAuthOrOwnerToken,
    requirePermission('write', 'Account'),
    postVerifyRequest
);

// POST /account/email-verification/confirm — spend the emailed token; public, the token is the credential
router.post('/email-verification/confirm', credentialLimiters, postVerifyConfirm);

/**
 * POST /account/email-change/confirm — spend the emailed `email-change` token; public, same
 * reasoning as verify-confirm. A DIFFERENT token type — see `services/verification.ts`.
 */
router.post('/email-change/confirm', credentialLimiters, postEmailChangeConfirm);

/**
 * POST /account/email-change/undo — spend the `email-change-undo` token mailed to the OLD address;
 * public, the token is the credential. Survives a password change on purpose: see `revocation.ts`.
 */
router.post('/email-change/undo', credentialLimiters, postEmailChangeUndo);

/**
 * POST /account/export — ask for the caller's full data export; 202, built in the background.
 * Sensitive tier: requireFreshAuth is the identity proof here, not a bespoke password check in the
 * body.
 */
router.post('/export', isAuth, requireFreshAuth('sensitive'), postAccountExport);

/**
 * GET /account/export — where the caller's export stands (`read:Account`): dates and a state, no
 * personal data, so the profile card can read it without a step-up prompt.
 */
router.get(
    '/export',
    isAuthOrOwnerToken,
    requirePermission('read', 'Account'),
    getAccountExportStatus
);

/**
 * GET /account/export/file — download the caller's finished export (one per account, so no id).
 * Same tier as the request: the mailed link only opens a page, and the data leaves only for a
 * session that is fresh.
 */
router.get('/export/file', isAuth, requireFreshAuth('sensitive'), getAccountExport);

/**
 * POST /account/login/2fa/send — mail a login code. Registered ABOVE `/login/2fa` so the more
 * specific path is matched first. Public like /login, and limited twice over: this is the only
 * 2FA route an unauthenticated caller can make this deployment send mail with.
 */
router.post('/login/2fa/send', credentialLimiters, mfaSendLimiter, postLoginTwoFactorSend);

/**
 * POST /account/login/2fa — the second step of a 2FA login. Public, like /login
 * itself: the challenge token is the credential. `mfaChallengeLimiter` bounds guesses against
 * ONE challenge; `credentialLimiters` is defense in depth on top of it.
 */
router.post('/login/2fa', credentialLimiters, mfaChallengeLimiter, postLoginTwoFactor);

/**
 * POST /account/login/restore — redeem the deletion-grace claim check: cancels the deletion and
 * starts the session. Public, the claim check is the credential: `credentialLimiters` bound the
 * guesses like the other challenge answers.
 */
router.post('/login/restore', credentialLimiters, postLoginRestore);

/**
 * GET /account/2fa — the caller's own factors. Plain `isAuth`: reading your own 2FA status
 * reveals nothing a step-up would protect, and the profile page needs it on every visit.
 */
router.get('/2fa', isAuth, get2fa);

/**
 * POST /account/2fa/disable — drop every factor. Critical fresh auth AND a valid code in the body:
 * disabling from a stolen-but-fresh session is otherwise the cheapest way around the feature.
 * The wrong-code cap lives in the service (`reserveMfaAttempt`), on the account, not in a limiter.
 */
router.post('/2fa/disable', isAuth, requireFreshAuth('critical'), post2faDisable);

/**
 * POST /account/2fa/methods/:method/setup — start (or restart) one method's enrollment. Critical
 * tier, and a code once any factor is armed. A restart of an armed authenticator app leaves it
 * armed: the new secret waits beside it until `/confirm` swaps them. An armed email answers 422.
 */
router.post('/2fa/methods/:method/setup', isAuth, requireFreshAuth('critical'), post2faSetup);

/**
 * POST /account/2fa/methods/:method/send — mail a signed-in caller a code for an ARMED delivered
 * method, so an email-only account can prove itself before changing its factors, or a fresh code
 * for a PENDING email enrolment (the resend). Critical tier,
 * like the calls it serves, and its own per-account delivery budget (mail is what it spends).
 */
router.post(
    '/2fa/methods/:method/send',
    isAuth,
    requireFreshAuth('critical'),
    accountCodeSendLimiter,
    post2faMethodSend
);

// POST /account/2fa/methods/:method/confirm — arm the pending method. Critical, same reasoning.
router.post('/2fa/methods/:method/confirm', isAuth, requireFreshAuth('critical'), post2faConfirm);

// POST /account/2fa/methods/:method/remove — drop one factor, keep the rest.
router.post(
    '/2fa/methods/:method/remove',
    isAuth,
    requireFreshAuth('critical'),
    post2faMethodRemove
);

/**
 * POST /account/2fa/backup-codes — mint a fresh set of ten, discarding the old ones. Critical
 * tier, same reasoning as disable: the old set stops being a stolen-but-fresh session's shortcut
 * around whichever factor is actually armed.
 */
router.post('/2fa/backup-codes', isAuth, requireFreshAuth('critical'), post2faBackupCodes);

/**
 * GET /account/oauth/links — the caller's connected providers. Registered ABOVE the `:provider`
 * route, so it is not swallowed by it.
 */
router.get('/oauth/links', isAuth, getOAuthLinks);

/**
 * POST /account/oauth/links/:provider — connect a provider to the SIGNED-IN account. Sensitive
 * tier like the removal: it adds a way into the account, and a sign-in never links by email match
 * (NIST SP 800-63C-4 §3.8.1), so this is the only door. Answers the consent URL as JSON.
 */
router.post('/oauth/links/:provider', isAuth, requireFreshAuth('sensitive'), postOAuthLinkStart);

/**
 * DELETE /account/oauth/links/:provider — disconnect one provider. Sensitive tier: it removes a way
 * into the account, an identity change like the email.
 */
router.delete('/oauth/links/:provider', isAuth, requireFreshAuth('sensitive'), deleteOAuthLink);

/**
 * GET /account/oauth/:provider — 302 to the provider's consent screen. Public: this is how an
 * OAuth session begins, same footing as /login and /signup.
 */
router.get('/oauth/:provider', credentialLimiters, getOAuthStart);

/**
 * GET /account/oauth/:provider/callback — 302 back to the frontend, cookies set on success.
 * Public: the provider's own code+state round trip is the credential.
 */
router.get('/oauth/:provider/callback', credentialLimiters, getOAuthCallback);
