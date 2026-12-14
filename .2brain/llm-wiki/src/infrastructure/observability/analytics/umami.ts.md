---
source: src/infrastructure/observability/analytics/umami.ts
source_sha256: 5b1ebbb3a0061829fe4d81a1d9b44dec75b456101705a411adcefaa70255fc78
context_sha256: 8669642fc28e0e8d9d7aa1504ba888269f5441e3e601a3167f838f7b46412be5
generated_at: 2026-12-14T07:57:00.880631+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/analytics/umami.ts

## Purpose
Default analytics provider that sends server-side events to a self-hosted Umami instance. It posts the same payload the browser tracking script sends to `/api/send`, so backend and frontend events for a shared funnel land in the same Umami database. No server SDK is needed, only an HTTP `fetch`.

## Key elements
- **`umamiAnalyticsProvider`**: the exported `AnalyticsProvider` implementation (`name: 'umami'`).
  - `configured()`: true only if both a host and a website id are present. It uses the same check as `capture`.
  - `capture(event)`: fire-and-forget `POST {host}/api/send`. It is not awaited and has a 2000 ms abort timeout (`SEND_TIMEOUT_MS`).
    - Payload: `type: 'event'`, `website`, optional `hostname` (port stripped), `url: /server/<event>`, `name`, and `data`.
    - Headers: `User-Agent` is `event.userAgent` or the fallback `SERVER_USER_AGENT`. `X-Forwarded-For` is set from `event.clientIp` when present.
  - `forget()` and `shutdown()`: no-ops that resolve immediately.
- **`readConfig()`**: reads `analyticsConfig()` on every call without caching. The host is `NODE_UMAMI_INGEST_HOST`, falling back to `NODE_UMAMI_HOST`. The website id is `NODE_UMAMI_WEBSITE_ID`. Trailing slashes are trimmed. It returns `undefined` if either value is missing.
- **`buildEventData(event)`**: spreads `event.properties`, then adds `trace_id` from `traceId`. The `distinctId` is deliberately not sent.
- **`stripPort(host)`**: removes the port from a `Host` value, handling IPv6 literals. Umami returns 400 for a hostname that carries a port.
- **`SERVER_USER_AGENT`**: `Mozilla/5.0 Umami/<node version>`, used when an event has no browser user-agent.

## Relationships
- Implements `AnalyticsProvider` and consumes `AnalyticsEvent`, both imported as types from `./index`. The registry there memoises the provider.
- Reads its settings (`NODE_UMAMI_INGEST_HOST`, `NODE_UMAMI_HOST`, `NODE_UMAMI_WEBSITE_ID`) through `analyticsConfig()` from `@infrastructure/observability/config`.
- Uses `logger` from `@infrastructure/adapters/logger`:
  - `warn` once for missing configuration.
  - `warn` when Umami returns a non-OK response.
  - `debug` when delivery fails.

## Notes
- **Silent bot filtering:** Umami drops events whose user-agent looks like a bot, such as `node`, `curl`, or anything containing `api` or `server`, and still returns `200`. The `Umami/` token in the fallback user-agent avoids this. A bare `Mozilla/5.0` is flagged.
- **Two host settings:** `NODE_UMAMI_HOST` is the public origin used by browsers and may not be reachable from inside the network. `NODE_UMAMI_INGEST_HOST` is the address the server dials.
- **Misconfiguration:** the "unset configuration" warning fires only once per process (`warnedAboutConfiguration`). Events are then discarded until both host and website id are set, or the provider is switched to `none`.
- **No account id:** Umami cannot join on user ids and keeps events until they are deleted by hand, so `distinctId` is never sent. This is why `forget()` has nothing to do.
- **Errors:** delivery failures are logged at debug level and never rethrown. A non-OK response logs a warning, and a 400 usually means the website id does not exist on that instance.
- **Shutdown:** in-flight requests are not awaited on `shutdown()`, so pending events can be lost at exit.
- **Timestamps:** none are sent. Umami stamps ingest time.
- `// Stryker disable` comments exclude the logging calls from mutation testing.
