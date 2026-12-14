---
source: src/infrastructure/adapters/antibot-providers/altcha.ts
source_sha256: 759e393c7b8ba917e8529804bcf851b8ca3deedbf6ee8ccc5954e26d2be946b4
context_sha256: 201c6595522911c9ac6c2fba22340e9bf9c5733d123b6c7370da37320688080f
generated_at: 2026-12-14T07:38:52.752987+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot-providers/altcha.ts

## Purpose
Self-hosted implementation of the human-challenge port using ALTCHA, a proof-of-work challenge that this server issues and verifies itself. It needs no vendor or third-party script, and no traffic leaves the deployment, which is the reason to choose it over `turnstile`. The trade-off is that the work runs on the visitor's device.

## Key elements
- `altchaProvider` (export): a `HumanChallengeProvider` named `'altcha'`.
  - `publicParameters(challengeUrl)` returns `{ challengeUrl }`. The caller supplies the URL, and the widget needs no key.
  - `issueChallenge` is `issue`.
  - `verify(token)` runs `check` and catches any error. It logs a `logger.warn` and returns `'refused'`.
- `issue`: calls altcha-lib `createChallenge` with `PBKDF2/SHA-256`, `cost` from `NODE_ANTIBOT_ALTCHA_COST`, the PBKDF2 `deriveKey`, and an expiry of `TTL_SECONDS` (300 s). It signs with the HMAC secret and returns `{ parameters, signature }`, where `signature` falls back to `''`.
- `signatureSecret`: reads `NODE_ANTIBOT_ALTCHA_SECRET` and throws if it is unset or shorter than `ALTCHA_SECRET_MIN_LENGTH`.
- `check`: verifies a widget payload and enforces single use. The sequence is:
  1. Extract the id.
  2. Check `isSpent(id)`.
  3. Run altcha-lib `verify`.
  4. Call `claim(id)` only if verification succeeded.
  5. Return `'ok'` or `'refused'`.
- `payloadId` and `challengeIdOf`: decode the base64 payload (`atob` and `JSON.parse` inside one `try`) and extract the challenge id. For a `server` payload (has `verificationData`) it uses `id`. For a `client` payload it uses `challenge.parameters.data.challengeId`, then falls back to `nonce`. They return `undefined` when no usable id exists. `challengeIdOf` is a copy of a reader that altcha-lib keeps private.

## Relationships
- `./index`: supplies the `HumanChallengeProvider` and `IssuedChallenge` types. The `index.ts` neighbor is what exposes this provider.
- `../antibot-verdict`: supplies the `RungVerdict` type (`'ok'` or `'refused'`).
- `./altcha-store`: supplies `isSpent` and `claim`, which back single-use enforcement.
- `@infrastructure/adapters/config`: supplies `antibotConfig()` (secret, cost) and `ALTCHA_SECRET_MIN_LENGTH`.
- `@infrastructure/adapters/logger`: used to log verification failures.
- `@infrastructure/object-guards`: supplies `isPlainObject` for validating the untrusted decoded payload.

## Notes
- altcha-lib's own store is deliberately not passed to its `verify`. The library would record the id after verifying, so `claim()` would then find it taken and refuse every valid payload.
- A payload with no extractable id is refused outright, because it cannot be made single-use.
- `signatureSecret()` is called inside the promise chain. That way a missing secret becomes a rejection caught by `verify`'s `.catch`, so callers are refused instead of getting a 500.
- PBKDF2 was chosen over Argon2id for portability. Argon2 is native only on Node 24.7+ and is absent on Bun and Deno.
- `cost` is the tuning dial. Raising it taxes honest visitors as well as bots.
- The ALTCHA secret is separate from login secrets, so rotating one does not invalidate the other's in-flight state.
- The `no-restricted-syntax` ESLint disable on the `try` and the Stryker disable comments around the log call are intentional.
