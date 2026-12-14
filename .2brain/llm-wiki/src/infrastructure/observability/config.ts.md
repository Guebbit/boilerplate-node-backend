---
source: src/infrastructure/observability/config.ts
source_sha256: c631d3ff85f96453ba69925a26a3a3323fe5b20cdb8978534dd73bf36e87ea77
context_sha256: 2e8f767961171b296cca8e921ef7815c9e8f2c8cbf624885e9404c889c1cf796
generated_at: 2026-12-14T07:57:38.278335+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/config.ts

## Purpose
Declares the product analytics configuration: which analytics provider is active, whether user consent gates it, and the endpoint/credential settings for each supported provider (Umami and PostHog). It is a pure declaration built with the shared config framework.

## Key elements
- `analyticsConfig` — the single export, created with `defineConfig({ name: 'analytics', shape: {...} })`. Fields:
  - `NODE_ANALYTICS_PROVIDER` — `text`, default `'umami'`, lower-cased (`case: 'lower'`).
  - `NODE_ANALYTICS_REQUIRE_CONSENT` — `flag`, default `true`.
  - Umami: `NODE_UMAMI_HOST`, `NODE_UMAMI_INGEST_HOST`, `NODE_UMAMI_WEBSITE_ID` (all `text`).
  - PostHog: `NODE_POSTHOG_API_KEY` and `NODE_POSTHOG_PERSONAL_API_KEY` (both `text`, `sensitive: true`), plus `NODE_POSTHOG_HOST`, `NODE_POSTHOG_PROJECT_ID`, `NODE_POSTHOG_API_HOST` (`text`).

## Relationships
- Uses `defineConfig` from `src/infrastructure/config/define.ts` and the `flag` / `text` field builders from `src/infrastructure/config/fields.ts`.
- `src/app/config.ts` probes `NODE_ANALYTICS_PROVIDER` at boot (per the module doc).

## Notes
- `NODE_ANALYTICS_PROVIDER` is deliberately plain text here and is not validated against a list of names. The valid names live in the provider registry, which imports this file. The registry's resolver refuses an unknown name, and the app tier probes the value at boot.
- Only the PostHog API key and personal API key are marked `sensitive`.
- Consent gating defaults to on.
- Docs: `docs/operate/configuration.md#who-owns-what`.
