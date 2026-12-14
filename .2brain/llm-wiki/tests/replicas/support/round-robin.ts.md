---
source: tests/replicas/support/round-robin.ts
source_sha256: d2a16309dabd8c0ddbcdf6ef178fe71a97712514d6f6466b5a5c74d426ecdb21
context_sha256: 0acbf4c316000b255e95fd1f2b3db2ab1073fd939610b63c559853960178852f
generated_at: 2026-12-14T08:44:38.130008+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/round-robin.ts

## Purpose
A small in-test load balancer that does per-request round robin over the copies whose `/readyz` answers 200, using pooled keep-alive sockets. It deliberately behaves like a real edge, so faults such as a stopping copy still receiving traffic or a reused socket hitting a closed one surface in the multi-copy suite as they would in front of Kubernetes.

## Key elements
- `Target` — `{ name, port }` for a copy the proxy may send to (always on `127.0.0.1`). The name is used in the spread report.
- `RoundRobinProxy` — the handle returned by the proxy:
  - `port`: the port clients talk to.
  - `servedBy()`: per-target-name count of answered requests.
  - `failures()`: counts of proxy-generated `badGateway` (502) and `unavailable` (503) responses.
  - `readyNames()`: names found ready by the last poll.
  - `stop()`: stops polling, destroys the agent, closes all connections and the listener.
- `startRoundRobinProxy(targets)` — starts the proxy. `targets` is a function that is re-read on every poll and every pick, so copies can be added or restarted without a new proxy.
- `isReady(port)` — internal helper. It issues a `GET /readyz` with a 1s timeout and no pooling. Any error or timeout counts as not ready.
- `READINESS_POLL_MS` — poll interval of 250 ms.

## Behavior
- **Listening:** the proxy listens on port 0 and reports the OS-assigned port. The caller boots the copies afterwards, naming that port, so no port is picked and left free for a copy to race for.
- **Polling:** `pollForever` polls all targets concurrently. It schedules the next poll only after the previous one has finished, so a slow answer can't overwrite a newer verdict. A target that has never been polled is not ready.
- **Picking:** `pick` filters ready targets and advances a cursor once per request.
- **No ready target:** the proxy answers 503.
- **Forwarding:** requests go through one shared keep-alive `http.Agent`. The `x-forwarded-for` header is extended with the client's remote address. The response is streamed with `pipe`, never buffered, so live streams arrive frame by frame.
- **Upstream failures:** a connection error before the response answers 502, or just ends the response if headers were already sent. A reset mid-body destroys the client response and is counted once as a 502, even if both `aborted` and `error` fire.

## Relationships
The graph neighbor `tests/replicas/support/copies.ts` is not imported here. The coupling is by contract: the proxy takes a `Target[]` supplier (`name`, `port`) and exposes its own `port`, which the code that boots copies uses.

## Notes
- `servedBy` is incremented when the upstream response headers arrive, not when the body completes.
- `servedBy()` and `failures()` return the live internal state, not snapshots.
- Readiness is only as fresh as the 250 ms poll, so a copy that has just stopped can still receive requests until the next poll. This is intentional, since it exercises the edge-like faults the proxy exists to show.
- The `.catch(() => undefined)` calls in `pollForever` only satisfy the floating-promise lint rule, because `isReady` never rejects.
