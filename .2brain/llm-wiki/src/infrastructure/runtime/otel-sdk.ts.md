---
source: src/infrastructure/runtime/otel-sdk.ts
source_sha256: 08a178451030aa0b8f75e503d4cdc60f9d64cab8ec4281c26d02996fcb454b91
context_sha256: 6d03a3c0daad8cfb8a4ab12fa95989b9efb065294d8e2e06aa6172adda0ec75f
generated_at: 2026-12-29T06:11:57.894202+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/otel-sdk.ts

## Purpose
Bootstraps the OpenTelemetry Node SDK for the app. It must be imported before `serve` loads the libraries it instruments (express, http, the models, redis), because the instrumentation packages patch those modules when `sdk.start()` runs. The file also holds the privacy and security logic for spans: URL redaction, trace-context handling for a public API, and IP pseudonymisation.

## Key elements
- **`redactUrlSecrets(target)`** (exported): takes a request target (path plus query) and returns it redacted.
  - It replaces the value of any query parameter named in `redactionRules.traceUrlSecrets` or matching a sensitive key with `REDACTED`.
  - It masks credential shapes in the path, in names and in values.
  - It replaces emails and IPs in values with stand-ins. When `NODE_LOG_PERSONAL_FIELDS` is `redact`, it uses `REDACTED` instead.
  - It returns the input unchanged when nothing needs hiding.
- **`redactQueryPair` and `splitTarget`** (internal): redact one query pair, and split a target into path and query. `splitTarget` strips any absolute-form origin.
- **`redactIncomingUrl`** (internal): rewrites `url.path` and `url.query` on incoming server spans, and only when the value changed. Outgoing requests are ignored.
- **`redisCommandOnly(commandName)`** (exported): returns just the Redis command name, so a span's statement never includes keys or values.
- **`publicEndpointPropagator()`** (exported): injects `traceparent` but never adopts an inbound one. Its `extract` returns the context unchanged, and it never reads `baggage`.
- **`trustedIngressPropagator`** (internal): a composite of W3C trace context and baggage. It is used behind a trusted ingress (`NODE_TRUSTED_INGRESS`).
- **`linkInboundTrace(span, request)`** (exported): parses a valid inbound `traceparent` against `ROOT_CONTEXT` and adds it as a span link rather than a parent.
- **`pseudonymiseAddresses`** (internal): applies `personalFieldStandIn` to `client.address` and `network.peer.address` (`ADDRESS_ATTRIBUTES`) unless `NODE_LOG_PERSONAL_FIELDS` is `plain`. It refers to a `stampClientAddress` step that replaces `client.address` with the address Express resolves.
- **Imports** (the visible part of the file): `NodeSDK`, `BatchSpanProcessor`, `NoopSpanProcessor`, `OTLPTraceExporter` (HTTP/protobuf), `scrubbingExporter`, `resourceFromAttributes`, and the HTTP, Express, Mongoose and Redis instrumentations. The part of the file that assembles and starts the SDK is not shown here.

## Relationships
- **`./config`**: supplies `isRelaxedEnvironment`, `loggingConfig` and `tracingConfig`. `loggingConfig().NODE_LOG_PERSONAL_FIELDS` drives the address and query handling.
- **`../adapters/log-scrub`**: supplies `isSensitiveKey`, `maskCredentialShapes`, `maskMessage`, `normalizeKey`, `personalFieldStandIn` and `redactionRules`. Spans therefore redact the same way logs do, so traces and logs correlate. `tests/cross-cutting/log-redaction-conformance.test.ts` is a likely check on this, but its content is not visible.
- **`./span-scrub`**: supplies `scrubbingExporter`, which is imported for exporting spans.
- **`package.json`**: imported as `packageJson`, presumably for the service version attribute.
- **`tests/unit/infrastructure/runtime/otel-sdk.test.ts`** and **`tests/integration/span-client-address.test.ts`**: test files for this module and for the span client address.
- **`src/main.ts`, `src/worker.ts`, `src/app.ts`, `src/app/security.ts`, `src/infrastructure/runtime/server-lifecycle.ts`**: graph neighbors. The visible portion does not show how they interact with this file.

## Notes
- The import order matters: import this module first, or the instrumented libraries produce no spans.
- It uses a relative import for `./config`, because this file loads before path aliases are wired.
- URL attributes use `REDACTED` without brackets, following the OTel `url.query` convention. Logs keep `[REDACTED]`.
- Inbound trace IDs are deliberately not adopted as parents. This stops callers from grafting requests onto other traces, forcing sampling, or injecting baggage.
- `client.address` is read back off the span instead of being recomputed. The instrumentation derives it from caller-controlled headers, so it is later overwritten with Express's resolved address.
- Only four instrumentations are loaded (HTTP, Express, Mongoose, Redis), not the `auto-instrumentations-node` bundle, to keep startup cost lower.
