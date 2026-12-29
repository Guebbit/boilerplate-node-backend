---
source: src/infrastructure/runtime/otel-sdk.ts
source_sha256: 08a178451030aa0b8f75e503d4cdc60f9d64cab8ec4281c26d02996fcb454b91
context_sha256: 6d03a3c0daad8cfb8a4ab12fa95989b9efb065294d8e2e06aa6172adda0ec75f
generated_at: 2026-12-29T05:23:01.511112+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/otel-sdk.ts

## Purpose
Bootstraps the OpenTelemetry Node SDK. It must be imported before `serve` loads the libraries it instruments (express, http, the models, redis), because the instrumentation packages patch those modules at `sdk.start()`. Anything loaded earlier produces no spans. The file also holds the privacy and security logic for spans: URL redaction, a public-endpoint propagator, inbound-trace linking, and IP pseudonymisation.

## Key elements
- **`redactUrlSecrets(target)`** (exported) redacts a request target (path plus query):
  - It hides values of query params named in `redactionRules.traceUrlSecrets` (`QUERY_SECRETS`) and of any name that `isSensitiveKey` flags.
  - Emails and IPs in other values get the log's stand-in. When `NODE_LOG_PERSONAL_FIELDS` is `redact`, they become `REDACTED`.
  - Credential shapes are masked in the path, in names and in values.
  - It returns the input unchanged if nothing matched.
- **`URL_REDACTED`** is the bracket-free `REDACTED` marker that follows the OTel `url.query` convention. Logs keep `[REDACTED]`.
- **`redactQueryPair` / `splitTarget` / `redactIncomingUrl`** are internal helpers. `redactIncomingUrl` rewrites an incoming span's `url.path` and `url.query` only when they changed. It strips any absolute-form origin or userinfo, and it leaves outgoing requests alone.
- **`redisCommandOnly(commandName)`** (exported) returns only the Redis command name, so spans never record keys or values, such as a rate-limit key that carries an address.
- **`publicEndpointPropagator()`** (exported) injects `traceparent` on outgoing calls but never adopts an inbound context and never reads `baggage`. Its `extract` returns the context unchanged, so the HTTP span is a root. This is the same idea as Go's `WithPublicEndpoint`.
- **`trustedIngressPropagator`** (internal) is the standard W3C trace-context plus baggage `CompositePropagator`. It is used behind a trusted ingress (`NODE_TRUSTED_INGRESS`).
- **`linkInboundTrace(span, request)`** (exported) parses a valid inbound `traceparent` against `ROOT_CONTEXT` and adds it as a span link. This keeps correlation without giving the caller control of the trace.
- **`pseudonymiseAddresses`** (internal) applies `personalFieldStandIn` to `client.address` and `network.peer.address` (`ADDRESS_ATTRIBUTES`) unless `NODE_LOG_PERSONAL_FIELDS` is `plain`. It reads the value back off the span instead of recomputing it.
- **Imports set up the SDK:** `NodeSDK`, `BatchSpanProcessor`, `NoopSpanProcessor`, `OTLPTraceExporter` (OTLP over HTTP/protobuf), `resourceFromAttributes`, service name and version attributes, and `scrubbingExporter`. They also include `parseKeyPairsIntoRecord` for OTLP headers, the `package.json` metadata, and instrumentations for HTTP, Express, Mongoose and Redis only. These are not the full auto-instrumentations bundle, which keeps startup cost lower.

The visible portion also imports `NextFunction`, `Request` and `Response` from express, and a `stampClientAddress` function is referenced. That code is not shown here.

## Relationships
- **`./config`** supplies `loggingConfig`, `tracingConfig` and `isRelaxedEnvironment`.
- **`../adapters/log-scrub`** supplies `isSensitiveKey`, `maskCredentialShapes`, `maskMessage`, `normalizeKey`, `personalFieldStandIn` and `redactionRules`. Reusing them keeps spans and logs showing the same redactions so traces and logs correlate.
- **`./span-scrub`** supplies `scrubbingExporter`.
- **`package.json`** is imported for service metadata.
- **`src/main.ts`, `src/worker.ts`, `src/app.ts`, `src/app/security.ts` and `server-lifecycle.ts`** are graph neighbors. Their exact interactions are not visible in the shown portion.
- **Tests:** `tests/unit/infrastructure/runtime/otel-sdk.test.ts`, `tests/integration/span-client-address.test.ts` and `tests/cross-cutting/log-redaction-conformance.test.ts`.

## Notes
- **Import order matters.** The SDK must start before instrumented libraries load. For that reason this file uses relative imports rather than path aliases.
- **The public propagator is a deliberate defence.** A caller-chosen trace id could graft requests onto another trace, force sampling with a `-01` flag, or fill baggage, so inbound ids become span links instead.
- **`client.address` can be spoofed.** The instrumentation derives it from `Forwarded` / `X-Forwarded-For` / the socket, which trusts the caller's header. The file's comments say `stampClientAddress` later replaces it with the address Express resolves.
- The documentation reference is `docs/operate/opentelemetry.md`.
