---
source: src/infrastructure/observability/analytics/umami.ts
source_sha256: 5b1ebbb3a0061829fe4d81a1d9b44dec75b456101705a411adcefaa70255fc78
context_sha256: 8669642fc28e0e8d9d7aa1504ba888269f5441e3e601a3167f838f7b46412be5
generated_at: 2026-12-14T10:48:22.804298+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/analytics/umami.ts

## Purpose
Default analytics provider backed by self-hosted Umami. It lets the backend send events to the same Umami database the paired frontend's tracking script writes to, by POSTing the same payload shape to Umami's `/api/send` endpoint over plain HTTP. No server SDK is needed.

## Key elements
- **`umamiAnalyticsProvider`** (export): the `AnalyticsProvider` implementation, named `'umami'`.
  - `configured()`: returns true only if both a host and a website id are set. It uses the same check as `capture`.
  - `capture(event)`: fire-and-forget `fetch` POST of `{ type: 'event', payload }` to `<host>/api/send`. It is not awaited and has a 2000 ms timeout (`SEND_TIMEOUT_MS`).
    - The payload contains `website`, an optional `hostname` (port stripped), `url` (`/server/<event>`), `name`, and `data`.
    - If the config is missing, it logs a single warning and drops the event.
    - A non-OK response logs a warning with the status and event name. A network failure logs at debug level only.
  - `forget()` and `shutdown()`: both are no-ops that resolve immediately.
- **`readConfig()`**: reads the config on every call. The host is `NODE_UMAMI_INGEST_HOST`, falling back to `NODE_UMAMI_HOST`, and the website id is `NODE_UMAMI_WEBSITE_ID`. It strips trailing slashes from the host and returns `undefined` if either value is missing.
- **`buildEventData(event)`**: spreads `event.properties`, then adds `trace_id` from `event.traceId` if present, so a caller property cannot overwrite it.
- **`stripPort(host)`**: removes the port from a `Host` header, with IPv6 literal handling. Umami rejects hostnames that include a port.
- **`SERVER_USER_AGENT`**: `Mozilla/5.0 Umami/<node version>`. It is used when `event.userAgent` is absent.

## Relationships
- Implements the `AnalyticsProvider` contract and consumes the `AnalyticsEvent` type from `./index` (type-only import). The registry there memoises the provider.
- Calls `analyticsConfig()` from `@infrastructure/observability/config` for `NODE_UMAMI_*` settings.
- Uses `logger` from `@infrastructure/adapters/logger` for `warn` and `debug` output.

## Notes
- **Bot filter:** Umami drops events with bot-like user-agents (`node`, `curl`, or anything containing `api` or `server`) while still returning `200`. This is why the `Umami/` token in the default user-agent matters. It was verified against umami 3.5.0.
- **Two hosts:** `NODE_UMAMI_HOST` is the public origin for browsers and may not be reachable from inside the network. `NODE_UMAMI_INGEST_HOST` is the address the server dials.
- **No user id:** `distinctId` is deliberately not sent. Umami can't join on user ids and retains events until they are deleted by hand, so an account id there would outlive the account. `forget()` is therefore a no-op.
- **`X-Forwarded-For`:** it is set from `event.clientIp` so server events are attributed to the same visitor as the browser's events.
- **Timestamps:** none is sent, so Umami stamps ingest time.
- **Shutdown:** in-flight requests are deliberately not awaited, so analytics never holds up shutdown.
- **Warning flag:** the misconfiguration warning is guarded by a module-level flag, so it appears once per process.
