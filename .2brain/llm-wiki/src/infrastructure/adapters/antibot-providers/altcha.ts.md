---
source: src/infrastructure/adapters/antibot-providers/altcha.ts
source_sha256: 759e393c7b8ba917e8529804bcf851b8ca3deedbf6ee8ccc5954e26d2be946b4
context_sha256: 201c6595522911c9ac6c2fba22340e9bf9c5733d123b6c7370da37320688080f
generated_at: 2026-12-14T10:29:21.626580+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot-providers/altcha.ts

## Purpose
Self-hosted ALTCHA proof-of-work adapter for the human-challenge port. The server issues and verifies the challenge itself, with no vendor, third-party script or outbound traffic. That is the reason to choose it over `turnstile`. The trade-off is that the work runs on the visitor's device.

## Key elements
- `altchaProvider` (export): the `HumanChallengeProvider` implementation, named `'altcha'`.
  - `publicParameters(challengeUrl)` returns `{ challengeUrl }`. The widget needs no key, and the caller supplies the URL.
  - `issueChallenge` is `issue`.
  - `verify(token)` wraps `check` and converts any thrown or rejected error into `'refused'`, after logging a `logger.warn`.
- `ALGORITHM` is `PBKDF2/SHA-256`. It is chosen over Argon2id because it runs on WebCrypto everywhere, while Argon2 is only native on Node 24.7+ and not on Bun or Deno.
- `TTL_SECONDS` is 300. It sets `expiresAt` on each challenge.
- `signatureSecret()` reads `NODE_ANTIBOT_ALTCHA_SECRET` and throws if it is shorter than `ALTCHA_SECRET_MIN_LENGTH`. The secret is separate from any login secret.
- `issue()` calls altcha-lib `createChallenge` with `cost` from `NODE_ANTIBOT_ALTCHA_COST`. It returns `{ parameters, signature }`, and `signature` falls back to `''`.
- `challengeIdOf(decoded)` is a copy of altcha-lib's private id reader.
  - For a `server` payload (one with `verificationData`) it uses `id`.
  - For a `client` payload it uses `challenge.parameters.data.challengeId` (string or number, stringified), then falls back to `nonce`.
- `payloadId(payload)` does a base64 `atob`, then `JSON.parse`, then `challengeIdOf`. It returns `undefined` if decoding throws.
- `check(payload)` implements the verification flow with single use. See Notes.

## Relationships
- `./index`: supplies the `HumanChallengeProvider` and `IssuedChallenge` types this file implements.
- `./altcha-store`: provides `isSpent(id)` (read-only check) and `claim(id)` (record a used id) for single-use enforcement.
- `../antibot-verdict`: provides the `RungVerdict` type, which is `'ok'` or `'refused'`.
- `@infrastructure/adapters/config`: provides `antibotConfig()` (secret and cost) and `ALTCHA_SECRET_MIN_LENGTH`.
- `@infrastructure/adapters/logger`: used to warn on verification failure.
- `@infrastructure/object-guards`: provides `isPlainObject`, used to walk the untrusted payload.
- `altcha-lib`: provides `createChallenge`, `verify`, and the PBKDF2 `deriveKey`.
- `scripts/contracts/shared-rules-render.ts` and `src/infrastructure/http/validation-messages.ts` are graph neighbors, but this file does not import them.

## Notes
- **Single-use flow in `check`:**
  1. No id in the payload means `'refused'`.
  2. If `isSpent(id)` is true, the payload is refused before any work is re-verified.
  3. Otherwise altcha-lib `verify(payload, deriveKey, secret)` runs. No store is passed to it.
  4. `claim(id)` runs only for a payload that verified. `'ok'` is returned only if the claim is won.
- The library's own store is deliberately not used. It would record the id after verifying, so `claim()` would find it taken and refuse every valid payload.
- `signatureSecret()` is called inside the promise chain on purpose. If it were evaluated as an argument, its throw would escape synchronously, past the `.catch`. That would turn a misconfigured deployment into a 500 instead of a refusal.
- The `try/catch` around `atob` and `JSON.parse` carries an eslint-disable comment, because those calls have no non-throwing form.
- The Stryker mutation-testing disable markers surround the `logger.warn` call.
- Raising `cost` taxes honest visitors' CPUs as well as bots'.
