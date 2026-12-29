---
source: src/modules/account/cookies.yaml
source_sha256: 0e1e41889fa4dc00c00221e4415824b1e707ecb9a2a7059e209922a4f334d44a
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T06:17:28.789823+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/cookies.yaml

## Purpose
Declarative registry of the cookies the account module's backend sets: one device cookie for persistent sign-in and a set of short-lived cookies that carry state through a sign-in-with-a-provider (OAuth) flow. Each entry records the cookie's name, who sets it, why it exists, whether it is necessary, whether it is secret, and how long it lives.

## Key elements
All entries live under the top-level `cookies:` key. Every entry has `setter: backend`, `kind: cookie`, `necessity: necessary`, and a `__Host-` prefixed name.

- `device` (`__Host-device`): up to five HMAC tokens, one per account, each tied to that account's email under a server secret. It is httpOnly and host-bound. It lets the owner's browser keep signing in even after a guesser has used up the failure budget. Secret. `maxAgeMs: 15552000000` (180 days), renewed by every successful login.
- `oauthState` (`__Host-oauth_state`): CSRF state of a provider sign-in in flight. Secret.
- `oauthVerifier` (`__Host-oauth_verifier`): PKCE verifier for the same attempt. Secret.
- `oauthContinue` (`__Host-oauth_continue`): the page to return to after the provider redirects back. Not secret.
- `oauthLocale` (`__Host-oauth_locale`): the visitor's language when the attempt began. Not secret.
- `oauthLink` (`__Host-oauth_link`): the link attempt, set only when a signed-in account connects a provider. Secret.
- `oauthMfaChallenge` (`__Host-oauth_mfa_challenge`): the second-factor login challenge, carried across the redirect instead of in the URL. Secret.
- `oauthDeletionChallenge` (`__Host-oauth_deletion_challenge`): the restore-a-pending-deletion claim check, carried across the redirect instead of in the URL. Secret.

## Relationships
No graph neighbors. Nothing in the provided content references other files, and no consumers are visible from here.

## Notes
- The first five `oauth*` cookies (`oauthState`, `oauthVerifier`, `oauthContinue`, `oauthLocale`, `oauthLink`) share `maxAgeMs: 300000` (5 minutes). The comment says this is long enough to pick an account at the provider and short enough to bound reuse, and that the callback clears them.
- `oauthMfaChallenge` and `oauthDeletionChallenge` have `lifetime: challenge` instead of `maxAgeMs`. Their lifetime is read off the challenge, not from this file.
- `secret: false` on `oauthContinue` and `oauthLocale` is deliberate. They hold only a path and a language code, and are kept readable in logs on purpose.
- The `__Host-` prefix on every name implies Secure, Path=/, and no Domain attribute. That is standard browser behavior, not something this file states.
