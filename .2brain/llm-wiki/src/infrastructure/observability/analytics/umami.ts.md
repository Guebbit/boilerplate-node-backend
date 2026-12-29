---
source: src/infrastructure/observability/analytics/umami.ts
source_sha256: 3a1e57267b442bfbcf6e57d248a82217d7e684b386abd32d10b10c690d9b7705
context_sha256: 8669642fc28e0e8d9d7aa1504ba888269f5441e3e601a3167f838f7b46412be5
generated_at: 2026-12-29T05:20:59.466448+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/analytics/umami.ts

## Purpose
Umami implementation of the analytics provider port, and the default provider. It sends server-side events to the self-hosted Umami instance over plain HTTP, using the same `/api/send` payload the browser tracking script posts. Backend events then land in the same database as the frontend funnels, with no server SDK.

## Key elements
- **`umamiAnalyticsProvider`**: the exported `AnalyticsProvider` with `name: 'umami'`.
  - `configured()`: true only if both a host and a website id resolve, using the same check as `capture`.
  - `capture(event)`: sends a fire-and-forget `POST {host}/api/send` and returns before the request completes. If config is missing, it logs one warning and discards the event.
  - `forget()`: a no-op that resolves immediately, because the account id is never sent to Umami.
  - `shutdown()`: a no-op that resolves immediately. In-flight requests are deliberately not awaited, so analytics never holds up shutdown.
- **`readConfig()`**: reads `analyticsConfig()` on every call. The host is `NODE_UMAMI_INGEST_HOST`, falling back to `NODE_UMAMI_HOST`. The website id is `NODE_UMAMI_WEBSITE_ID`. Trailing slashes are stripped from the host. It returns `undefined` if either value is missing.
- **`buildEventData(event)`**: builds the `data` map from `event.properties` plus `trace_id` (from `traceId`). `trace_id` comes last, so a caller property can't overwrite it. `distinctId` is intentionally left out.
- **`stripPort(host)`**: removes the port from a hostname, including IPv6 literals in brackets. Umami returns 400 for hostnames with a port.
- **`SERVER_USER_AGENT`**: `Mozilla/5.0 Umami/<node version>`, the fallback User-Agent when the event has none.
- **`SEND_TIMEOUT_MS`**: 2000 ms abort timeout per request.

## Relationships
- **`./index`**: supplies the `AnalyticsEvent` and `AnalyticsProvider` types this file implements. Its registry memoises the provider, which is why `readConfig` doesn't cache.
- **`@infrastructure/observability/config`**: `analyticsConfig()` provides `NODE_UMAMI_INGEST_HOST`, `NODE_UMAMI_HOST` and `NODE_UMAMI_WEBSITE_ID`.
- **`@infrastructure/adapters/logger`**: used to warn once about missing config, warn when Umami rejects an event (non-OK response), and log delivery failures at debug level.

## Notes
- **User-Agent:** Umami silently drops events (still returning `200`) when its bot check flags the User-Agent, for example `node`, `curl`, or anything containing `api` or `server`. The default UA includes the `Umami/` token to pass that check. `event.userAgent` overrides it when present.
- **Request details:**
  - `event.clientIp`, if present, is sent as `X-Forwarded-For` so the event is attributed to the same visitor as the browser events.
  - `redirect: 'error'` stops the visitor's address following a redirect to an unchosen host.
  - No timestamp is sent, so Umami stamps ingest time.
- **Payload shape:** the event name is sent as the `name`, and `url` is `/server/<event>`. `hostname` is included only when the event provides one.
- **Privacy:** the account id (`distinctId`) is never sent. Umami keys visitors on a hash of IP and user-agent and keeps events until they are deleted by hand, so an id there would outlive the account. The file notes that PostHog keeps `distinctId`.
- **Two hosts:** the ingest host is the address the server dials. `NODE_UMAMI_HOST` is the public origin the browser loads the script from, which may be unreachable from inside the network.
- **Error handling:**
  - Non-OK responses log a warning. A 400 usually means the website id doesn't exist on that Umami instance.
  - Network errors are logged at debug level only, so running without the analytics container doesn't produce a warning per request.
  - The unset-config warning fires once per process (`warnedAboutConfiguration`).
- `// Stryker disable` comments around the logger calls exclude them from mutation testing.
