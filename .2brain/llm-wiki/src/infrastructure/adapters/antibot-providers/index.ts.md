---
source: src/infrastructure/adapters/antibot-providers/index.ts
source_sha256: 3ca5513fbb6ba6bc006db91600c5ebb5acb21434e337e38dc14b7eff472135e0
context_sha256: 6c932453a01ac7ae365ea1479c08437a54c0c89390c9a1dcc3d3d8e474b73fc4
generated_at: 2026-12-14T10:29:38.703112+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/antibot-providers/index.ts

## Purpose

Defines the human-challenge port (rung 3 of the anti-automation ladder) and selects which implementation answers it. The choice is a deployment decision via `NODE_ANTIBOT_PROVIDER`. The boilerplate ships `none`, and a live project adds one adapter file plus one registry entry.

## Key elements

- `HumanChallengeProvider` (interface): the contract every implementation fulfils.
  - `name`: the value `NODE_ANTIBOT_PROVIDER` selects. The human-challenge module's `GET /config` entry also publishes it.
  - `publicParameters(challengeUrl)`: returns a flat string map of what the frontend needs to render the widget. Everything in it reaches the browser. Vendor-hosted providers ignore `challengeUrl`.
  - `issueChallenge?()`: optional. Only self-hosted providers implement it. It returns an `IssuedChallenge`.
  - `verify(token, remoteAddress?)`: returns a `RungVerdict`. A refusal is a normal answer, and only transport failures throw.
- `IssuedChallenge` and `ChallengeParameters` (interfaces): the self-hosted challenge shape, with ALTCHA's parameter set (`algorithm`, `nonce`, `salt`, `cost`, `keyLength`, `keyPrefix`, and optional fields) plus an HMAC `signature`. They are declared here rather than imported from `@types`, so infrastructure does not depend on a schema owned by one module. The shape is structurally identical to the module's `AntibotChallenge`.
- `registry` (private): built with `createProviderRegistry`, mapping `none`, `turnstile` and `altcha` to their adapters.
- `resolveHumanChallengeProvider()`: looks up the provider named by `antibotConfig().NODE_ANTIBOT_PROVIDER` through `requireProvider`. The default is `none`. It throws on an unknown name.
- `isHumanChallengeEnabled()`: true when the resolved provider's name isn't `none`.
- `humanChallengeProviderProbe`: a boot probe created with `defineProbe('antibot-provider', resolveHumanChallengeProvider)`.

## Relationships

- Adapters `none.ts`, `turnstile.ts` and `altcha.ts` are imported and registered here. Each implements `HumanChallengeProvider`.
- `src/infrastructure/adapters/antibot-verdict.ts` supplies `RungVerdict`, the return type of `verify`.
- `src/infrastructure/adapters/config.ts` supplies `antibotConfig()`, which is read on each resolution.
- `src/infrastructure/runtime/provider-registry.ts` supplies `createProviderRegistry` and `requireProvider`.
- `src/infrastructure/config/define.ts` supplies `defineProbe`.
- The antibot module (`src/modules/antibot/service.ts`, `src/modules/antibot/controllers/get-antibot-challenge.ts`) and `src/infrastructure/http/middlewares/human-challenge.ts` sit in the graph next to this file. Per the in-file comments, the controller passes an `IssuedChallenge` to `successResponse<AntibotChallenge>` without a cast.
- `src/app/config.ts` is also a graph neighbor, but this file's code doesn't use it directly. The comments say the probe is shape-less because the config can't import the resolver.
- `tests/unit/infrastructure/adapters/antibot-providers/index.test.ts` covers this file.

## Notes

- The provider is resolved fresh on every call and not memoised, unlike `PaymentProvider`. The other rungs also read their env fresh.
- An unknown `NODE_ANTIBOT_PROVIDER` throws rather than falling back to `none`. A fallback would turn a typo into an unnoticed loss of protection.
- The probe is a shape-less slice because the resolver imports the config, so the config cannot import the resolver.
- A real vendor implementation must:
  - verify the token against the vendor's own endpoint, never by decoding it locally;
  - take the secret from the environment, not from the request;
  - treat a network failure as `refused`, not as a pass.
- `none` never leaves the process, which is why forgery and replay count as "no surface" for it.
