---
source: src/infrastructure/observability/analytics/umami.ts
source_sha256: 3a1e57267b442bfbcf6e57d248a82217d7e684b386abd32d10b10c690d9b7705
context_sha256: 8669642fc28e0e8d9d7aa1504ba888269f5441e3e601a3167f838f7b46412be5
generated_at: 2026-12-29T06:09:18.957007+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/analytics/umami.ts

## Purpose
Umami implementation of the analytics provider port, and the default provider. It sends server-side events to the self-hosted Umami instance over plain HTTP, using the same `/api/send` payload the browser tracking script posts. Backend events then land in the same database as the paired frontend's funnels, with no server SDK.

## Key elements
- `umamiAnalyticsProvider`: the exported `AnalyticsProvider` with `name: 'umami'`. It has four methods:
  - `configured()`: returns true only when both a host and a website id are present. Health reporting therefore matches what `capture` acts on.
  - `capture(event)`: sends a fire-and-forget `POST` to `<host>/api/send`. It returns before the request completes.
  - `forget()`: resolves immediately as a no-op, because the account id is never sent to Umami.
  - `shutdown()`: resolves immediately as a no-op. It deliberately does not await in-flight requests, so analytics can't hold up shutdown.
- `readConfig()`: reads `analyticsConfig()` on every call, with no caching. It uses `NODE_UMAMI_INGEST_HOST` and falls back to `NODE_UMAMI_HOST`. It also requires `NODE_UMAMI_WEBSITE_ID` and strips trailing slashes from the host. It returns `undefined` if either value is missing.
- `buildEventData(event)`: spreads `event.properties`, then adds `trace_id` when `traceId` is set. `distinctId` is deliberately not sent.
- `stripPort(host)`: removes the port from a `hostname` value, with IPv6 literal handling. Umami returns 400 for hostnames with a port.
- `SERVER_USER_AGENT`: `Mozilla/5.0 Umami/<node version>`. It is the fallback when `event.userAgent` is absent.
- `SEND_TIMEOUT_MS`: 2000 ms abort timeout per request.

## Relationships
- `./index`: the source of the `AnalyticsEvent` and `AnalyticsProvider` types. This file implements that contract.
- `@infrastructure/observability/config`: `analyticsConfig()` supplies `NODE_UMAMI_INGEST_HOST`, `NODE_UMAMI_HOST` and `NODE_UMAMI_WEBSITE_ID`.
- `@infrastructure/adapters/logger`: used for a one-time `warn` when the provider is unconfigured, a `warn` when Umami rejects an event, and a `debug` when delivery fails.
- The comments say the provider registry memoises the provider instance. That is why config is not cached here.

## Notes
- **Bot filtering:** Umami silently drops events from bot-flagged user-agents (such as `node`, `curl`, or anything containing `api` or `server`) while still returning `200`. The fallback user-agent contains the `Umami/` token to pass that check.
- **Request payload:**
  - `url` is `/server/<event>` and `name` is the event name.
  - `hostname` is sent only when the event has one.
  - No timestamp is sent, so Umami stamps ingest time.
  - `X-Forwarded-For` is set from `clientIp` when present, so the event is attributed to the same visitor as the browser events.
- **Redirects:** `redirect: 'error'` makes any redirect fail, so the visitor's IP is never forwarded to a host nobody configured.
- **Error handling:** Failures never throw.
  - A non-OK response logs a `warn`.
  - A network error or timeout logs only at `debug`, to avoid noise when the Umami container isn't running.
- **Missing config:** `capture` warns once (a module-level flag) and then discards events silently. The warning suggests setting `NODE_ANALYTICS_PROVIDER=none` as the alternative.
- **Two hosts:** the ingest host may differ from the public host. For example, `localhost:3080` in compose means the API container itself, which is why `NODE_UMAMI_INGEST_HOST` exists.
- **Privacy:** `distinctId` is omitted because Umami can't join on a user id and keeps events until they are manually deleted. The file notes that PostHog keeps `distinctId`.
- **Mutation testing:** the `// Stryker disable` comments around the log calls exclude them from mutation testing.
