---
source: src/infrastructure/runtime/otel-sdk.ts
source_sha256: 0f5e2e95250151023c62901834c5f530821f3f5015afdb8f71da0686204080a8
context_sha256: 67bd9512b6f28937228093c4bd7ddbdfb0768e15c29a9f55d547904a64b57a76
generated_at: 2026-12-14T10:55:26.320357+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/otel-sdk.ts

## Purpose
Bootstraps the OpenTelemetry Node SDK (resource, OTLP/HTTP trace export, propagators, and HTTP, Express, Mongoose and Redis instrumentations). It must be imported before `serve` loads the libraries it instruments, because the instrumentations patch modules at `sdk.start()` time. Much of the file is privacy hardening: URLs, Redis statements, caller addresses and inbound trace context are sanitised or constrained before a span leaves the process.

## Key elements
- `redactUrlSecrets(target)`: takes a request target (path plus query) and returns it with sensitive values hidden.
  - Parameters named in `redactionRules.traceUrlSecrets`, or matching the log's `isSensitiveKey`, get their value replaced with `REDACTED`.
  - Credential shapes are masked in the path, in names and in values.
  - Emails and IPs in other values are replaced by a stand-in.
  - Returns the input unchanged when nothing needed hiding.
- `redisCommandOnly(commandName)`: returns only the Redis command name, so a span's statement never carries keys or values. Rate-limit keys can contain caller addresses.
- `publicEndpointPropagator()`: for a publicly reachable API. It injects `traceparent` on outgoing calls but never adopts an inbound one and never reads `baggage`; `extract` returns the context unchanged, so the HTTP span is a root.
- `linkInboundTrace(span, request)`: for incoming requests only. If the caller sent a valid `traceparent`, adds it as a span link instead of a parent. It is parsed against `ROOT_CONTEXT` so it never mixes into the active context.
- `trustedIngressPropagator()` (internal): the standard W3C trace-context plus baggage composite, for deployments behind a trusted ingress (`NODE_TRUSTED_INGRESS`).
- `redactIncomingUrl(span, request)` (internal): rewrites the server span's `url.path` and `url.query` when redaction changed them. It ignores outgoing requests and writes only the path part, never an absolute-form target's scheme, userinfo or host.
- `standIn(address)` (internal): replaces an email or IP according to `NODE_LOG_PERSONAL_FIELDS`:
  - `hash` uses `correlationDigest`.
  - `redact` uses `[REDACTED]`.
  - `plain` keeps the address.
- `REDACTED` and `URL_REDACTED`: the span and log marker is `[REDACTED]`. URL attributes use `REDACTED` without brackets, following the OTel `url.query` convention.
- `ADDRESS_ATTRIBUTES`: the span attributes that hold a caller's IP (`client.address`, `network.peer.address`, …). The listing is cut off in the source shown here.

## Relationships
- `./config`: supplies `loggingConfig()` (`NODE_LOG_PERSONAL_FIELDS`), `tracingConfig` and `isRelaxedEnvironment`.
- `../adapters/log-scrub`: shares its redaction rules and helpers (`redactionRules`, `isSensitiveKey`, `normalizeKey`, `maskCredentialShapes`, `maskMessage`), so spans and logs follow one policy.
- `../security/pseudonymise`: `correlationDigest` produces the hashed address stand-in, so traces correlate with logs.
- `./span-scrub`: provides `scrubbingExporter`, which wraps the exporter.
- `package.json`: imported for the service name and version resource attributes.
- Tests: `tests/unit/infrastructure/runtime/otel-sdk.test.ts`, `tests/integration/span-client-address.test.ts` and `tests/cross-cutting/log-redaction-conformance.test.ts` cover this module's behaviour.

The remaining neighbors (`src/main.ts`, `src/worker.ts`, `src/app.ts`, `src/app/security.ts`, `src/infrastructure/runtime/server-lifecycle.ts`, `scenarios/run-live.ts`) are linked in the dependency graph. The visible part of the file shows no direct interaction with them beyond the import-order requirement for entry points.

## Notes
- Import order matters. A module loaded before this one keeps its un-patched code and produces no spans.
- The relative imports are deliberate: this file loads before path aliases are wired.
- The default propagator posture is distrust. Inbound `traceparent` becomes a span link, not a parent, so callers cannot graft onto traces, force sampling or fill baggage. The trusting propagator is only for `NODE_TRUSTED_INGRESS`.
- Only the four instrumentations the app uses are loaded, not the `auto-instrumentations-node` bundle.
- Span processing uses `@opentelemetry/sdk-trace`, not `-node`.
- Redaction rules come from `shared/rules/log-redaction.yaml` (`traceUrlSecrets`).
