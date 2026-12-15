---
source: src/modules/antibot/openapi.yaml
generated_at: 2026-12-14T11:43:44.280064+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/antibot/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract (version `0.1.0`) for the antibot module. It declares the module's one HTTP operation, its error code, and the schemas it owns. These cover the human-check challenge a protected form requests before submitting, and the antibot status published through `GET /config`.

## Key elements
- **Tag `Antibot`** (`x-family: Core`): groups the module's operations.
- **`x-error-codes`**: defines `ANTIBOT_NO_CHALLENGE` (HTTP 404, "No challenge is currently active for this session.").
- **`GET /antibot/challenge`** (`getAntibotChallenge`): returns work from a self-hosted provider. It has `security: []`, so no auth is required. It returns 200 with `AntibotChallenge`, or 404 mapped to `ANTIBOT_NO_CHALLENGE`.
- **`AntibotConfig`**: `{provider, parameters, rungs}`. `provider` is the active implementation name (`none` by default, meaning no token is sent). `parameters` is a string map of what the client needs to render the widget, such as a site key or script URL. It is empty for `none` and is public.
- **`AntibotRungs`**: `{identityBudgets, emailPolicy}`.
  - `identityBudgets` is a boolean, always `true` (rung 1, no off switch).
  - `emailPolicy` is one of `off | disposable | mx` (rung 2). It comes from `NODE_ANTIBOT_EMAIL_POLICY`, and `off` is the default.
- **`AntibotChallenge`**: `{parameters, signature}`. This is ALTCHA's challenge shape, and `signature` is an HMAC over the parameters.
- **`AntibotChallengeParameters`**: required fields are `algorithm`, `nonce`, `salt`, `cost`, `keyLength` and `keyPrefix`. Optional fields are `keySignature`, `memoryCost`, `parallelism` and `expiresAt` (Unix seconds).

## Relationships
- `module.ts`: the module implementation that this contract describes. It sits in the same directory as the contract.
- `openapi.root.yaml` (same directory): the module's root contract document. This file's 404 response is a `$ref` to the `NotFound` response under `components/responses` in a root contract file, reached by the relative path `../../../shared/contracts/openapi.root.yaml`. The `AntibotConfig` comment says `GET /config` publishes it, so the config operation is presumably defined elsewhere.

## Notes
- Only a self-hosted provider (`altcha`) issues a challenge. With the default `none` or a vendor-hosted provider, the endpoint returns 404. The spec treats that as an accurate statement about the deployment, not as an error.
- The challenge schema is declared explicitly (`additionalProperties: false`) instead of being left free-form. Adding another self-hosted provider would change it.
- Clients should pass the challenge payload to the provider's widget unchanged.
- `AntibotRungs` reports the status of every rung, so clients get one answer to "what is active on this deployment".
