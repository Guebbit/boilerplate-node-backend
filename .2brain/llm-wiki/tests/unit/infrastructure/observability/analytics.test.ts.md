---
source: tests/unit/infrastructure/observability/analytics.test.ts
source_sha256: 29e78dbd82d0ba1b9155d90f4aedd01e14170a83f2f90a7d30c022508596de73
context_sha256: 501e3cc4ec15a1fb82b30172b21584e87709c7ae5f4a5248f0dfcbc3d6d71c05
generated_at: 2026-12-14T09:10:49.010524+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/analytics.test.ts

## Purpose
Unit tests for the analytics provider port in `src/infrastructure/observability/analytics/` and its three implementations (umami, posthog, none). The module's contract is fire-and-forget, so failures are silent to the ~21 controllers that emit through it. The tests therefore assert on what a provider puts on the wire (the `fetch` request or the PostHog `capture` call), not on return values. Several Umami cases pin behaviour discovered against a live umami 3.5.0, notably that events from a bot-flagged `User-Agent` are discarded while the response is still `200`.

## Key elements
- **Mocks**
  - `posthog-node` is mocked: `PostHog` is a `jest.fn` returning `{ capture: mockCapture, shutdown: mockShutdown }`.
  - `@infrastructure/adapters/logger` is mocked with `mockLoggerWarn` and `mockLoggerDebug`.
  - `globalThis.fetch` is replaced in `beforeEach` with a mock that resolves `{ ok: true, status: 200 }`.
- **Helpers**
  - `configureUmami()` sets the provider, ingest host and website ID.
  - `configurePostHog()` sets the provider, API key and host.
  - `clearAnalyticsEnvironment()` unsets every analytics variable and sets `NODE_ANALYTICS_REQUIRE_CONSENT` to `'false'`.
  - `settle()` waits one `setImmediate` tick so the fire-and-forget chain can finish.
  - `sentRequest()` decodes the first `fetch` call into `{ url, headers, body }`, typed by `JsonPayload`.
- **`describe('resolveAnalyticsProvider')`**
  - Defaults to `umami`.
  - Selects `umami`, `posthog` or `none` from `NODE_ANALYTICS_PROVIDER`.
  - Memoises the result until `resetAnalyticsProvider()` is called.
  - Throws `Unknown NODE_ANALYTICS_PROVIDER: "umamii". Allowed: umami, posthog, none.` for an unknown name.
- **`describe('the umami provider')`** covers:
  - Posting to `<ingest host>/api/send`.
  - A bounded request, checked by spying on `AbortSignal.timeout` (0 < ms < 60000) and confirming `init.signal` is its result.
  - Tolerating a trailing slash on the host.
  - Falling back to `NODE_UMAMI_HOST` when no ingest host is set.
  - Sending the website ID, `type: 'event'` and the event name (`note_published`).
  - Always sending a non-bot `User-Agent` (`Mozilla/5.0 Umami/${process.version}`) unless the caller supplies one.
  - Forwarding `X-Forwarded-For` from `clientIp`, and omitting the header entirely when there is no address.
  - Never sending the account ID (`distinctId`) in the body or as `user_id`.
  - Carrying the trace ID, and omitting the key when the request is untraced.
- Imported under test: `resolveAnalyticsProvider`, `resetAnalyticsProvider`, `emitAnalyticsEvent`, `buildAnalyticsBase`, `shutdownAnalytics`, and the `AnalyticsEvent` and `AnalyticsEventInput` types. The visible part of the file also contains a "consent gate" describe block, referenced in a comment but not shown here.

## Relationships
- `src/infrastructure/observability/analytics/index.ts` is the module under test, and every exported function above comes from it.
- `src/modules/notes/analytics.ts` supplies `notesAnalyticsEvents`, whose `NOTE_PUBLISHED` entry is used as the event name in the test payloads. This keeps the transport tests on an event the app can actually emit.
- `tests/support/callers.ts` provides `callerAs` and `strangerCaller`, which are imported.
- `tests/support/environment.ts` provides `setEnvironment`, imported via the `@tests/environment` alias. All env configuration in this file goes through it.

## Notes
- `beforeEach` calls `resetAnalyticsProvider()`, clears the analytics environment and runs `jest.clearAllMocks()`. It then installs a fresh `fetch` mock, so cases start with no provider state or env left over.
- `NODE_ANALYTICS_REQUIRE_CONSENT` is set to `'false'`, not deleted, because the real default is `true`. Only the "consent gate" block is meant to test the gate itself.
- Fake timers cannot be used for the request timeout because they don't fire `AbortSignal.timeout` (probed on Jest 30 / Node 24). The test instead reads the bound off a pass-through spy.
- Because `capture()` returns before its request completes, assertions on provider side effects that happen after the request need `await settle()`.
- The `posthog-node` mock is reached through `require` with an ESLint disable comment, because it is taken from jest's module registry rather than imported.
