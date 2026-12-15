---
source: src/modules/account/session/config.ts
source_sha256: 31afa15919782d5849051f613d0c2efe2aa01f78f6ff23d0b38251e2afe56650
context_sha256: f76520ab1e4d4166097ae35c010b2714e7c47ca29473b4c8f38d81bca4dc737e
generated_at: 2026-12-14T11:26:14.092078+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/config.ts

## Purpose
Declares the account-session configuration (the `account-sessions` config) and the typed getters over it. It covers which session mode is used (`jwt` or `cookie`), how long each session tier lives, the signing and encryption key rings, token issuer and audiences, and the refresh-token rotation windows. The file holds policy only. It signs and stores nothing, and other session files read their values from it.

## Key elements
- `sessionConfig`: the `defineConfig` result. Its shape includes:
  - `NODE_SESSION_MODE`: a `choice` over `SESSION_MODES`, default `jwt`.
  - `NODE_SESSION_TIME_SHORT`, `NODE_SESSION_TIME_MEDIUM` and `NODE_SESSION_TIME_LONG`: defaults of 1, 7 and 30 days, in seconds.
  - `NODE_SESSION_IDLE_TIME_STAFF` (default 1800) and `NODE_SESSION_LIFETIME_STAFF` (default 86400): staff-only limits where `0` turns the limit off.
  - `NODE_TOKEN_ACCESS_TIME`: default 600 seconds.
  - `NODE_TOKEN_ACCESS` and `NODE_TOKEN_REFRESH`: key rings.
  - `NODE_TOTP_ENCRYPTION_KEY`: a versioned key ring.
  - `NODE_DEVICE_COOKIE_SECRET`: a production-only secret.
  - `NODE_TOKEN_ISSUER`, `NODE_TOKEN_ACCESS_AUDIENCE` and `NODE_TOKEN_REFRESH_AUDIENCE`: optional text values.
  - `NODE_TOKEN_ROTATION_GRACE_MS` (default 10 s) and `NODE_TOKEN_REUSE_WINDOW_MS` (default `DAY_MS`).
- `check` (on `sessionConfig`): a boot-time check. Unless the mode is `cookie`, it requires `NODE_TOKEN_REUSE_WINDOW_MS` to be greater than `NODE_TOKEN_ROTATION_GRACE_MS`.
- `selectsCookieMode` (internal): a `skipWhen` predicate that reads the raw `NODE_SESSION_MODE`, trimmed and lower-cased. It lets the access and refresh rings be omitted in cookie mode.
- `TOKEN_EXPIRY` (internal): maps each `RememberTier` to its env variable. `satisfies Record<RememberTier, string>` makes a newly added tier a compile error.
- `getSessionMode()`: the current mode.
- `getExpiryTime(remember?)` and `getExpiryTimeMilliseconds(remember?)`: server-side session lifetime. This is the refresh-token life in `jwt` mode and the session row's life in `cookie` mode. With no tier it uses `short`.
- `getCookieMaxAgeMilliseconds(remember?)`: the cookie `maxAge` in ms, or `undefined` (a browser-session cookie) when no tier is given.
- `getStaffIdleTimeSeconds()` and `getStaffLifetimeSeconds()`: the staff idle timeout and the staff lifetime cap.
- `getAccessExpiryTime()`: the access-token lifetime. It is separate from the refresh tiers.
- `getAccessTokenRing()` and `getRefreshTokenRing()`: key rings, newest first.
- `getTokenIssuer()`, `getAccessTokenAudience()` and `getRefreshTokenAudience()`: the explicit value if set, else derived from `siteConfig().NODE_URL` with trailing slashes stripped. The refresh audience defaults to `<NODE_URL>/account/refresh`.
- `getTotpEncryptionKeyRing()`: returns `VersionedKey[]` for second-factor material.
- `getRotationGraceMilliseconds()`: the grace window for a just-rotated refresh token.
- The file continues past what was shown. A reuse-window getter is probably among the remaining exports, but this page does not describe it.

## Relationships
- **Imports:**
  - `src/domain-primitives/time.ts` supplies `DAY_MS`.
  - `src/infrastructure/config/define.ts`, `src/infrastructure/config/fields.ts` and `src/infrastructure/config/store.ts` supply `defineConfig`, the field builders (`choice`, `int`, `keyRing`, `secret`, `text`, `versionedKeyRing`) and the `Environment` type.
  - `src/infrastructure/http/config.ts` supplies `siteConfig` for `NODE_URL`.
  - `src/infrastructure/security/versioned-secret.ts` supplies the `VersionedKey` type.
  - `src/modules/account/session-mode.ts` supplies `SESSION_MODES` and `SessionMode`.
- **Consumers:** the header and doc comments name `./jwt`, `./cookie-strategy` and `./cookies` as readers. The graph also lists `src/modules/account/session/jwt-strategy.ts`, `src/modules/account/session/cookie-strategy.ts`, `src/modules/account/session/device-cookie.ts`, `src/modules/account/session/idle.ts`, `src/modules/account/controllers/get-refresh-token.ts`, `src/modules/account/services/public-config.ts`, `src/modules/account/services/reencrypt.ts` and `src/modules/account/module.ts` as neighbors. These presumably consume the getters or the config, though the shown content does not confirm which.

## Notes
- Getters read `sessionConfig()` on every call, so a test or a restart that changes the environment is honoured.
- Key-ring presence rules apply to every comma-separated entry. A placeholder left in a rotated-in second entry still stops boot. The minimums are `minLength` 16 and `minBytes` 32.
- In `cookie` mode the access and refresh rings are not required, because nothing is signed. The reuse-window check is also skipped.
- The TTL defaults are there so an unset variable cannot give a TTL of zero, which would expire tokens as soon as they are signed. The `min` constraints on the fields enforce the same thing.
- `NODE_DEVICE_COOKIE_SECRET` is `productionOnly`. Unset on a developer machine, the device cookie is never set or honoured. In production, unset or the placeholder refuses to boot.
- The access and refresh audiences differ by default on purpose, so a token of one kind is refused as the other.
- The doc comments refer to `./key-ring` and `parseVersionedKeyRing`. They are not imported here.
