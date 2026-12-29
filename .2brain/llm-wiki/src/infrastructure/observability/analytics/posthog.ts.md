---
source: src/infrastructure/observability/analytics/posthog.ts
source_sha256: 6579440c784b98afb97e9b53a94444b1ffd56cab0e284bbd7881435a6c1498bc
context_sha256: 0432d0bf1489737413e94f76d26591af01152b84ff4a847f795d901e0edc987e
generated_at: 2026-12-29T06:09:08.200560+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/analytics/posthog.ts

## Purpose
PostHog implementation of the `AnalyticsProvider` port. It is the alternative to the default `umami` provider, for identity-shaped funnels, because PostHog stitches a user's timeline by `distinct_id`. It is selected with `NODE_ANALYTICS_PROVIDER=posthog` and needs `NODE_POSTHOG_API_KEY` and `NODE_POSTHOG_HOST`. The hosted dependency is why it isn't the default.

## Key elements
- `posthogAnalyticsProvider`: the exported `AnalyticsProvider` (`name: 'posthog'`) with four methods:
  - `configured()`: true only when both the API key and the host are set.
  - `capture(event)`: enqueues the event on the PostHog client without blocking. It sends `distinctId`, `event` and `timestamp`. It spreads `event.properties` first, then adds `trace_id` when `traceId` is present, so callers can't overwrite it. If the provider isn't configured, it logs one warning and discards the event.
  - `forget(distinctId)`: GDPR-style erasure. It POSTs to `{apiHost}/api/projects/{projectId}/persons/bulk_delete/` with `delete_events: true`. It uses a personal API key with `person:write` scope, a 10s timeout (`FORGET_TIMEOUT_MS`) and `redirect: 'error'`. It resolves as a no-op if any of the three erasure settings is missing.
  - `shutdown()`: flushes and closes the client, bounded by `SHUTDOWN_TIMEOUT_MS` (3s).
- `resetPostHogClient()`: test seam that drops the cached client so the next capture builds a new one.
- `getClient()` (private): lazily creates the shared `PostHog` client with `flushAt: 20` and `flushInterval: 10_000`.
- `readErasureConfig()` (private): returns `{ apiKey, projectId, apiHost }` from `NODE_POSTHOG_PERSONAL_API_KEY`, `NODE_POSTHOG_PROJECT_ID` and `NODE_POSTHOG_API_HOST`, or `undefined` if any is unset.

## Relationships
- `./index`: supplies the `AnalyticsEvent` and `AnalyticsProvider` types that this file implements.
- `@infrastructure/observability/config`: `analyticsConfig()` is the source of all `NODE_POSTHOG_*` settings. It is read on each call, not cached.
- `@infrastructure/adapters/logger`: `logger.warn` reports the one-time "unset credentials" warning.
- `@infrastructure/http/read-capped-body`: `readCappedJson` and `DEFAULT_BODY_CAP_BYTES` read the `forget` response body with a size cap.

## Notes
- The host is required rather than defaulted because PostHog can be self-hosted, EU cloud or US cloud. A default could send data to the wrong region.
- Erasure uses separate settings from capture. It needs a personal API key (not the `phc_` project key) and a management API host that may differ from the ingestion host.
- `forget` throws on a non-2xx response, a redirect, a body over the cap, or a non-empty `deletion_errors`. A replayed erasure with `persons_found: 0` still resolves, so retries are safe. The timeout also makes a hung PostHog fail the attempt so the relay can retry.
- `shutdown()` clears `_client` before the flush finishes. A `capture()` that races the shutdown therefore builds a fresh client instead of enqueueing onto the closing one.
- The shutdown timeout is deliberately shorter than the library default (30s), so it stays inside the process's own shutdown deadline. Otherwise a forced exit would skip the trace flush that runs afterwards.
- Without `shutdown()`, up to 20 buffered events (or 10s of events) would be lost on each deploy.
- The warning in `capture` is emitted once per process and is wrapped in `Stryker disable/restore` comments, which exclude it from mutation testing.
