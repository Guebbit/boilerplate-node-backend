---
source: src/modules/site/config.ts
source_sha256: 064e641ae00fd02d399953c3c790b76ccff55a5da2fe2a074037486ff22bac2e
context_sha256: 0f7e17a72ca9f0f905cb4d3be28d6b2cf0a4e06f005f853cc47c1f0967746693
generated_at: 2026-12-14T08:19:43.728995+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/config.ts

## Purpose
Declares the `site` module's configuration: the operator's legal identity, supplied through `NODE_LEGAL_*` environment variables. Every field is optional, so a site runs without them and the frontend's pages show that the legal text is missing. A module that legally needs the identity requires it in its own config check (`requireOperator`).

## Key elements
- `siteConfig` — the only export, built with `defineConfig({ name: 'site', shape: {...} })`. The shape has these fields:
  - `NODE_LEGAL_NAME`, `NODE_LEGAL_VAT_NUMBER`, `NODE_LEGAL_TRADE_REGISTER`, `NODE_LEGAL_REGISTRATION_NUMBER`, `NODE_LEGAL_STREET`, `NODE_LEGAL_CITY`, `NODE_LEGAL_ZIP` — all `text()`.
  - `NODE_LEGAL_COUNTRY` — `country()`.
  - `NODE_LEGAL_PHONE` — `text()`. It is optional for the site, but a module that sells to consumers may require it (CRD Art. 6(1)(c)).
  - `NODE_LEGAL_EMAIL` — `email()`. It is the legal-notice address. When unset, the support address (`NODE_SUPPORT_EMAIL`) is used instead.

## Relationships
- `src/infrastructure/config/define.ts` provides `defineConfig`, which builds `siteConfig`.
- `src/infrastructure/config/fields.ts` provides the field builders `text`, `country` and `email`.
- `src/modules/site/services/operator-identity.ts` reads these variables on each call, as the header comment states.
- `src/modules/site/module.ts` is a graph neighbor. This file doesn't show how it uses `siteConfig`.

## Notes
- Because the values are read per call, a test can vary any of them. In a deployment, correcting a value requires a restart.
- The `NODE_SUPPORT_EMAIL` fallback is described only in a comment here. The code that applies it is not in this file.
- Further documentation: `docs/modules/site.md#operator-identity`.
