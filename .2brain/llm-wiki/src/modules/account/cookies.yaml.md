---
source: src/modules/account/cookies.yaml
source_sha256: 0e1e41889fa4dc00c00221e4415824b1e707ecb9a2a7059e209922a4f334d44a
context_sha256: 9ad3624cc2e481d42d79c06b663e99228b7e57251130641f78d49b5797414b06
generated_at: 2026-12-14T11:13:04.513370+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/cookies.yaml

## Purpose
Declarative registry of the cookies set by the account module. Each entry records the cookie's name, who sets it, what it is for, whether it is necessary, whether its value is secret, and its lifetime. It covers the persistent device-login cookie and the short-lived cookies that carry a sign-in-with-a-provider (OAuth) attempt across the provider redirect.

## Key elements
All entries sit under the top-level `cookies:` key. Every one uses the `__Host-` prefix, `setter: backend`, `kind: cookie` and `necessity: necessary`.

- `device` (`__Host-device`): up to five HMAC tokens, one per account, tied to the account's email under a server secret. It is httpOnly, host-bound and secret. It lasts 180 days (`maxAgeMs: 15552000000`) and every successful login renews it. It lets the owner's browser keep signing in after a guesser has used up the failure budget.
- `oauthState` (`__Host-oauth_state`): the CSRF state of a provider sign-in in flight. Secret, 5 minutes.
- `oauthVerifier` (`__Host-oauth_verifier`): the PKCE verifier for the same attempt. Secret, 5 minutes.
- `oauthContinue` (`__Host-oauth_continue`): the page to return to after the provider redirects back. Not secret, 5 minutes.
- `oauthLocale` (`__Host-oauth_locale`): the visitor's language when the attempt began. Not secret, 5 minutes.
- `oauthLink` (`__Host-oauth_link`): the link attempt, set only when a signed-in account connects a provider. Secret, 5 minutes.
- `oauthMfaChallenge` (`__Host-oauth_mfa_challenge`): the second-factor login challenge, carried across the redirect instead of in the URL. Secret, `lifetime: challenge`.
- `oauthDeletionChallenge` (`__Host-oauth_deletion_challenge`): the restore-a-pending-deletion claim check, carried across the redirect instead of in the URL. Secret, `lifetime: challenge`.

## Relationships
`shared/rules/cookies.generated.yaml` and `shared/rules/cookies.root.yaml` are graph neighbors in the shared cookie rules. This file's content does not show how they are linked, whether by import, merge or generation.

## Notes
- The five provider cookies (state, verifier, continue, locale, link) share the 300000 ms lifetime. Per the comments, it is long enough to pick an account at the provider and short enough to bound reuse. The callback clears them.
- The two challenge cookies use `lifetime: challenge` and have no `maxAgeMs`. Their lifetime is read off the challenge itself, not from this file.
- `secret: false` on `oauthContinue` and `oauthLocale` is deliberate. They hold only a path and a language code, and are kept readable in logs.
