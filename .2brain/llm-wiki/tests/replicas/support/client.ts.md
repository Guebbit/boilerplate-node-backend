---
source: tests/replicas/support/client.ts
source_sha256: 0d567f34cde8dfa5185a56d442a3ec82fac8dd84a63a396755cb51e42fd41958
context_sha256: 42ca9cda257a76bc92d99554c2cb547e35f6204e9f3e28329bc726b840162c2f
generated_at: 2026-12-19T04:43:38.504390+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/client.ts

## Purpose
A small JSON client for the multi-copy (replica) test suite. It wraps plain `fetch` against a base URL (a single copy or the proxy) and supplies the admin key every copy is started with, which is the only way in on the empty tier.

## Key elements
- `Answer` (interface): the result of a call, with `status` (HTTP status), `replayed` (true when the `Idempotent-Replayed` header is `'true'`), and `body` (parsed JSON, or `undefined` for an empty body).
- `call(base, path, init?)`: does `fetch(base + path, init)`, reads the body as text, and resolves to an `Answer`.
- `jsonHeaders(bearer?)`: returns `content-type: application/json`, plus `authorization: Bearer <bearer>` when a bearer is given.
- `ADMIN_KEY`: `'ab'.repeat(32)`, 32 bytes as hex, the shortest length accepted. It matches the `NODE_ADMIN_KEY` every copy runs with.
- `parseBody` (internal): returns `undefined` for an empty body and JSON-parses anything else. On a non-JSON body (for example a proxy error page) it throws an error naming the path, the status, and the first 200 characters of the body, instead of a bare `JSON.parse` syntax error.

## Relationships
- `tests/replicas/rolling-restart.test.ts` and `tests/replicas/shared-state.test.ts` are the multi-copy cases this client serves. The module doc describes it as the client for those cases.
- `k8s/drill.ts` is a graph neighbor. Nothing in this file references it directly.

## Notes
- `call` does not force a fresh connection. Which copy answers is up to the proxy.
- `call` does not throw on non-2xx statuses. Callers must check `status`. It only rejects on network errors or a non-JSON, non-empty body.
- Replay detection reads the lowercase `idempotent-replayed` header.
