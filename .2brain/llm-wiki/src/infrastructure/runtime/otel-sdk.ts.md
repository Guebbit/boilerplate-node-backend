---
source: src/infrastructure/runtime/otel-sdk.ts
source_sha256: 0f5e2e95250151023c62901834c5f530821f3f5015afdb8f71da0686204080a8
context_sha256: 67bd9512b6f28937228093c4bd7ddbdfb0768e15c29a9f55d547904a64b57a76
generated_at: 2026-12-14T08:03:50.628183+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/otel-sdk.ts

## Purpose

Bootstraps the OpenTelemetry Node SDK. It must be imported before `serve` loads express, http, the models and redis, because the instrumentation packages patch those modules at `sdk.start()` time. Much of the file is privacy hardening: it scrubs URLs, Redis statements and caller addresses from spans, and it refuses to adopt trace context from untrusted callers.

## Key elements

- `redactUrlSecrets(target)` (exported): takes a request target (path plus query) and returns it with sensitive data hidden.
  - Values of query parameters listed in `redactionRules.traceUrlSecrets`, or whose name `isSensitiveKey` flags, become `REDACTED`.
  - Emails and IPs in any other value are replaced by a stand-in.
  - Credential shapes are masked in the path, in parameter names and in values.
  - The input is returned unchanged if nothing needed hiding.
- `redactQueryPair` and `splitTarget`: internal helpers for `redactUrlSecrets` and `redactIncomingUrl`.
- `standIn(address)`: replaces an email or IP address according to `NODE_LOG_PERSONAL_FIELDS`.
  - `plain` returns the address itself.
  - `redact` returns `[REDACTED]`.
  - `hash` returns `correlationDigest(address)`, which matches what the log line shows.
- `redactIncomingUrl(span, request)`: for incoming requests only, overwrites the span's `url.path` and `url.query` when they changed. It never writes an absolute-form target's scheme, userinfo or host.
- `redisCommandOnly(commandName)` (exported): returns only the command name, so a Redis span's statement carries no keys or values.
- `publicEndpointPropagator()` (exported): injects `traceparent` but never adopts an inbound trace context and never reads `baggage`. `extract` returns the context unchanged, so the HTTP span is a root. This is modelled on Go's `WithPublicEndpoint`.
- `trustedIngressPropagator()`: the standard W3C trace-context plus baggage composite, used behind a trusted ingress (`NODE_TRUSTED_INGRESS`).
- `linkInboundTrace(span, request)` (exported): parses a valid inbound `traceparent` against an empty `ROOT_CONTEXT` and attaches it as a span link. The caller's trace id is correlated without controlling this trace.
- `ADDRESS_ATTRIBUTES`: the span attributes that hold a caller's IP (`client.address`, `network.peer.address`, …). The listing is cut off after these.
- Imports also include `NodeSDK`, `BatchSpanProcessor`, `NoopSpanProcessor`, `OTLPTraceExporter` (OTLP over HTTP/protobuf), `resourceFromAttributes`, `parseKeyPairsIntoRecord`, and the HTTP, Express, Mongoose and Redis instrumentations. The visible part of the file shows no use of them beyond the imports.

## Relationships

- `./config`: supplies `loggingConfig`, `tracingConfig` and `isRelaxedEnvironment`. `loggingConfig().NODE_LOG_PERSONAL_FIELDS` drives the address stand-in.
- `../adapters/log-scrub`: supplies `redactionRules`, `isSensitiveKey`, `maskCredentialShapes`, `maskMessage` and `normalizeKey`, so span scrubbing uses the same rules as log redaction. `tests/cross-cutting/log-redaction-conformance.test.ts` is a related test.
- `../security/pseudonymise`: supplies `correlationDigest`, so a span's hashed address matches the log's.
- `./span-scrub`: supplies `scrubbingExporter`, which is imported here.
- `package.json`: imported for `packageJson`, most likely for the service version.
- Tests: `tests/unit/infrastructure/runtime/otel-sdk.test.ts` and `tests/integration/span-client-address.test.ts`.
- Other neighbors (`src/main.ts`, `src/worker.ts`, `src/app.ts`, `src/app/security.ts`, `src/infrastructure/runtime/server-lifecycle.ts`, `scenarios/run-live.ts`): related through the dependency graph. The visible part of the file doesn't show how they interact with it.

## Notes

- Imports in this file are relative, not path aliases, because it loads before alias resolution is wired.
- Spans use the unbracketed `REDACTED` marker for URL attributes, as the OTel `url.query` spec does. Every other attribute and every log uses `[REDACTED]`.
- `@opentelemetry/sdk-trace` is used instead of `sdk-trace-node`, which now only re-exports it.
- Only four instrumentations are loaded (HTTP, Express, Mongoose, Redis) rather than the `auto-instrumentations-node` bundle, to keep startup cheaper.
- Query values are decoded with `URLSearchParams` before inspection, so `ada%40example.com` is recognised as an email. Names are kept as sent unless they contain a credential shape.
