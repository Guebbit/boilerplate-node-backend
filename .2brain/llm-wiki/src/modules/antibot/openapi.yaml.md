---
source: src/modules/antibot/openapi.yaml
source_sha256: a322b751cad1cdc9e0fe88013800de407029c0b04321ff5b3867759901f36d07
context_sha256: 59fa3523d573f964d7cb4cf3774e4d244340917e69f0a7c31aa1c0b6d59e6ebb
generated_at: 2026-12-29T06:27:29.123617+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/antibot/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract (v0.1.0) for the antibot module. It declares the module's single HTTP operation, its error code, and the schemas it owns. These describe the human-check challenge a protected form asks for before it submits.

## Key elements
- **Tag `Antibot`** (`x-family: Core`): the tag the module's operations are filed under.
- **`GET /antibot/challenge`** (`getAntibotChallenge`): fetches work from a self-hosted human-challenge provider.
  - It requires no auth (`security: []`).
  - It returns `200` with an `AntibotChallenge`.
  - Only a provider this server hosts itself (`altcha`) issues a challenge. The default `none` and any vendor-hosted provider answer `404`. The spec describes that as a truthful statement about the deployment, not an error.
- **`x-error-codes`**: `ANTIBOT_NO_CHALLENGE` (404, "No challenge is currently active for this session"). The operation maps it to its `404` response.
- **`AntibotConfig`**: what `GET /config` publishes. Required fields are:
  - `provider`: the active implementation's name. `none` means no challenge is required, so the client sends no token.
  - `parameters`: a string-to-string map the client needs to render the widget, such as a site key or script URL. It is empty for `none` and is public by definition.
  - `rungs`: an `AntibotRungs` object.
- **`AntibotRungs`**: the status of every rung, not only rung 3's provider.
  - `identityBudgets` (boolean): rung 1, always `true`, with no off switch.
  - `emailPolicy` (enum `off | disposable | mx`): rung 2's posture, set by `NODE_ANTIBOT_EMAIL_POLICY`. `off` is the default and means no address is ever refused.
- **`AntibotChallenge`**: ALTCHA's challenge shape. It has `parameters` and `signature`, an HMAC over the parameters that proves this server issued them.
- **`AntibotChallengeParameters`**: what the solver needs to derive the key.
  - Required: `algorithm` (e.g. `PBKDF2/SHA-256`), `nonce`, `salt`, `cost` (iteration count), `keyLength`, `keyPrefix`.
  - Optional: `keySignature`, `memoryCost`, `parallelism`, `expiresAt` (Unix seconds after which the challenge is refused, solved or not).

## Relationships
- `src/modules/antibot/openapi.root.yaml` is the root spec this module file is paired with. The `404` response here uses a `$ref` to a shared `NotFound` response in `../../../shared/contracts/openapi.root.yaml`.
- The file says `GET /config` publishes `AntibotConfig`. That endpoint is defined elsewhere, and this file supplies only the schema.

## Notes
- All object schemas set `additionalProperties: false`, except the `parameters` map in `AntibotConfig`, which allows string values.
- `AntibotChallenge` is declared explicitly rather than left free-form. The file says a different self-hosted provider would change this schema.
- The file says the challenge is passed to the provider's widget verbatim.
