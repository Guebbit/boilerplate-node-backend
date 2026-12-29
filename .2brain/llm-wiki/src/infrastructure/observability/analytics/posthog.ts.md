---
source: src/infrastructure/observability/analytics/posthog.ts
source_sha256: 6579440c784b98afb97e9b53a94444b1ffd56cab0e284bbd7881435a6c1498bc
context_sha256: 0432d0bf1489737413e94f76d26591af01152b84ff4a847f795d901e0edc987e
generated_at: 2026-12-29T05:20:48.705847+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/analytics/posthog.ts

## Purpose
PostHog implementation of the `AnalyticsProvider` port. It is the alternative to the default Umami provider, for identity-shaped funnels where events need stitching by `distinct_id`. It is selected with `NODE_ANALYTICS_PROVIDER=posthog` and needs `NODE_POSTHOG_API_KEY` and `NODE_POSTHOG_HOST`. It also handles per-user erasure and a bounded flush on shutdown.

## Key elements
- `posthogAnalyticsProvider`: the exported provider object, with `name: 'posthog'` and four methods.
  - `configured()`: true only when both the API key and the host are set.
  - `capture(event)`: enqueues the event on the shared client. It maps `distinctId`, `event` and `timestamp`, and spreads `event.properties` first. `trace_id` is added after that, and only when `event.traceId` is set, so callers can't overwrite it. If the provider is unconfigured it drops the event and logs a one-time warning.
  - `forget(distinctId)`: calls PostHog's `persons/bulk_delete/` management API with `delete_events: true`. It does nothing if the erasure settings are missing.
  - `shutdown()`: flushes and closes the client, bounded by `SHUTDOWN_TIMEOUT_MS` (3000 ms).
- `resetPostHogClient()`: test seam that discards the cached client so the next capture builds a new one.
- `getClient()` (private): lazily creates the `PostHog` client with `flushAt: 20` and `flushInterval: 10_000`.
- `readErasureConfig()` (private): returns `{ apiKey, projectId, apiHost }` only if all three erasure settings are set.

## Relationships
- `./index`: supplies the `AnalyticsEvent` and `AnalyticsProvider` types that this file implements.
- `@infrastructure/observability/config`: `analyticsConfig()` provides `NODE_POSTHOG_API_KEY`, `NODE_POSTHOG_HOST`, `NODE_POSTHOG_PERSONAL_API_KEY`, `NODE_POSTHOG_PROJECT_ID` and `NODE_POSTHOG_API_HOST`.
- `@infrastructure/adapters/logger`: `logger.warn` reports the misconfiguration once.
- `@infrastructure/http/read-capped-body`: `readCappedJson` with `DEFAULT_BODY_CAP_BYTES` reads the erasure response with a size limit.

## Notes
- **Two sets of credentials.** Capture uses the write-only project key and the ingestion host. Erasure needs a separate personal API key with `person:write`, a project id, and a management API host that differs from the ingestion one. Without all three erasure settings, `forget` silently resolves and capture keeps working.
- **No default host.** The host is deliberately explicit, because defaulting it could send data to the wrong region.
- **`forget` failure modes.** It throws on a non-2xx status, on a redirect (`redirect: 'error'`, so a 307 can't forward the user id to an unintended host), on an oversized body, and on a non-empty `deletion_errors`. The timeout is 10 s, so a hung PostHog fails the attempt. The doc comment says the relay then retries.
- **Idempotent erasure.** `persons_found: 0` resolves, so a replayed erasure is harmless.
- **Shutdown race.** `_client` is cleared before the flush resolves, so a `capture()` during shutdown creates a new client. Without the flush, up to 20 buffered events (or 10 s of events) are lost on deploy. The 3 s bound is meant to stay inside the process's shutdown deadline, because the library default of 30 s would outlast it.
- **Warning scope.** `warnedAboutConfiguration` is module-level, so the warning fires once per process.
- **Mutation testing.** The warning log is wrapped in Stryker disable/restore comments.
