---
source: src/infrastructure/adapters/antibot-providers/altcha.ts
source_sha256: 70adcad844424d27154a70e8e6e6045aa558345ae1ee7809497ebc10915afc12
context_sha256: 201c6595522911c9ac6c2fba22340e9bf9c5733d123b6c7370da37320688080f
generated_at: 2026-12-29T06:01:38.407965+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot-providers/altcha.ts

## Purpose
Self-hosted implementation of the human-challenge port using ALTCHA, a proof-of-work challenge that this server issues and verifies itself. Nothing leaves the deployment (no vendor, no third-party script), which is the reason to choose it over `turnstile`. The cost is that the work runs on the visitor's device.

## Key elements
- `altchaProvider` (export): a `HumanChallengeProvider` named `'altcha'`.
  - `publicParameters(challengeUrl)` returns `{ challengeUrl }`. The widget needs no key, and the caller supplies the URL.
  - `issueChallenge` is `issue`.
  - `verify(token)` runs `check` and turns any thrown error into a logged warning plus `'refused'`.
- `issue`: calls altcha-lib `createChallenge` with `PBKDF2/SHA-256`, `deriveKey`, a 300-second expiry (`TTL_SECONDS`), the configured `cost`, and the HMAC secret. It returns `{ parameters, signature }`, with `signature` defaulting to `''`.
- `check`: verifies a widget payload and returns a `RungVerdict` (`'ok'` or `'refused'`). The steps are:
  1. Extract the challenge id.
  2. Refuse if the id is missing.
  3. Check `isSpent(id)`.
  4. Call altcha-lib `verify`.
  5. Call `claim(id)` only if verification succeeded.
- `signatureSecret`: reads `NODE_ANTIBOT_ALTCHA_SECRET` from `antibotConfig()` and throws if it is unset.
- `payloadId` / `challengeIdOf`: base64-decode and JSON-parse the payload, then read the challenge id. `payloadId` returns `undefined` on any decode failure. `challengeIdOf` is a copy of altcha-lib's private reader and handles two payload shapes:
  - Server payloads (those with `verificationData`) use `id`.
  - Client payloads use `challenge.parameters.data.challengeId`, falling back to `nonce`.

## Relationships
- `./index`: supplies the `HumanChallengeProvider` and `IssuedChallenge` types this file implements.
- `./altcha-store`: provides `isSpent` and `claim`, which implement single-use enforcement for challenge ids.
- `../antibot-verdict`: supplies the `RungVerdict` type returned by `check`.
- `@infrastructure/adapters/config`: `antibotConfig()` provides the secret and cost. Secret length is validated by the boot gate in that config, not here.
- `@infrastructure/adapters/logger`: logs verification failures at warn level.
- `@infrastructure/object-guards`: `isPlainObject` is used when walking the untrusted decoded payload.

## Notes
- Single-use is handled by this file, not by altcha-lib. The store is deliberately not passed to the library's `verify`, because the library would record the id itself and `claim()` would then refuse every valid payload.
- `signatureSecret()` is called inside the promise chain on purpose. A missing secret then becomes a rejection caught by `verify`, so callers get a refusal instead of a synchronous throw or a 500.
- Payloads without a usable id are refused, since they can't be made single-use.
- PBKDF2 was chosen over Argon2id for portability. Argon2 is native only on Node 24.7+ and is missing on Bun and Deno.
- The `try/catch` in `payloadId` carries an eslint disable because `atob` and `JSON.parse` can only report failure by throwing.
- The `Stryker disable` comments around the `logger.warn` call exclude it from mutation testing.
- Raising `cost` taxes honest visitors' devices as well as bots' CPUs.
