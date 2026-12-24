---
source: src/infrastructure/observability/analytics/index.ts
source_sha256: 34a27f0eec7d9d9adec7bd4fdbe5875fbee0444835b5e6d7e7af741dbc6aabe7
context_sha256: 353d893598f987fa6454791c678513ff0b5931d501f405e2704307a4f449ac2b
generated_at: 2026-12-24T23:31:48.179159+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/analytics/index.ts

## Purpose
Defines the product-analytics port (`AnalyticsProvider`), the event/payload types, and a registry of the implementations behind it. Product analytics is distinct from metrics and tracing. The `NODE_ANALYTICS_PROVIDER` env var selects the implementation: `umami` (default), `posthog`, or `none`. The file also holds the consent gate and the helpers that call sites use to emit events.

## Key elements
- **`AnalyticsEventMap`**: an empty interface that each module augments through declaration merging with its own event names. This keeps `infrastructure` from importing any module.
- **`AnalyticsEventName`**: the union of every event name the enabled modules declare.
- **`AnalyticsEvent`**: the core payload. It has `distinctId`, `event`, and optional `timestamp`, `traceId`, `properties`, `clientIp`, `userAgent` and `hostname`.
- **`AnalyticsEventInput`**: `AnalyticsEvent` plus a required `analyticsConsent: boolean | undefined`. Consent is not part of `AnalyticsEvent`, so providers cannot receive it.
- **`AnalyticsProviderName`**: `'umami' | 'posthog' | 'none'`.
- **`AnalyticsProvider`**: the port, with these members:
  - `name`
  - `capture(event)`: fire-and-forget.
  - `configured()`
  - `forget(distinctId)`: GDPR Art. 17 erasure. It is awaited and rejects on failure.
  - `shutdown()`
- **`resolveAnalyticsProvider()`**: returns the provider named by `NODE_ANALYTICS_PROVIDER`, memoised on first use. It throws if the name is unknown.
- **`resetAnalyticsProvider()`**: a test seam. It clears the memoised provider and calls `resetPostHogClient()`.
- **`buildAnalyticsBase(context)`**: builds the shared fields from a `CallerContext`: `distinctId`, `traceId`, `clientIp`, `userAgent`, `hostname` and `analyticsConsent`.
- **`emitAnalyticsEvent(event)`**: applies the consent gate, strips `analyticsConsent`, and calls `capture` on the resolved provider.
- **`shutdownAnalytics()`**: shuts down the provider and clears the handle. It is a no-op if no provider was ever resolved.
- **`analyticsProviderProbe`**: a `defineProbe('analytics-provider', resolveAnalyticsProvider)` boot probe.

## Relationships
- **Providers**: `umami.ts`, `posthog.ts` and `none.ts` implement `AnalyticsProvider` and are registered via `createProviderRegistry`. `posthog.ts` also supplies `resetPostHogClient`.
- **`src/infrastructure/runtime/provider-registry.ts`**: supplies `createProviderRegistry` and `requireProvider`.
- **`src/infrastructure/observability/config.ts`**: `analyticsConfig()` provides `NODE_ANALYTICS_PROVIDER` and `NODE_ANALYTICS_REQUIRE_CONSENT`.
- **`src/infrastructure/observability/span-context.ts`**: `getActiveSpanContext()` supplies the `traceId` in `buildAnalyticsBase`.
- **`src/infrastructure/config/define.ts`**: `defineProbe` creates the boot probe. `src/app/config.ts` wires `analyticsProviderProbe`.
- **`src/types/index.ts`**: supplies `CallerContext`, which `buildAnalyticsBase` reads. `src/types/auth-context.ts` is a graph neighbour; the file shows no direct import of it.
- **`src/infrastructure/runtime/server-lifecycle.ts`**: calls `shutdownAnalytics` last in the shutdown chain.
- **Callers**: `src/modules/notes/services/transition.ts`, `src/modules/notes/tests/integration/service.test.ts`, and `src/infrastructure/http/middlewares/idempotency.ts` are graph neighbours. This file does not show how they use it.
- **`tests/unit/app/config.test.ts`**: a graph neighbour. The file does not show how it relates.

## Notes
- **Consent gate**: it lives in `emitAnalyticsEvent`.
  - `false` never captures.
  - `true` captures.
  - `undefined` captures only when `NODE_ANALYTICS_REQUIRE_CONSENT` is off. That setting defaults to `true`, which makes capture opt-in.
- **Anonymous visitors**: unauthenticated callers all get `distinctId = 'anonymous'`. Umami still separates them by IP and user-agent hash. PostHog does not.
- **Umami**: it drops events that have no user-agent, and it does not send `timestamp`, so replayed events get the ingest time.
- **Provider resolution**: it is lazy so tests can vary the env. The boot probe makes a typo'd provider name fail at startup instead of on the first event.
- **Config imports**: the probe takes no schema, because the resolver imports the config and the config therefore cannot import the resolver.
- **Event emitters**: events are shared one-to-one with the frontend namespace. Each event has one emitter, enforced by `tests/cross-cutting/analytics-events.test.ts`.
- **Adding a provider**: add one adapter file and one registry entry.
