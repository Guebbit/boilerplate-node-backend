---
source: src/infrastructure/observability/analytics/posthog.ts
source_sha256: 2ff1125f556e21acf56a78c3be1e269bf214e7e2c7888f3d9b08516de51d4a51
context_sha256: 8669642fc28e0e8d9d7aa1504ba888269f5441e3e601a3167f838f7b46412be5
generated_at: 2026-12-19T04:40:01.072449+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/analytics/posthog.ts

## Purpose
PostHog implementation of the analytics provider port. It is the alternative to the default `umami`, chosen when identity-shaped funnels are needed (PostHog stitches a user's timeline by `distinct_id`). It is selected with `NODE_ANALYTICS_PROVIDER=posthog` and requires `NODE_POSTHOG_API_KEY` and `NODE_POSTHOG_HOST`. It also supports erasing a person's data.

## Key elements
- `posthogAnalyticsProvider`: the exported `AnalyticsProvider` object (`name: 'posthog'`) with four methods:
  - `configured()`: true only when both the API key and host are set.
  - `capture(event)`: enqueues the event on the shared client and returns immediately. Properties are the caller's properties plus `trace_id`, which is added only when `event.traceId` is set and is spread last, so the event's `traceId` overrides any `trace_id` in the caller's properties. If unconfigured, it logs a one-time warning and discards the event.
  - `forget(distinctId)`: calls PostHog's `persons/bulk_delete` management API with `delete_events: true`. It is a no-op (resolves) when the erasure settings are missing. It throws on a non-2xx response or a non-empty `deletion_errors`. The request times out after 10 s (`FORGET_TIMEOUT_MS`).
  - `shutdown()`: flushes and closes the client, bounded by `SHUTDOWN_TIMEOUT_MS` (3 s). It resolves immediately if no client exists.
- `resetPostHogClient()`: test seam that drops the cached client so the next capture builds a new one.
- `getClient()` (private): lazily creates the `PostHog` client with `flushAt: 20` and `flushInterval: 10_000`.
- `readErasureConfig()` (private): reads `NODE_POSTHOG_PERSONAL_API_KEY`, `NODE_POSTHOG_PROJECT_ID` and `NODE_POSTHOG_API_HOST`. It returns `undefined` if any is unset.

## Relationships
- `./index` (`src/infrastructure/observability/analytics/index.ts`): supplies the `AnalyticsProvider` and `AnalyticsEvent` types that this file implements.
- `@infrastructure/observability/config` (`src/infrastructure/observability/config.ts`): `analyticsConfig()` provides all the `NODE_POSTHOG_*` settings.
- `@infrastructure/adapters/logger` (`src/infrastructure/adapters/logger.ts`): the `logger` is used to emit the one-time "unconfigured, events discarded" warning.

## Notes
- The host is deliberately explicit, with no default. PostHog may be self-hosted or EU/US cloud, and a default could send data to the wrong region.
- Erasure uses separate settings from capture. It needs a personal API key with `person:write` and an API host that may differ from the ingestion host.
- `forget` resolves when `persons_found` is 0, so replaying an erasure is harmless. The timeout and throw let the caller retry (the code comment mentions a relay).
- Events are buffered (up to 20 events or 10 s), so `shutdown()` must run on deploy or buffered events are lost.
- `shutdown()` clears `_client` before the flush completes. A `capture()` that races it creates a fresh client instead of enqueueing onto the closing one.
- The explicit 3 s shutdown timeout keeps it inside the process's own shutdown deadline. The library default is 30 s, and a forced exit would skip the later trace flush.
- `getClient()` uses a non-null assertion on the API key. This is safe only because `capture` checks `isPostHogConfigured()` first.
- The configuration warning is emitted once per process (`warnedAboutConfiguration`). It is not reset by `resetPostHogClient()`.
