---
source: src/infrastructure/observability/analytics/index.ts
source_sha256: 34a27f0eec7d9d9adec7bd4fdbe5875fbee0444835b5e6d7e7af741dbc6aabe7
context_sha256: 93b584b1953b722d3535616ba4bd2f26338a68a5b20e52a24aaeba1e909d65aa
generated_at: 2026-12-19T04:39:44.877047+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/analytics/index.ts

## Purpose
Defines the product-analytics port (`AnalyticsProvider`), the event and payload types, and the registry of implementations behind it. It covers product questions, not operational metrics or tracing. The deployment picks the backend with `NODE_ANALYTICS_PROVIDER`. The default is `umami`. `posthog` suits identity-shaped funnels, and `none` collects nothing.

## Key elements
- `AnalyticsEventMap` (interface): deliberately empty. Each module augments it through declaration merging, so `infrastructure` never imports from a module.
- `AnalyticsEventName`: the union of every event name the enabled modules declare.
- `AnalyticsEvent`: the core payload.
  - Fields: `distinctId`, `event`, optional `timestamp`, `traceId`, `properties`, `clientIp`, `userAgent` and `hostname`.
  - The last three are for visitor attribution.
- `AnalyticsEventInput`: `AnalyticsEvent` plus a required `analyticsConsent: boolean | undefined`. Consent is a gate input and never reaches providers.
- `AnalyticsProviderName`: `'umami' | 'posthog' | 'none'`.
- `AnalyticsProvider`: the port.
  - `name`.
  - `capture()` is fire-and-forget.
  - `configured()` reports whether the provider can deliver events.
  - `forget(distinctId)` is the GDPR Art. 17 erasure. It is awaited and rejects on failure.
  - `shutdown()` flushes buffers and releases the client.
- `resolveAnalyticsProvider()`: returns the configured provider, memoised on first use. It throws if the variable names an unknown provider.
- `resetAnalyticsProvider()`: test seam. It clears the memoised provider and calls `resetPostHogClient()`.
- `buildAnalyticsBase(context)`: builds the fields every call site repeats from a `CallerContext`.
  - `distinctId` is `caller.id` or `'anonymous'`.
  - `traceId` comes from the active OTel span.
  - It also carries IP, user-agent, host and consent.
- `emitAnalyticsEvent(event)`: applies the consent gate, strips `analyticsConsent`, then calls `capture` on the resolved provider.
- `shutdownAnalytics()`: shuts down the provider and clears the handle. It is a no-op if no provider was ever resolved.
- `analyticsProviderProbe`: a boot probe, built with `defineProbe('analytics-provider', resolveAnalyticsProvider)`.

## Relationships
- **Adapters** (`umami.ts`, `posthog.ts`, `none.ts`): registered in a `createProviderRegistry` call. The posthog adapter also supplies `resetPostHogClient`.
- **`src/infrastructure/runtime/provider-registry.ts`**: supplies `createProviderRegistry` and `requireProvider`.
- **`src/infrastructure/observability/config.ts`**: `analyticsConfig()` supplies `NODE_ANALYTICS_PROVIDER` and `NODE_ANALYTICS_REQUIRE_CONSENT`.
- **`src/infrastructure/observability/span-context.ts`**: `getActiveSpanContext()` supplies the trace ID.
- **`src/infrastructure/config/define.ts`**: supplies `defineProbe`.
- **`src/app/config.ts`**: wires `analyticsProviderProbe`, so a typo'd provider name fails at boot.
- **`src/infrastructure/runtime/server-lifecycle.ts`**: calls `shutdownAnalytics()` last in the shutdown chain.
- **`@types` (`CallerContext`)**: the input to `buildAnalyticsBase`.
- **Callers and tests**: the `notes` module (`src/modules/notes/services/transition.ts` and its tests) is a consumer. `analytics.test.ts` and `service.test.ts` exercise the emit path.

## Notes
- **Consent gate:** `false` never captures and `true` always captures. `undefined` captures only when `NODE_ANALYTICS_REQUIRE_CONSENT` is off. That setting defaults to `true`, so the private option is the default.
- **Anonymous visitors:** unauthenticated traffic shares the id `'anonymous'`. Umami still separates visitors by IP and user-agent hashing. PostHog does not separate them.
- **`timestamp`:** only the PostHog provider sends it. Umami stamps ingest time, so replayed events land under the wrong date.
- **`userAgent`:** Umami discards events that arrive without one.
- **`forget()` vs `capture()`:** `capture` failures are swallowed. `forget` rejects so the outbox relay can retry it or park it as `dead`.
- **Shutdown:** the handle is cleared after shutdown so a restarted app or a test builds a fresh client.
- **Adding a provider:** write one adapter file and add one registry entry.
