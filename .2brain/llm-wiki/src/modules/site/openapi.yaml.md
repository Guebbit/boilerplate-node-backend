---
source: src/modules/site/openapi.yaml
source_sha256: f6ec1b82057446d0a894f2d8673efcac48853d660d4c1cc24c52f7f984e81ecc
context_sha256: b9a5a40b0056f58f532a34ec047dbd51098717a53622373b7644afa34c227edc
generated_at: 2026-12-24T23:35:23.492739+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract for the `site` module. The module defines no routes (`paths: {}`). It owns one schema, `Operator`, which describes who runs the site. This is the provider identity a visitor is entitled to before any sale or signup (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)).

## Key elements
- **`Operator`** is a closed object (`additionalProperties: false`).
  - Required: `legalName`, `street`, `city`, `zip`, `country`, `email`.
  - Optional: `vatNumber`, `tradeRegister`, `registrationNumber`, `phone`.
  - Each property's description names the `NODE_LEGAL_*` environment variable it comes from:
    - `NODE_LEGAL_NAME`
    - `NODE_LEGAL_VAT_NUMBER`
    - `NODE_LEGAL_TRADE_REGISTER`
    - `NODE_LEGAL_REGISTRATION_NUMBER`
    - `NODE_LEGAL_STREET`
    - `NODE_LEGAL_CITY`
    - `NODE_LEGAL_ZIP`
    - `NODE_LEGAL_COUNTRY`
    - `NODE_LEGAL_EMAIL`
    - `NODE_LEGAL_PHONE`
  - `country` is wrapped as `allOf` over the shared `CountryCode` schema (ISO-3166 alpha-2).
  - `email` is wrapped as `allOf` over the shared `Email` schema. It falls back to the support address when `NODE_LEGAL_EMAIL` is unset.

## Relationships
- **`shared/contracts/openapi.root.yaml`**: supplies the `CountryCode` and `Email` schemas, which this file references for `Operator`'s `country` and `email` properties.
- **`src/modules/site/openapi.root.yaml`**: `ConfigSite` there carries `Operator` as `operator`. `GET /config` returns it.

## Notes
- The deployment sets the values once through environment variables. The footer, Terms, Legal notice and Privacy page print them.
- `GET /config` omits `operator` entirely until `NODE_LEGAL_NAME`, `_STREET`, `_CITY`, `_ZIP` and `_COUNTRY` are all set. The schema requires `email` too, but the email has a fallback, so it never blocks the `operator` object.
- `vatNumber`, `tradeRegister`, `registrationNumber` and `phone` are absent, not empty, when they do not apply. Examples are an operator below the VAT threshold, one in no register, or one with no phone.
