---
source: src/infrastructure/adapters/antibot-providers/altcha.ts
source_sha256: 70adcad844424d27154a70e8e6e6045aa558345ae1ee7809497ebc10915afc12
context_sha256: 201c6595522911c9ac6c2fba22340e9bf9c5733d123b6c7370da37320688080f
generated_at: 2026-12-29T05:14:20.709764+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot-providers/altcha.ts

## Purpose
Self-hosted implementation of the human-challenge port using ALTCHA, a proof-of-work challenge that this server issues and verifies itself. It involves no vendor, no third-party script and no outbound traffic, which is the reason to choose it over `turnstile`. The cost is that the work runs on the visitor's device.

## Key elements
- `altchaProvider` (exported): a `HumanChallengeProvider` named `'altcha'`.
  - `publicParameters(challengeUrl)` returns `{ challengeUrl }`. The widget needs no key, and the caller supplies the URL.
  - `issueChallenge` is `issue`.
  - `verify(token)` wraps `check`. Any error is logged with `logger.warn` and turned into `'refused'`.
- `issue()`: calls altcha-lib `createChallenge` with `PBKDF2/SHA-256`, the configured `NODE_ANTIBOT_ALTCHA_COST`, a 300-second expiry (`TTL_SECONDS`) and an HMAC secret. It returns `{ parameters, signature }`, and `signature` falls back to `''`.
- `check(payload)`: verifies a widget payload and enforces single use. The steps are:
  1. Extract the id.
  2. Check `isSpent(id)`.
  3. Run altcha-lib `verify`.
  4. Call `claim(id)` only if verification passed.
  5. Return `'ok'` or `'refused'`.
- `signatureSecret()`: reads `NODE_ANTIBOT_ALTCHA_SECRET` from `antibotConfig()`. It throws if the secret is unset.
- `payloadId` / `challengeIdOf`: base64-decode and JSON-parse the payload, then read the challenge id. A `server` payload (one with `verificationData`) uses its `id`. A `client` payload uses `challenge.parameters.data.challengeId`, else `nonce`. Both return `undefined` for a payload with no usable id.

## Relationships
- `./index`: supplies the `HumanChallengeProvider` and `IssuedChallenge` types this file implements.
- `./altcha-store`: supplies `isSpent` and `claim`, which back the single-use replay protection.
- `../antibot-verdict`: supplies the `RungVerdict` type (`'ok'` / `'refused'`) that `check` returns.
- `../config`: `antibotConfig()` supplies the secret and the cost. The comment says the secret's length rule belongs to the boot gate there.
- `../logger`: used to warn when verification fails.
- `@infrastructure/object-guards`: `isPlainObject` is used to walk the untrusted decoded payload.
- `scripts/contracts/shared-rules-render.ts` and `http/validation-messages.ts` are graph neighbors. This file does not import them, and no interaction with them is visible here.

## Notes
- The algorithm is PBKDF2 rather than Argon2id because PBKDF2 runs on WebCrypto everywhere. Argon2 is native only on Node 24.7+ and is absent on Bun and Deno.
- altcha-lib's own store is deliberately not passed to `verify`. The library would record the id itself, so the later `claim()` would find it taken and refuse every valid payload.
- `signatureSecret()` is called inside the promise chain on purpose. That way its throw is caught by `.catch`, and a misconfigured deployment refuses callers rather than returning a 500.
- `challengeIdOf` copies altcha-lib's private id reader.
- The secret is separate from login secrets, so rotating one never invalidates the other's in-flight challenges.
- `cost` is the tuning dial. A higher value taxes honest visitors as well as bots.
- The `logger.warn` call is wrapped in Stryker disable/restore comments, which exclude it from mutation testing.
