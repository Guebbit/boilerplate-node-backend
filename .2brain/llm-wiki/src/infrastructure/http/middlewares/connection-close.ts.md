---
source: src/infrastructure/http/middlewares/connection-close.ts
source_sha256: b5490fd7159584aa10c4d5d275f616299fb834453135ab3c15856e8dc2c1554c
context_sha256: 0aaf13c9fc08ff1ff19edcb3d0e0d3b8768e4bcaa316016267f3f25d18e9624f
generated_at: 2026-12-19T04:38:57.000831+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/connection-close.ts

## Purpose
Express middleware that makes every response carry `Connection: close` while the server is draining for shutdown. Node keeps a connection alive on a response already in flight when `server.close()` runs, so a pooled client (e.g. a load balancer's upstream pool) could send its next request down a socket that is about to be cut. `Connection: close` makes the client open a fresh connection, which a load balancer can route to another copy.

## Key elements
- `closeWhileDraining(_request, response, next)`: the only export. It wraps `response.writeHead` and then calls `next()`.
  - On each `writeHead` call, it checks `isServerDraining()`. If that returns true, it sets `Connection: close` and then calls the original `writeHead` with the arguments untouched.
  - The check runs when the head is written, not when the request arrives. A slow request that began before the shutdown signal therefore still tells its client not to reuse the socket.
  - `res.send` and `res.end` reach the head through `writeHead`, so they are covered too.
  - The wrapper overwrites any `Connection` header set earlier. The SSE open sets `keep-alive`, for example.

## Relationships
- `src/infrastructure/runtime/readiness.ts`: provides `isServerDraining()`, which this middleware calls to decide whether to set the header.
- `src/app.ts`: a neighbor in the dependency graph. The doc comment says this middleware belongs first in the stack, so a refusal from any later middleware also carries the header.

## Notes
- It wraps `writeHead` directly instead of using `on-headers`, which is not a dependency. The same approach is used by `dropUnownedValidators`.
- `writeHead` is overloaded, so the wrapper uses rest args and a type cast (`as Response['writeHead']`) and forwards whichever overload was called.
- Related docs: `docs/operate/health-checks.md#shutting-down-behind-a-load-balancer`.
