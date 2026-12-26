---
source: src/infrastructure/runtime/otel-sdk.ts
source_sha256: 9a70c29071b98b62fe7cf479ebf1747170077a9417b031d020dbc777bbb7c18a
context_sha256: 67bd9512b6f28937228093c4bd7ddbdfb0768e15c29a9f55d547904a64b57a76
generated_at: 2026-12-24T23:46:36.496255+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/otel-sdk.ts

## Purpose
Bootstraps the OpenTelemetry Node SDK (resource, OTLP/HTTP trace export, instrumentations, propagation). It must be imported before `serve` loads express, http, mongoose or redis, because the instrumentation packages patch those modules at `sdk.start()`. Much of the file is privacy hardening: it keeps secrets, personal addresses and untrusted trace context out of spans.

## Key elements
- **`redactUrlSecrets(target)`**: Takes a request target (path plus query) and returns it with sensitive values hidden.
  - Query values for names in `redactionRules.traceUrlSecrets` (`QUERY_SECRETS`) or names that `isSensitiveKey` flags become `REDACTED`.
  - Emails and IPs in other values are replaced by a stand-in.
  - Credential shapes are masked in the path, in names and in values.
  - It returns the input unchanged when nothing needed hiding.
- **`standIn(address)`** (internal): Chooses the replacement for an address from `NODE_LOG_PERSONAL_FIELDS`. `plain` keeps the address, `redact` gives `[REDACTED]`, and `hash` gives `correlationDigest(address)`, which matches the digest the logs show.
- **`redactIncomingUrl`** (internal): Rewrites the `url.path` and `url.query` attributes of incoming server spans, and only when the value changed. It ignores outgoing requests and never writes an absolute-form target's scheme, userinfo or host.
- **`redisCommandOnly(commandName)`**: Returns the command name alone, so Redis spans record no keys or values.
- **`publicEndpointPropagator()`**: Injects `traceparent` on outgoing calls. It never adopts an inbound trace context and never reads `baggage`, so the HTTP span is a root.
- **`trustedIngressPropagator`** (internal): Composite of the W3C trace-context and baggage propagators. It is used behind a trusted ingress (`NODE_TRUSTED_INGRESS`).
- **`linkInboundTrace(span, request)`**: Parses a valid inbound `traceparent` against an empty context and adds it to the span as a link. This keeps the correlation without giving the caller control of the trace.
- **`ADDRESS_ATTRIBUTES`**: Lists the span attributes that hold a caller's IP address, starting with `client.address`. The visible source cuts off there.
- **Imports**: `NodeSDK`, `BatchSpanProcessor` and `NoopSpanProcessor`, `OTLPTraceExporter`, `scrubbingExporter`, `resourceFromAttributes`, and the HTTP, Express, Mongoose and Redis instrumentations. The service name and version come from `package.json`.

## Relationships
- **`./config`**: Supplies `isRelaxedEnvironment`, `loggingConfig` (the `NODE_LOG_PERSONAL_FIELDS` policy) and `tracingConfig`.
- **`../adapters/log-scrub`**: Supplies `isSensitiveKey`, `maskCredentialShapes`, `maskMessage`, `normalizeKey` and `redactionRules`. Spans therefore follow the same redaction rules as logs. `tests/cross-cutting/log-redaction-conformance.test.ts` is a neighbor.
- **`../security/pseudonymise`**: Provides `correlationDigest`, which keeps span and log addresses correlatable.
- **`./span-scrub`**: Provides `scrubbingExporter`, which is imported here.
- **`package.json`**: The source of the service name and version.
- **Tests**: `tests/unit/infrastructure/runtime/otel-sdk.test.ts` and `tests/integration/span-client-address.test.ts`.
- **Other neighbors**: `src/main.ts`, `src/worker.ts`, `src/app.ts`, `src/app/security.ts`, `src/infrastructure/runtime/server-lifecycle.ts` and `scenarios/run-live.ts` are linked in the dependency graph. The visible portion doesn't show how each one interacts with this file.

## Notes
- This file loads first, so it imports config by relative path. Path aliases aren't wired yet at that point.
- Span URL attributes use the bracket-free `REDACTED`, which matches the OTel `url.query` spec. Logs and other attributes use `[REDACTED]`.
- Only four instrumentations are loaded. This avoids the larger `auto-instrumentations-node` bundle.
- `BatchSpanProcessor` and the other processor types come from `@opentelemetry/sdk-trace`, not the `-node` package.
