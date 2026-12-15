---
source: src/modules/site/openapi.yaml
source_sha256: f6ec1b82057446d0a894f2d8673efcac48853d660d4c1cc24c52f7f984e81ecc
context_sha256: b9a5a40b0056f58f532a34ec047dbd51098717a53622373b7644afa34c227edc
generated_at: 2026-12-14T12:13:35.346088+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/openapi.yaml

## Purpose
Module contract for the `site` module. It declares no routes (`paths: {}`). It only owns the `Operator` schema, which describes who runs the site: the provider identity a visitor is entitled to see before any sale or signup (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)). `GET /config` carries it as `operator`, through `ConfigSite` in `openapi.root.yaml`.

## Key elements
- **`Operator`** is an object with `additionalProperties: false`. Its required fields are `legalName`, `street`, `city`, `zip`, `country` and `email`.
  - Optional fields: `vatNumber`, `tradeRegister`, `registrationNumber`, `phone`.
  - Each property's description names the `NODE_LEGAL_*` environment variable that supplies it:
    - `legalName`: `NODE_LEGAL_NAME`
    - `vatNumber`: `NODE_LEGAL_VAT_NUMBER`
    - `tradeRegister`: `NODE_LEGAL_TRADE_REGISTER`
    - `registrationNumber`: `NODE_LEGAL_REGISTRATION_NUMBER`
    - `street`: `NODE_LEGAL_STREET`
    - `city`: `NODE_LEGAL_CITY`
    - `zip`: `NODE_LEGAL_ZIP`
    - `country`: `NODE_LEGAL_COUNTRY`
    - `email`: `NODE_LEGAL_EMAIL`
    - `phone`: `NODE_LEGAL_PHONE`
  - `country` is typed by `CountryCode` (ISO-3166 alpha-2) and `email` by `Email`. Both are `$ref`s into the shared contracts.

## Relationships
- `shared/contracts/openapi.root.yaml` supplies the `CountryCode` and `Email` schemas. They are referenced through `allOf` with a relative `$ref`.
- `src/modules/site/openapi.root.yaml` is the module's root contract. Per the file's own comment, its `ConfigSite` schema references `Operator`, which is how `GET /config` exposes it.
- The description says the footer, Terms, Legal notice and Privacy page print the operator data.

## Notes
- `GET /config` omits `operator` until the deployment sets `NODE_LEGAL_NAME`, `_STREET`, `_CITY`, `_ZIP` and `_COUNTRY`.
- `email` comes from `NODE_LEGAL_EMAIL`, or from the support address when that variable is unset.
- `vatNumber` is absent below the VAT registration threshold. `tradeRegister` is absent for an operator in no register. `registrationNumber` is absent when there is no register.
- Because `country` and `email` use `allOf` with a sibling `description`, the description sits beside the `$ref` rather than inside the referenced schema.
