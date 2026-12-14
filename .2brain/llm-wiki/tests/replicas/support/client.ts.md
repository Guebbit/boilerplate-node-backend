---
source: tests/replicas/support/client.ts
source_sha256: 7e0ca6b68d9336bd686997998321b2a7169cb20a95d4b0030e8efff0a5f6bb6f
context_sha256: 42ca9cda257a76bc92d99554c2cb547e35f6204e9f3e28329bc726b840162c2f
generated_at: 2026-12-14T08:43:54.769070+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/client.ts

## Purpose
A small JSON client for the multi-copy (replica) test suite. It wraps plain `fetch` against a base URL, which may be a single copy or the proxy, and provides the admin key that every copy is started with. That key is the only way in on the empty tier.

## Key elements
- `Answer` (interface): the result of a call.
  - `status`: the HTTP status.
  - `replayed`: true when the `Idempotent-Replayed` header is `'true'`.
  - `body`: the parsed JSON, or `undefined` when the body is empty.
- `call(base, path, init?)`: runs `fetch(base + path, init)`, reads the body as text, and resolves to an `Answer`. It does not force a fresh connection, so the proxy decides which copy answers. It casts the body with `JSON.parse(text) as unknown`.
- `jsonHeaders(bearer?)`: returns a `content-type: application/json` header, plus `authorization: Bearer <bearer>` when a bearer is given.
- `ADMIN_KEY`: `'ab'.repeat(32)`, which is 32 bytes as hex, the shortest length accepted. It matches the `NODE_ADMIN_KEY` every copy runs with.

## Relationships
The graph lists `tests/replicas/rolling-restart.test.ts` and `tests/replicas/shared-state.test.ts` as neighbors. Both are replica test cases, and this file is the helper module for the multi-copy suite. The file itself contains no imports and no references to these neighbors or to `k8s/drill.ts`.

## Notes
- `call` does not check for success. It returns non-2xx statuses as normal answers, and only the `status` field reports them.
- `call` assumes every body is JSON or empty. A non-JSON body makes `JSON.parse` throw, so the returned promise rejects.
- Because a fresh connection is not forced, successive calls through the proxy may be answered by different copies.
