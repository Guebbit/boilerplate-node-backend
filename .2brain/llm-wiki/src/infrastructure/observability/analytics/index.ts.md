---
source: src/infrastructure/observability/analytics/index.ts
source_sha256: b42fbcef706cef4c940adaa4e884ac45598b650177a058608a245db6541ffc37
context_sha256: e54ed08b16eda5c79e756c96d8f9ac251c75a4ae00de552e39695ac701722606
generated_at: 2026-12-14T10:48:13.605073+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/analytics/index.ts

## Purpose
Defines the product analytics port (`AnalyticsProvider`), the event/payload types, and the registry of implementations behind it. Analytics answers product questions, not operational ones (unlike metrics/tracing). The active implementation is chosen by `NODE_ANALYTICS_PROVIDER`: `umami` (default), `posthog`, or `none`. The file also holds the consent-gated emit helpers that modules call.

## Key elements
- **`AnalyticsEventMap`** – empty interface used as a declaration-merging seam. Each module augments it with its own events, so infrastructure never imports from modules.
- **`AnalyticsEventName`** – union of all event names declared across `AnalyticsEventMap`.
- **`AnalyticsEvent`** – provider-facing payload: `distinctId`, `event`, and optional `timestamp`, `traceId`, `properties`, `clientIp`, `userAgent`, `hostname`.
- **`AnalyticsEventInput`** – `AnalyticsEvent` plus a required `analyticsConsent: boolean | undefined`. The key is required so that omitting it is a compile error.
- **`AnalyticsProviderName` / `AnalyticsProvider`** – the port, with these members:
  - `name`: reported as `integrations.analytics` by `GET /observability/health`.
  - `capture()`: fire-and-forget.
  - `configured()`: whether the provider has what it needs to deliver an event.
  - `forget(distinctId)`: GDPR Art. 17 erasure. It is awaited and rejects on failure.
  - `shutdown()`: flushes buffered events and releases the client.
- **`resolveAnalyticsProvider()`** – lazily resolves and memoises the provider via `requireProvider`. It throws on an unknown provider name.
- **`resetAnalyticsProvider()`** – test seam that clears the memoised provider.
- **`buildAnalyticsBase(context)`** – builds `distinctId` (`caller.id ?? 'anonymous'`), `traceId` (from the active OTel span), `clientIp`, `userAgent`, `hostname`, and `analyticsConsent` from a `CallerContext`.
- **`emitAnalyticsEvent(event)`** – applies the consent gate, strips `analyticsConsent`, and calls `capture` on the resolved provider.
- **`shutdownAnalytics()`** – shuts down the provider if one was resolved, then clears the handle. Otherwise it is a no-op.
- **`analyticsProviderProbe`** – boot probe (`defineProbe('analytics-provider', ...)`) that surfaces a bad provider name before the first event.

## Relationships
- **Provider adapters:** `src/infrastructure/observability/analytics/umami.ts`, `src/infrastructure/observability/analytics/posthog.ts` and `src/infrastructure/observability/analytics/none.ts` are registered in the registry, which is built with `createProviderRegistry`. `requireProvider` is also imported from `src/infrastructure/runtime/provider-registry.ts`.
- **Config:** reads `NODE_ANALYTICS_PROVIDER` and `NODE_ANALYTICS_REQUIRE_CONSENT` through `analyticsConfig()` in `src/infrastructure/observability/config.ts`. `src/app/config.ts` wires `analyticsProviderProbe`. `src/infrastructure/config/define.ts` supplies `defineProbe`.
- **Tracing:** `src/infrastructure/observability/span-context.ts` provides `getActiveSpanContext()` for `traceId`.
- **Lifecycle:** `src/infrastructure/runtime/server-lifecycle.ts` calls `shutdownAnalytics` last in the shutdown chain.
- **Callers:** the account module (`src/modules/account/module.ts` and the `src/modules/account/services/account-deletion.ts`, `logout.ts`, `oauth.ts` and `profile.ts` services) is among this file's graph neighbors. The file's own comments say each module declares its events by augmenting `AnalyticsEventMap`. The neighbor list does not show how the account services use the helpers.
- **`src/infrastructure/http/middlewares/idempotency.ts`:** it is a graph neighbor. This file does not show how the two interact.

## Notes
- **Consent gate:**
  - `false` never captures.
  - `true` always captures.
  - `undefined` captures only when `NODE_ANALYTICS_REQUIRE_CONSENT` is off. That setting defaults to `true`, so the default is opt-in.
  - Consent is stripped before the event reaches the provider.
- **Anonymous traffic:** unauthenticated events share the `'anonymous'` distinct ID. Umami still separates visitors by IP and user-agent hash, but PostHog does not.
- **`timestamp`:** only the PostHog provider sends it. Umami stamps ingest time, so backfilled events land under the wrong date there.
- **User-agent:** Umami discards events that arrive without a user-agent.
- **Erasure:** `forget` must reject on failure so the outbox relay can retry it and park it as `dead`.
- **Shutdown:** `shutdownAnalytics` deliberately does not resolve a provider. This avoids turning a bad config value into a crash during shutdown.
- **Adding a provider:** add one adapter file and one registry entry. Add the name to `AnalyticsProviderName` as well.
- **Probe ordering:** the probe is shape-less because the config cannot import the resolver, which already imports the config.
- **Event ownership:** per the comments, each event has exactly one emitter, enforced by `tests/cross-cutting/analytics-events.test.ts`.
