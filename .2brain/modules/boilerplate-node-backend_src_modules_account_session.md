---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/account/session/
files: 20
updated: 2026-12-29T06:50:49.172447+00:00
---

# src/modules/account/session/

## Purpose

This module is the account module's session subsystem. It mints, validates, lists and ends login sessions. It does this behind one `SessionStrategy` port with two interchangeable modes, `jwt` (short-lived access token plus rotating refresh token) and `cookie` (one random id stored hashed). It also turns a session's proof into the `AuthContext` that guards check. It enforces staff idle and lifetime limits, and it sets the cookies that carry the credential. The mode is chosen once per process from `NODE_SESSION_MODE`.

## Key parts

- **Port and facade**
  - `strategy.ts` defines `SessionStrategy` and `activeStrategy()`.
  - `session.ts` is the thin facade controllers call to mint or re-mint a session (login, signup, 2FA, OAuth callback, reauth, password or factor change).
  - `mint-guard.ts` enforces preconditions at mint time. A re-mint runs only the epoch check.
- **Mode adapters**
  - `jwt-strategy.ts` implements the `jwt` mode: a 10-minute access JWT plus a rotating refresh token, with one `sessions` row per refresh token.
  - `jwt.ts` handles signing, verification, rotation and reuse detection on top of `jose`.
  - `key-ring.ts` holds the pure `kid` and key-ring logic.
  - `cookie-strategy.ts` implements the `cookie` mode. One `sessions` row is keyed by the sha256 of the session id, and logout is a row delete.
  - `session-id.ts` generates and recognises the `ses_…` ids.
- **Policy and cookies**
  - `config.ts` declares the `account-sessions` config schema and typed getters: the mode, tier lifetimes, secrets and key rings, and refresh-rotation windows.
  - `cookies.ts` creates and destroys `__Host-session` (the credential) and `__Host-isAuth` (a non-secret UI hint).
- **Request resolution**
  - `resolver.ts` provides `accountAuthResolver`, the account module's implementation of the kernel's `AuthResolver`. It delegates to the active strategy.
  - `auth-context.ts` is the half of resolution shared by both modes. It checks that the account may still authenticate, that the epoch is current, and which roles it holds now.
- **Liveness and activity**
  - `idle.ts` enforces the staff idle timeout and lifetime cap. Customer sessions are never idled out or capped.
  - `family-liveness.ts` decides whether a session family is still valid. It is used by the `jwt` bearer path and by SSE rechecks.
  - `activity.ts` stamps `lastActiveAt`, the clock the inactivity reaper measures.
- **Session answers and listing**
  - `account-view.ts` builds what a session answer carries beyond its credential: packed CASL abilities, the idle clock, and on sign-in the full account view.
  - `listing.ts` builds the live-session list for both modes.
  - `device-label.ts` produces a coarse label such as "Firefox on Linux" from the User-Agent at login.
- **Login support**
  - `device-cookie.ts` implements the OWASP-style familiar-device cookie. It holds up to five per-account HMAC tokens and only skips the per-account failure budget.
  - `login-observability.ts` is the shared metrics, audit and analytics tail for a completed login, reused by the 2FA second step.

## How it connects

- **`src/kernel/`**: `resolver.ts` implements the kernel's `AuthResolver` port. `session-id.ts` uses the kernel's `ses_` prefix.
- **`src/infrastructure/`**: `config.ts` uses `defineConfig`. Session ids are hashed via `@infrastructure/security/hash-token`. Rows are reached through the session repository, which `jwt.ts` uses. The observability tail in `login-observability.ts` emits metrics, audit and analytics.
- **`src/modules/account/controllers/`**: login, 2FA, OAuth and reauth controllers call the `session.ts` facade. `login-observability.ts` sits at this layer on purpose, because the success emit must fire only once a session exists.
- **`src/modules/account/services/`**: the credential and code checks live there and know nothing about sessions.
- **Roles and abilities**: `auth-context.ts` resolves current roles and `account-view.ts` packs CASL abilities. The module's docs don't say which sibling modules (such as `access` or `users`) supply these.

## Where to start

- `strategy.ts`: the `SessionStrategy` port and `activeStrategy()` show the whole design and how the two modes relate.
- `auth-context.ts`: shows what a session proof means on each request. Then read `jwt-strategy.ts` or `cookie-strategy.ts` for how a mode produces that proof.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_account_session["src/modules/account/session/"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_access["src/modules/access/<br/>18 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_account_controllers["src/modules/account/controllers/<br/>44 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>38 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>24 files"]
    m_src_modules_personal_tokens["src/modules/personal-tokens/<br/>24 files"]
    m_src_modules_users["src/modules/users/<br/>38 files"]
    m_src_modules_account_session --- m_src_infrastructure
    m_src_modules_account_session --- m_src_infrastructure_adapters
    m_src_modules_account_session --- m_src_infrastructure_config
    m_src_modules_account_session --- m_src_infrastructure_http
    m_src_modules_account_session --- m_src_infrastructure_observability
    m_src_modules_account_session --- m_src_infrastructure_persistence
    m_src_modules_account_session --- m_src_kernel
    m_src_modules_account_session --- m_src_modules_access
    m_src_modules_account_session --- m_src_modules_account
    m_src_modules_account_session --- m_src_modules_account_controllers
    m_src_modules_account_session --- m_src_modules_account_services
    m_src_modules_account_session --- m_src_modules_api_keys
    m_src_modules_account_session --- m_src_modules_personal_tokens
    m_src_modules_account_session --- m_src_modules_users
    style m_src_modules_account_session stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_access|src/modules/access/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_account_controllers|src/modules/account/controllers/]] · [[boilerplate-node-backend_src_modules_account_services|src/modules/account/services/]] · [[boilerplate-node-backend_src_modules_api-keys|src/modules/api-keys/]] · [[boilerplate-node-backend_src_modules_personal-tokens|src/modules/personal-tokens/]] · [[boilerplate-node-backend_src_modules_users|src/modules/users/]]

## Files
- `src/modules/account/session/account-view.ts` — Builds what a session answer carries beyond its credential: the caller's CASL abilities (packed for the wire), the idle clock, and, on sign-in, the full account view, so the client needs no follow-up read. It serves `GET /account`, the sign-in answers (login, its second step, restore) and refresh. The client's copy of the abilities only decides what to render. The server re-evaluates every request.
- `src/modules/account/session/activity.ts` — Records the account's `lastActiveAt` stamp whenever a session is minted or kept alive. This is the clock the inactivity reaper measures, and it is shared by both session modes.
- `src/modules/account/session/auth-context.ts` — Turns a session's proof ("proved itself at `authTime` as `amr`, under session epoch `epoch`") into the `AuthContext` that guards read. It holds the half of request resolution shared by both session modes (cookie and JWT). The mode only decides how a credential becomes a proof. This file decides what the proof means: whether the account may still authenticate, whether the epoch is still current, and which roles it holds now.
- `src/modules/account/session/config.ts` — Central session policy for the account module. It declares the `account-sessions` config schema (via `defineConfig`) and exposes small typed getters over it. The file holds no tokens and issues none. It only reads policy: which session mode runs (`jwt` or `cookie`), how long each session tier lives, which secrets and key rings are used, and the windows around refresh-token rotation. The JWT signer, cookie strategy and cookie setter all read their values from here.
- `src/modules/account/session/cookie-strategy.ts` — Implements the `cookie` session mode. Each sign-in creates one `sessions` row keyed by the sha256 of a random session id. Browsers carry the id in an HttpOnly `__Host-session` cookie. Other clients receive it as a `ses_…` token and send it as `Authorization: Bearer`. There is no signing key, refresh or rotation race, and logout is a row delete.
- `src/modules/account/session/cookies.ts` — Cookie service for the account module. It creates and destroys the HTTP cookies that carry a session, independent of how the session is stored. Two cookies do the work. `__Host-session` holds the credential: the refresh token in `jwt` mode, or the `ses_…` session id in `cookie` mode. `__Host-isAuth` is a non-secret hint that lets the client shell render the right UI before its first request returns. The flag-by-flag rationale is in `docs/modules/account-sessions.md#the-cookie-flag-by-flag`.
- `src/modules/account/session/device-cookie.ts` — Implements the OWASP-style "familiar device" cookie. After a fully successful login, the browser is given a cookie so it can keep signing in even if an attacker's guesses have exhausted the account's failure budget. This stops anyone who can spend an account's budget from also locking out its owner. The cookie holds up to five HMAC tokens, one per account. Each token is an HMAC of the normalised email under `NODE_DEVICE_COOKIE_SECRET`. A token proves nothing about a password and names no one. It only skips the per-account failure budget, never the per-address or per-block budgets.
- `src/modules/account/session/device-label.ts` — Produces a coarse, human-readable label for where a sign-in came from (e.g. "Firefox on Linux"). It is parsed once at login from the User-Agent and stored on the session, so the account owner can tell their own devices apart in the session list. It deliberately names only browser and system, with no version, model, or IP.
- `src/modules/account/session/family-liveness.ts` — Decides whether a session *family* is still a valid session: it must have a live row, and (for staff) must not have idled out or outlived the lifetime cap. It is shared by the `jwt` bearer path (an access token names its family in `sid`) and by an open SSE stream's recheck, which follows the family because the credential rotates underneath it. It also records activity and exposes the session clock to the caller.
- `src/modules/account/session/idle.ts` — Backend enforcement of the staff idle timeout and staff lifetime cap for sessions. A staff or admin session ends if its holder makes no real request for too long, or if the session family outlives a maximum lifetime. Customer sessions are never idled out or capped. This is enforced server-side because a client timer is only a courtesy. See `docs/understand/sessions.md#the-staff-idle-timeout`.
- `src/modules/account/session/jwt-strategy.ts` — Adapter for the `jwt` session mode. It implements the {@link SessionStrategy} port using a short-lived (10-minute) access JWT held in client memory and a rotating refresh token in an HttpOnly cookie, with one `sessions` row per refresh token. Signing, rotation and reuse detection live in `./jwt.ts`. This file puts them behind the strategy interface so code above it doesn't know tokens are involved.
- `src/modules/account/session/jwt.ts` — Creates and verifies the application's JWTs (access and refresh tokens) on top of `jose`. Secrets, key rings, TTLs, issuer and audiences come from `./config`, which owns the policy. This file defines the token claim shape and the verification pipeline. It also touches stored refresh-token rows through the session repository.
- `src/modules/account/session/key-ring.ts` — Defines how a signing secret gets a stable identifier (`kid`) and how a token's `kid` is resolved back to a ring member. It is pure (no signing calls), so the ring math can be tested without signing anything. The module doc points to a further write-up under the heading "the signing key is a ring, not a single secret".
- `src/modules/account/session/listing.ts` — Builds the account's live sessions as the wire's `Session` list. It's shared by both session modes (`cookie` and `jwt`). The modes differ only in which rows belong to them and how a request identifies its own session. Each mode's strategy supplies those differences.
- `src/modules/account/session/login-observability.ts` — Shared "a login completed" observability tail: metrics, audit and (on success) analytics. It was extracted from `post-login.ts` so the second step of a 2FA login (`post-login-2fa.ts`) reuses the same logic. It lives at the controller/session layer rather than in the login service because the success emit must fire only after a session actually exists (cookies, access token). The credential and code checks in the service layer know nothing about that.
- `src/modules/account/session/mint-guard.ts` — Enforces session preconditions at the point a session is minted, not only where a login flow branches. Both session modes call these guards from `issue`; a re-mint runs only the epoch check (`assertProofCurrent`). The file defines two guard functions and the error each throws.
- `src/modules/account/session/resolver.ts` — Defines `accountAuthResolver`, the account module's implementation of the kernel's `AuthResolver` port. It turns a presented credential (bearer token or cookie) into the `AuthContext` a guard checks. It does this by delegating to whichever session strategy the deployment runs.
- `src/modules/account/session/session-id.ts` — Generates and recognizes the opaque session id used by `cookie` authentication mode. An id is 32 random bytes, base64url-encoded, behind the kernel's `ses_` prefix (same shape as an `sk_…` key). Only its sha256 is meant to be stored (via `@infrastructure/security/hash-token`), so a database read yields nothing a request could present. With 256 bits of entropy, a fast hash suffices and no signing secret is needed.
- `src/modules/account/session/session.ts` — A thin facade over the session subsystem. Controllers call these functions whenever a flow mints or re-mints a live session (login, signup, 2FA, OAuth callback, reauth, password change, factor change). Each function delegates to `activeStrategy()`, so controllers never need to know which session mode is active.
- `src/modules/account/session/strategy.ts` — Defines the session "port": a single `SessionStrategy` interface with two adapters, `jwt` (short access token plus rotating refresh token) and `cookie` (one random id, stored hashed, in an HttpOnly cookie or a `ses_…` bearer). Callers such as login, 2FA, OAuth callback and reauth call `activeStrategy()` and never check which mode is on. The mode is chosen once per process from `NODE_SESSION_MODE`. Switching it signs everyone out, because a session row belongs only to the mode that issued it.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
