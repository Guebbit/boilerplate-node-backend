---
source: src/infrastructure/runtime/otel-sdk.ts
source_sha256: 9a70c29071b98b62fe7cf479ebf1747170077a9417b031d020dbc777bbb7c18a
context_sha256: 67bd9512b6f28937228093c4bd7ddbdfb0768e15c29a9f55d547904a64b57a76
generated_at: 2026-12-24T04:24:07.893220+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/otel-sdk.ts

## Purpose
Bootstraps the OpenTelemetry Node SDK for the app. It must be imported before `serve` loads the libraries it instruments (express, http, the models, redis), because the instrumentation packages patch those modules at `sdk.start()`. Anything loaded earlier produces no spans. The file also scrubs spans of secrets and personal data, and sets a safe trace-propagation policy for a publicly reachable API.

## Key elements
- **`NodeSDK` setup**: uses `resourceFromAttributes` (service name and version, taken from `package.json`), a `BatchSpanProcessor` with an OTLP/HTTP trace exporter, and four instrumentations: HTTP, Express, Mongoose and Redis. The exporter is wrapped by `scrubbingExporter` from `span-scrub`.
- **`redactUrlSecrets(target)`** (exported): takes a request target (path plus query) and returns it redacted.
  - It masks credential shapes in the path and in query names and values.
  - It replaces the value of any parameter named in `redactionRules.traceUrlSecrets` or matching a sensitive key with `REDACTED`.
  - It replaces emails and IPs in other values with a stand-in.
  - It returns the input unchanged if nothing needed redacting.
- **`redactIncomingUrl(span, request)`** (internal): for incoming requests only, overwrites the span's `url.path` and `url.query` when redaction changed them. It writes only the path, never an absolute-form target's scheme, userinfo or host.
- **`standIn(address)`** (internal): picks the replacement for an email or IP according to `NODE_LOG_PERSONAL_FIELDS`:
  - `hash` gives the `correlationDigest`, the same digest the logs show.
  - `redact` gives `[REDACTED]`.
  - `plain` gives the address itself.
- **`redisCommandOnly(commandName)`** (exported): returns just the command name, so Redis spans carry no keys or values.
- **`publicEndpointPropagator()`** (exported): injects `traceparent` on outgoing calls but never adopts an inbound one and never reads `baggage`. `extract` returns the context unchanged, so HTTP spans are roots.
- **`trustedIngressPropagator()`** (internal): a W3C trace-context plus baggage composite, used behind a trusted ingress (`NODE_TRUSTED_INGRESS`).
- **`linkInboundTrace(span, request)`** (exported): when an incoming request has a valid `traceparent`, adds it as a span link. This keeps correlation without letting the caller control the trace.
- **`ADDRESS_ATTRIBUTES`**: the span attributes that hold a caller's IP (`client.address`, and a network peer attribute whose name is cut off in the source I was given).

## Relationships
- **`./config`**: supplies `loggingConfig`, `tracingConfig` and `isRelaxedEnvironment`. `loggingConfig().NODE_LOG_PERSONAL_FIELDS` drives the address stand-in.
- **`../adapters/log-scrub`**: shares the log redaction vocabulary (`redactionRules`, `isSensitiveKey`, `normalizeKey`, `maskCredentialShapes`, `maskMessage`), so spans and logs hide the same things.
- **`../security/pseudonymise`**: `correlationDigest` produces the hashed address, so a trace can be correlated with its logs.
- **`./span-scrub`**: provides `scrubbingExporter`, which wraps the exporter.
- **`package.json`**: imported for service name and version.
- **Tests**: `tests/unit/infrastructure/runtime/otel-sdk.test.ts`, `tests/integration/span-client-address.test.ts` and `tests/cross-cutting/log-redaction-conformance.test.ts`.
- **Entrypoints and lifecycle**: `src/main.ts`, `src/worker.ts`, `src/app.ts`, `src/app/security.ts`, `src/infrastructure/runtime/server-lifecycle.ts` and `scenarios/run-live.ts` are graph neighbors. The visible part of the file doesn't show how they use it.

## Notes
- Import order matters. The file uses relative imports because it loads before path aliases are wired.
- Span attributes use the bracketless `REDACTED` marker, which matches the OTel `url.query` convention. Logs and other attributes use `[REDACTED]`.
- Only the four instrumentations the app uses are loaded, not the `auto-instrumentations-node` bundle, which keeps startup cheaper.
- Inbound trace ids are never adopted, to stop callers from grafting onto traces, forcing sampling or filling baggage. This mirrors `WithPublicEndpoint` in the Go SDK.
