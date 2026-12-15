---
source: tests/unit/infrastructure/observability/analytics.test.ts
source_sha256: 812c27e25b2b776b795c85ea9f8ac6826d3d9f27db0546720d1379677cbc5cae
context_sha256: 202dda07b7425d430701a1da7db4ddb2776a9da588605f701092a173a9da90f8
generated_at: 2026-12-14T13:54:14.102507+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/analytics.test.ts

## Purpose
Unit tests for the analytics provider port in `src/infrastructure/observability/analytics/` and its three implementations (Umami, PostHog, none). Because the contract is fire-and-forget and every failure is silent, the tests assert on what a provider actually sends (the wire payload) instead of on return values. The Umami cases also pin a behaviour found against a live umami 3.5.0: events whose `User-Agent` its bot check flags are discarded, yet the response is still `200`.

## Key elements
- **Imports under test:** `resolveAnalyticsProvider`, `resetAnalyticsProvider`, `emitAnalyticsEvent`, `buildAnalyticsBase`, `shutdownAnalytics`, and the types `AnalyticsEvent` and `AnalyticsEventInput`.
- **Mocks:**
  - `posthog-node` is mocked. `PostHog` is a mock class whose instances expose `capture` (`mockCapture`) and `shutdown` (`mockShutdown`).
  - `@infrastructure/adapters/logger` is mocked, with `warn` and `debug` routed to `mockLoggerWarn` and `mockLoggerDebug`.
  - `globalThis.fetch` is replaced in `beforeEach` with a jest mock that resolves `{ ok: true, status: 200 }`.
- **Helpers:**
  - `configureUmami()` and `configurePostHog()` set the env vars that select and configure each provider.
  - `clearAnalyticsEnvironment()` unsets all analytics vars. It sets `NODE_ANALYTICS_REQUIRE_CONSENT` to `'false'` so cases test provider behaviour rather than the consent gate.
  - `settle()` waits one `setImmediate` tick for the fire-and-forget `fetch` chain.
  - `sentRequest()` decodes the single `fetch` call into `{ url, headers, body }`.
  - `JsonPayload` types the Umami body (`type` plus `payload` with `website`, `hostname?`, `url`, `name` and `data`).
- **`describe('resolveAnalyticsProvider')`:**
  - It defaults to `umami`.
  - It selects `umami`, `posthog` or `none` from `NODE_ANALYTICS_PROVIDER`.
  - It memoises the result until `resetAnalyticsProvider()` is called.
  - It throws for an unknown name: `Unknown NODE_ANALYTICS_PROVIDER: "umamii". Allowed: umami, posthog, none.`
- **`describe('the umami provider')`:**
  - It posts to `<host>/api/send` and tolerates a trailing slash on the host.
  - It falls back to `NODE_UMAMI_HOST` when `NODE_UMAMI_INGEST_HOST` is unset.
  - It bounds the request with `AbortSignal.timeout` (greater than 0 and under 60s). This is checked via a spy on the call, because Jest fake timers don't fire it.
  - It sends the website id and the event name.
  - It always sends a non-bot `User-Agent` (`Mozilla/5.0 Umami/${process.version}`), unless the caller supplies a `userAgent`, which is forwarded.
  - It forwards `clientIp` as `X-Forwarded-For`, and omits the header entirely when there is no address.
  - It never sends the account id (`distinctId`) in the body.
  - The visible portion ends partway through a test about the trace id. Further cases (PostHog, consent gate, shutdown) are not shown here.

## Relationships
- Exercises `src/infrastructure/observability/analytics/index.ts` directly through the imports above.
- Uses real event names from `src/modules/account/analytics.ts` (`accountAnalyticsEvents`, such as `USER_SIGNED_UP`, `ACCOUNT_RESTORED` and `USER_LOGGED_OUT`) and `src/modules/notes/analytics.ts` (`notesAnalyticsEvents`, such as `NOTE_PUBLISHED`). The transport is under test, but the events it carries are ones the app can emit.
- Imports `callerAs` and `strangerCaller` from `tests/support/callers.ts`. Their use is not visible in the shown portion.
- Uses `setEnvironment` from `tests/support/environment.ts` (imported as `@tests/environment`) to set and clear the `NODE_*` analytics variables.

## Notes
- `beforeEach` calls `resetAnalyticsProvider()`, clears the environment and mocks, and reinstalls the `fetch` mock. The provider is memoised, so a test that changes env vars must reset first.
- Most cases pass `analyticsConsent: true`. The file default is `NODE_ANALYTICS_REQUIRE_CONSENT='false'`, whereas the real default is `true`. Only the "consent gate" describe block is meant to cover that gate.
- Umami's `fetch` is called synchronously within `emitAnalyticsEvent`, so `sentRequest()` can be read right away. `settle()` is for assertions on what happens after the request.
