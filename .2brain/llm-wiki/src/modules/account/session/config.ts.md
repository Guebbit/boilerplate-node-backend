---
source: src/modules/account/session/config.ts
source_sha256: 98e66c5db3b119bf4cfd68b64e84eaa9ce560e05ebaa0fb358f5fa7206cd854c
context_sha256: f76520ab1e4d4166097ae35c010b2714e7c47ca29473b4c8f38d81bca4dc737e
generated_at: 2026-12-29T06:25:04.431625+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/config.ts

## Purpose
Central session policy for the account module. It declares the `account-sessions` config schema (via `defineConfig`) and exposes small typed getters over it. The file holds no tokens and issues none. It only reads policy: which session mode runs (`jwt` or `cookie`), how long each session tier lives, which secrets and key rings are used, and the windows around refresh-token rotation. The JWT signer, cookie strategy and cookie setter all read their values from here.

## Key elements
- **`sessionConfig`**: the `defineConfig` schema, named `account-sessions`. Its fields:
  - Mode and lifetimes: `NODE_SESSION_MODE` (default `jwt`), the `NODE_SESSION_TIME_SHORT/MEDIUM/LONG` tiers (defaults 1 / 7 / 30 days, in seconds), and the staff-only `NODE_SESSION_IDLE_TIME_STAFF` (default 1800) and `NODE_SESSION_LIFETIME_STAFF` (default 86400). For the two staff fields, 0 turns the limit off.
  - Token settings: `NODE_TOKEN_ACCESS_TIME` (default 600), the key rings `NODE_TOKEN_ACCESS` and `NODE_TOKEN_REFRESH`, and the optional `NODE_TOKEN_ISSUER` and audience overrides.
  - Other secrets: `NODE_TOTP_ENCRYPTION_KEY` (a versioned key ring) and `NODE_DEVICE_COOKIE_SECRET` (a secret that is only enforced in production).
  - Rotation windows: `NODE_TOKEN_ROTATION_GRACE_MS` (default 10 s) and `NODE_TOKEN_REUSE_WINDOW_MS` (default one day).
  - A boot-time `check` that fails unless the reuse window exceeds the grace window. It is skipped in `cookie` mode.
- **`getSessionMode()`**: returns the configured mode, read on every call.
- **`getExpiryTime(remember?)`** and **`getExpiryTimeMilliseconds`**: server-side session lifetime for a `RememberTier`. With no tier it falls back to `short`.
- **`getStaffIdleTimeSeconds()`** and **`getStaffLifetimeSeconds()`**: the staff idle timeout and absolute lifetime cap.
- **`getAccessExpiryTime()`**: access-token lifetime. It is deliberately independent of the session tiers.
- **`getCookieMaxAgeMilliseconds(remember?)`**: the cookie `maxAge`, or `undefined` for a browser-session cookie when no tier is ticked.
- **`getAccessTokenRing()`** and **`getRefreshTokenRing()`**: signing key rings, newest first.
- **`getTokenIssuer()`**, **`getAccessTokenAudience()`** and **`getRefreshTokenAudience()`**: the `iss` and `aud` values. Each falls back to `NODE_URL` with trailing slashes stripped. The refresh audience falls back to `<NODE_URL>/account/refresh`.
- **`getTotpEncryptionKeyRing()`**: the versioned key ring that protects second-factor material.
- **`getRotationGraceMilliseconds()`**: how long a just-rotated refresh token is still honoured.
- The file continues past this point. It also has at least a getter for the reuse window.

## Relationships
- Builds its schema from `infrastructure/config/define.ts` (`defineConfig`) and `infrastructure/config/fields.ts` (`choice`, `int`, `keyRing`, `secret`, `text`, `versionedKeyRing`). It uses the `Environment` type from `infrastructure/config/store.ts` in the `selectsCookieMode` presence rule.
- Reads `NODE_URL` through `siteConfig` in `infrastructure/http/config.ts` to derive the default issuer and audiences.
- Uses `DAY_MS` from `domain-primitives/time.ts` for the reuse-window default.
- Uses the `VersionedKey` type from `infrastructure/security/versioned-secret.ts` for the TOTP ring.
- Takes `SESSION_MODES` and `SessionMode` from `../session-mode`.
- The header comment names `./jwt`, `./cookie-strategy` and `./cookies` as consumers. The neighbor list includes `cookie-strategy.ts`, `jwt-strategy.ts`, `device-cookie.ts` and `idle.ts` in the same folder. It also lists `module.ts`, `controllers/get-refresh-token.ts`, `services/public-config.ts` and `services/reencrypt.ts`. This file's code does not show how each of them uses these getters.

## Notes
- The `NODE_TOKEN_ACCESS` and `NODE_TOKEN_REFRESH` rings are skipped via `skipWhen: selectsCookieMode` in `cookie` mode, since nothing is signed. `selectsCookieMode` reads the raw `NODE_SESSION_MODE` value, trimmed and lower-cased.
- Ring secrets must be at least 16 characters and 32 bytes, and must not equal the shipped placeholder. The rule applies to every comma-separated entry, so a placeholder left in a rotated-in second entry still blocks boot.
- `NODE_DEVICE_COOKIE_SECRET` is `productionOnly`. When unset on a developer machine, the device cookie is never set or honoured. In production, an unset value or the placeholder stops boot.
- The TTL defaults have a minimum of 1, so an unset value cannot give a zero TTL that would expire tokens as they are signed.
- The access-token lifetime must never inherit the refresh-token fallback, so it has its own getter.
- Getters call `sessionConfig()` on every call rather than caching, so tests and restarts that change the environment are honoured.
