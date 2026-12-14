---
source: src/infrastructure/observability/analytics/index.ts
source_sha256: b42fbcef706cef4c940adaa4e884ac45598b650177a058608a245db6541ffc37
context_sha256: 93b584b1953b722d3535616ba4bd2f26338a68a5b20e52a24aaeba1e909d65aa
generated_at: 2026-12-14T07:56:51.434111+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/analytics/index.ts

## Purpose
Defines the product analytics port (`AnalyticsProvider`), the event/payload types, and the registry of implementations behind it. Product analytics is distinct from metrics and tracing. The provider is chosen per deployment via `NODE_ANALYTICS_PROVIDER` (default `umami`; `posthog` or `none` are the alternatives). The file also holds the consent gate that every emitted event passes through.

## Key elements
- **`AnalyticsEventMap`**: an empty interface that each module augments by declaration merging with its own event names. `infrastructure` therefore never imports from a module.
- **`AnalyticsEventName`**: the union of all event names that the enabled modules declare.
- **`AnalyticsEvent`**: the payload handed to providers. It has `distinctId`, `event`, and optional `timestamp`, `traceId`, `properties`, `clientIp`, `userAgent` and `hostname`.
- **`AnalyticsEventInput`**: `AnalyticsEvent` plus a required `analyticsConsent: boolean | undefined`. The key is required so that omitting it is a compile error.
- **`AnalyticsProviderName`**: `'umami' | 'posthog' | 'none'`.
- **`AnalyticsProvider`**: the port. Its members are:
  - `name`
  - `capture(event)`: fire-and-forget.
  - `configured()`
  - `forget(distinctId)`: a GDPR erasure that is awaited and rejects on failure.
  - `shutdown()`: flushes buffers and releases the client.
- **`resolveAnalyticsProvider()`**: returns the provider named by config, memoised on first use. It throws if the name is unknown.
- **`resetAnalyticsProvider()`**: test seam that clears the memoised provider.
- **`buildAnalyticsBase(context)`**: builds `distinctId` (`caller.id` or `'anonymous'`), `traceId` (from the active OTel span), `clientIp`, `userAgent`, `hostname` and `analyticsConsent` from a `CallerContext`.
- **`emitAnalyticsEvent(event)`**: strips `analyticsConsent`, applies the consent gate, then calls `capture` on the resolved provider.
- **`shutdownAnalytics()`**: shuts down the provider if one was resolved, then clears the handle.
- **`analyticsProviderProbe`**: a boot probe, built with `defineProbe('analytics-provider', resolveAnalyticsProvider)`.

## Relationships
- **Adapters:** `src/infrastructure/observability/analytics/umami.ts`, `src/infrastructure/observability/analytics/posthog.ts` and `src/infrastructure/observability/analytics/none.ts` implement `AnalyticsProvider`. They are registered in the registry built with `createProviderRegistry`.
- **`src/infrastructure/runtime/provider-registry.ts`:** supplies `createProviderRegistry` and `requireProvider`.
- **`src/infrastructure/observability/config.ts`:** `analyticsConfig()` supplies `NODE_ANALYTICS_PROVIDER` and `NODE_ANALYTICS_REQUIRE_CONSENT`.
- **`src/infrastructure/observability/span-context.ts`:** `getActiveSpanContext()` supplies the trace ID.
- **`src/infrastructure/config/define.ts`:** supplies `defineProbe`.
- **`src/app/config.ts`:** wires `analyticsProviderProbe` so a bad provider name is refused at boot.
- **`src/infrastructure/runtime/server-lifecycle.ts`:** calls `shutdownAnalytics` last in the shutdown chain.
- **`src/types/index.ts`:** `CallerContext`, the input to `buildAnalyticsBase`, is imported from `@types`.
- **Notes module:** `src/modules/notes/services/transition.ts` and the notes tests are likely consumers. This file does not show them, so confirm by reading them.

## Notes
- **Consent gate:** `false` never captures and `true` always captures. `undefined` captures only when `NODE_ANALYTICS_REQUIRE_CONSENT` is off. That setting defaults to `true` (privacy by default, GDPR Art. 25(2)), so unasked events are dropped by default.
- **Anonymous traffic:** unauthenticated events all share the `'anonymous'` id. Umami still separates visitors through its IP and user-agent hash, but PostHog does not.
- **`timestamp`:** only the PostHog provider sends it. Under Umami a replayed or backfilled event is stamped at ingest time.
- **Missing user-agent:** Umami discards events that arrive without one.
- **Lazy resolution:** the provider is resolved lazily so tests can vary the env. `shutdownAnalytics` deliberately does not resolve a provider, so a typo'd provider name cannot crash shutdown.
- **`forget`:** `forget` rejects on failure so the outbox relay can retry it, and the failure is not swallowed.
- **Adding a provider:** add one adapter file and one registry entry, and extend `AnalyticsProviderName`.
- **Probe:** the probe is shape-less because the resolver imports the config, so the config cannot import the resolver.
