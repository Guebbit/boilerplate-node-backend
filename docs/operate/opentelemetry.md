---
type: concept
audience: [operator]
---

# OpenTelemetry

OpenTelemetry (OTel) is the **trace** layer of this boilerplate.
A trace is the timeline of a single request: HTTP in, every Mongoose query, every Redis call, the response out.

## Why it is here

We use OTel **auto-instrumentation**: there is no per-request code to write.

## What is instrumented out of the box

| Library     | Source                                                                                                             | Spans you get                                |
| ----------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| HTTP server | [`@opentelemetry/instrumentation-http`](https://www.npmjs.com/package/@opentelemetry/instrumentation-http)         | one root span per incoming request           |
| Express     | [`@opentelemetry/instrumentation-express`](https://www.npmjs.com/package/@opentelemetry/instrumentation-express)   | one child span per route handler/middleware  |
| Mongoose    | [`@opentelemetry/instrumentation-mongoose`](https://www.npmjs.com/package/@opentelemetry/instrumentation-mongoose) | one child span per query (`find`, `save`, …) |
| Redis       | [`@opentelemetry/instrumentation-redis`](https://www.npmjs.com/package/@opentelemetry/instrumentation-redis)       | one child span per Redis command             |

All of this is wired in `src/infrastructure/runtime/otel-sdk.ts`. `startTracing()` is called at the very top of `src/main.ts`, before Express and any instrumented libraries are imported — this is required for auto-instrumentation to work.

## Configuration

| Env var                                        | Effect                                                                                                                |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `OTEL_EXPORTER_OTLP_ENDPOINT`                  | OTLP/HTTP base URL of the **OTel Collector**. When unset, traces are simply not exported.                             |
| `OTEL_EXPORTER_OTLP_HEADERS`                   | Optional `key=value,key=value` for auth/tenant headers; values may be percent-encoded.                                |
| `NODE_OTEL_EXPORTER_OTLP_HEADERS` (or `_FILE`) | The same `key=value,key=value` text, as a secret: `NODE_OTEL_EXPORTER_OTLP_HEADERS_FILE=<path>` reads it from a file. |
| `OTEL_EXPORTER_OTLP_TRACES_*`                  | The traces-only overrides of the two above, per the OTel spec; the exporter reads them.                               |
| `OTEL_TRACES_SAMPLER`                          | Sampling, per the OTel spec (default `parentbased_always_on`: every trace is kept).                                   |
| `NODE_SERVICE_NAME`                            | The `service.name` resource attribute used by Tempo/Grafana (default `api`).                                          |

`OTEL_EXPORTER_OTLP_HEADERS` is read by the exporter from the environment itself, so a token set there shows in `docker inspect`. When the collector needs a token, use `NODE_OTEL_EXPORTER_OTLP_HEADERS_FILE` instead ([secrets as files](configuration.md#secrets-as-files)): the app reads the file and hands the headers to the exporter as an option, so the process environment never holds them. Keep both empty if the collector is reached over the compose network.

Local docker-compose leaves `OTEL_EXPORTER_OTLP_ENDPOINT` empty (no export), because the collector is opt-in. Where a tier ships one, its profile runs it at `http://otel-collector:4318`; otherwise set the variable to your collector's endpoint, e.g. `http://localhost:4318`, in `.env`.

## Trace flow (with OTel Collector)

```mermaid
flowchart LR
    Client --> HTTP[HTTP request]
    HTTP --> SDK[OTel SDK]
    SDK --> Express[Express handler]
    SDK --> DB[Mongoose query]
    SDK --> Redis[Redis command]
    SDK --> Collector[OTel Collector]
    Collector --> Backend[Your trace backend]
```

The **OTel Collector** decouples the app from backend choices. You can add exporters (Jaeger, OTLP/cloud) in the collector config without touching app code.

## How logs and traces correlate

The OTel SDK maintains a **trace context** for the duration of each request. [Winston](./winston.md) reads that context automatically and stamps `trace_id` on every log line it writes — no manual code needed in routes or controllers.

This means the three signals stay linked without extra effort:

1. A request comes in → OTel opens a root span and sets the active `trace_id`.
2. Winston picks up the active context → every log line for this request gets `trace_id=abc123`.
3. Mongoose queries and Redis commands fire → OTel wraps each as a child span under the same trace.
4. The request ends → all spans are flushed to the collector you point `OTEL_EXPORTER_OTLP_ENDPOINT` at.
5. Your log store has the log lines and your trace backend has the span tree. Both share the same `trace_id`.

## Who may name a trace

The API is reachable by anyone, so it never adopts a caller's `traceparent` as its parent:

- **No remote parent, no baggage.** A custom propagator (`publicEndpointPropagator`, `runtime/otel-sdk.ts`) still writes `traceparent` on outgoing calls but extracts nothing inbound. A caller cannot graft requests onto another trace, force sampling with a `-01` flag, or fill our baggage; a `-00` flag does not switch tracing off either.
- **A link instead.** A valid inbound `traceparent` becomes a span link on the HTTP server span, so a browser span and the request it caused are findable from each other. This is the pattern Go's `WithPublicEndpoint` implements.
- **Request ids follow.** `x-request-id` is never the request id: a well-formed client value is logged and audited as `clientRequestId`.

`NODE_TRUSTED_INGRESS` turns this off for a deployment whose proxy **strips or overwrites** `traceparent` and `x-request-id` itself, so what arrives was set by that proxy: the caller's trace then continues here as the parent and its request id is kept. It is off by default and is never keyed on the peer's address: behind a proxy every peer is the proxy.

## Works with

- **[Winston](./winston.md)** — OTel injects `trace_id` into Winston's context automatically. Every log line carries the trace ID for free. → [How logs and traces correlate](#how-logs-and-traces-correlate)
- **[MongoDB & Mongoose](../understand/mongodb-mongoose.md)** — every `find`, `save`, `aggregate` call becomes a child span with DB name, collection, and operation. Slow queries appear as wide bars in the Tempo trace tree, immediately visible alongside the HTTP span.
- **[Redis Cache](../understand/redis-cache.md)** — every Redis command (`GET` for cache reads, `SET` for writes, `DEL` for invalidations) becomes a child span. A cache hit appears as a short Redis span with no following Mongoose span — the trace makes the cache benefit visible.

## External references

- [OpenTelemetry concepts](https://opentelemetry.io/docs/concepts/) — signals, spans, context propagation
- [OTel Collector configuration](https://opentelemetry.io/docs/collector/configuration/) — receivers, processors, exporters reference

## Read next

- [Winston & Audit Logs](./winston.md)
