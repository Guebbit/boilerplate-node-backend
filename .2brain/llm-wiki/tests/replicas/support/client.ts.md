---
source: tests/replicas/support/client.ts
source_sha256: 0d567f34cde8dfa5185a56d442a3ec82fac8dd84a63a396755cb51e42fd41958
context_sha256: a6019f36ea8f79829e2dc1583585d9677278e33125f12a2cd42b322cd3f68785
generated_at: 2026-12-29T05:28:04.525662+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/client.ts

## Purpose
A small JSON client for the multi-copy (replica) test suite. It wraps plain `fetch` against a base URL, which can be a single copy or the proxy in front of them. It also exports the admin key every copy is started with, which is the only way in on the empty tier.

## Key elements
- `Answer` (interface): the result of a call, with `status` (HTTP status), `replayed` (true when the `Idempotent-Replayed` header is `'true'`) and `body` (parsed JSON, or `undefined` for an empty body).
- `call(base, path, init?)`: performs `fetch(base + path, init)`, reads the body as text, and resolves to an `Answer`. It does not force a fresh connection, so the proxy decides which copy answers.
- `jsonHeaders(bearer?)`: returns `content-type: application/json`, plus `authorization: Bearer <bearer>` when a bearer is given.
- `ADMIN_KEY`: `'ab'.repeat(32)`, which is 32 bytes as hex, the shortest length accepted. It is the value of `NODE_ADMIN_KEY` that every copy runs with.
- `parseBody` (module-private): returns `undefined` for an empty body and parses JSON otherwise. If the body isn't JSON, it throws an error with the path, the status and the first 200 characters of the body.

## Relationships
Both neighbors, `tests/replicas/rolling-restart.test.ts` and `tests/replicas/shared-state.test.ts`, belong to the multi-copy suite that this client serves. The file's own docs point to `docs/build/replicas-testing.md#the-multi-copy-suite`. The neighbors' exact usage isn't visible from this file.

## Notes
- A non-JSON body, such as a proxy error page like "upstream connect error…", makes `call` reject with a descriptive error. Without this check the failure would be a bare `JSON.parse` syntax error.
- `call` does not throw on non-2xx statuses. Callers inspect `status` themselves.
- `replayed` reflects only the lowercase-compared header value `'true'`.
