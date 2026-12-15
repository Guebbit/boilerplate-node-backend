---
source: src/modules/site/config.ts
source_sha256: 064e641ae00fd02d399953c3c790b76ccff55a5da2fe2a074037486ff22bac2e
context_sha256: 0f7e17a72ca9f0f905cb4d3be28d6b2cf0a4e06f005f853cc47c1f0967746693
generated_at: 2026-12-14T12:13:05.261367+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/config.ts

## Purpose
Declares the `site` module's configuration: the operator's legal identity, supplied through `NODE_LEGAL_*` environment variables. Every field is optional. A site runs without them, and the frontend's pages then say the legal text is missing.

## Key elements
- `siteConfig`: the export, built with `defineConfig({ name: 'site', shape: {...} })`. The shape has these fields:
  - `NODE_LEGAL_NAME`, `NODE_LEGAL_VAT_NUMBER`, `NODE_LEGAL_TRADE_REGISTER`, `NODE_LEGAL_REGISTRATION_NUMBER`, `NODE_LEGAL_STREET`, `NODE_LEGAL_CITY`, `NODE_LEGAL_ZIP`, `NODE_LEGAL_PHONE`: all `text()`.
  - `NODE_LEGAL_COUNTRY`: `country()`.
  - `NODE_LEGAL_EMAIL`: `email()`. This is the legal-notice address. If unset, the support address (`NODE_SUPPORT_EMAIL`) is used.

## Relationships
- `src/infrastructure/config/define.ts` provides `defineConfig`, which turns the declaration into a config definition.
- `src/infrastructure/config/fields.ts` provides the field builders `text`, `country` and `email`.
- `src/modules/site/services/operator-identity.ts` reads these variables on each call, according to the module doc comment.
- `src/modules/site/module.ts` is a neighbor in the dependency graph. This file doesn't show how the two interact.

## Notes
- Values are read per call, so a test can vary any of them. In a deployment, a restart corrects a value.
- Optionality is only the site-level default. A module that legally needs the identity requires it in its own config check (`requireOperator`).
- `NODE_LEGAL_PHONE` is optional for the site. A module that sells to consumers may require it (CRD Art. 6(1)(c)).
- See `docs/modules/site.md#operator-identity` for more detail.
