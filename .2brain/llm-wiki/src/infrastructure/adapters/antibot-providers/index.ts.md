---
source: src/infrastructure/adapters/antibot-providers/index.ts
source_sha256: 3ca5513fbb6ba6bc006db91600c5ebb5acb21434e337e38dc14b7eff472135e0
context_sha256: 4f1c911d20585b06537130617c91031526a9650d902d3f87804b0bf4caf203db
generated_at: 2026-12-14T07:39:08.900127+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot-providers/index.ts

## Purpose
Defines the human-challenge port (rung 3 of the anti-automation ladder) and selects which implementation serves it. The provider is a deployment decision (`NODE_ANTIBOT_PROVIDER`), not a code path. The boilerplate ships `none`, and a live project adds one adapter file plus one registry line.

## Key elements
- `HumanChallengeProvider` (interface): the contract every implementation meets.
  - `name`: the value `NODE_ANTIBOT_PROVIDER` selects, also published by the human-challenge module's `GET /config`.
  - `publicParameters(challengeUrl)`: returns a flat string map the frontend needs to render the widget. Everything in it reaches the browser. Vendor-hosted providers ignore `challengeUrl`.
  - `issueChallenge?()`: optional, implemented only by self-hosted providers. Returns an `IssuedChallenge`.
  - `verify(token, remoteAddress?)`: returns a `RungVerdict`. A refusal is a normal answer, and only transport failures throw.
- `IssuedChallenge` and `ChallengeParameters`: the self-hosted challenge shape, using ALTCHA's parameter set (`algorithm`, `nonce`, `salt`, `cost`, `keyLength`, `keyPrefix`, optional `keySignature`, `memoryCost`, `parallelism`, `expiresAt`) plus an HMAC `signature`.
- `registry` (private): built with `createProviderRegistry` and containing `none`, `turnstile` and `altcha`.
- `resolveHumanChallengeProvider()`: looks up the configured provider via `requireProvider`, reading `antibotConfig().NODE_ANTIBOT_PROVIDER` fresh on every call. It throws if the name is unknown.
- `isHumanChallengeEnabled()`: true when the resolved provider's name is not `none`.
- `humanChallengeProviderProbe`: a boot probe, `defineProbe('antibot-provider', resolveHumanChallengeProvider)`.

## Relationships
- `none.ts`, `turnstile.ts`, `altcha.ts`: the implementations registered here.
- `src/infrastructure/adapters/antibot-verdict.ts`: supplies the `RungVerdict` type returned by `verify`.
- `src/infrastructure/runtime/provider-registry.ts`: supplies `createProviderRegistry` and `requireProvider`.
- `src/infrastructure/adapters/config.ts` (`antibotConfig`): the source of the `NODE_ANTIBOT_PROVIDER` value.
- `src/infrastructure/config/define.ts` (`defineProbe`): used to build the boot probe.
- `src/app/config.ts`: a graph neighbor, but this file does not import it. The probe is presumably wired in there, though that is not visible here.
- `src/infrastructure/http/middlewares/human-challenge.ts` and the human-challenge module: consumers of the resolver and the interface. The module's controller passes `IssuedChallenge` straight to `successResponse<AntibotChallenge>`.
- `tests/unit/infrastructure/adapters/antibot-providers/index.test.ts`: the unit test for this file.

## Notes
- `IssuedChallenge` is declared here rather than imported from `@types`, so infrastructure doesn't depend on a schema that only one module owns. It is structurally identical to the module's `AntibotChallenge`, so no cast is needed.
- The resolver is not memoised, unlike `PaymentProvider`'s. The other ladder rungs also read their env fresh.
- An unknown provider name throws rather than falling back to `none`. A fallback would turn a typo into an unnoticed loss of protection.
- The probe is "shape-less" because the resolver imports the config, so the config cannot import the resolver without a cycle.
- Real vendor implementations must verify the token at the vendor's endpoint and never decode it locally. They must take the secret from the environment, not the request, and treat a network failure as `refused`, not a pass. `none` can skip these defenses only because it never leaves the process.
