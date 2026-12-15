---
source: tests/replicas/support/round-robin.ts
generated_at: 2026-12-14T13:21:28.080842+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/round-robin.ts

## Purpose
A small in-test load balancer for the multi-copy replicas suite. It does per-request round robin over the copies whose `/readyz` answers 200, and it forwards over pooled keep-alive sockets. It is meant to behave like a real edge, so edge faults show up in tests. Two examples are a stopping copy that still receives traffic, and a reused socket that hits a closed one. See `docs/build/replicas-testing.md#the-multi-copy-suite`.

## Key elements
- `Target` is `{ name, port }`, one copy on `127.0.0.1`. The name is used in the spread report.
- `RoundRobinProxy` is the handle returned to the test:
  - `port` is the port clients talk to.
  - `servedBy()` returns a `Map` of request counts per target name.
  - `failures()` returns `{ badGateway, unavailable }`, the 502 and 503 counts the proxy itself produced.
  - `readyNames()` lists the targets the last poll found ready.
  - `stop()` shuts the proxy down.
- `startRoundRobinProxy(targets)` starts the proxy. `targets` is a function that is re-read on every poll and every pick, so copies can be added or restarted without a new proxy.
- `isReady(port)` is an internal helper. It does a `GET /readyz` with a 1s timeout and no agent. Only a 200 counts as ready, and any error or timeout counts as not ready.
- `READINESS_POLL_MS` is 250 ms, the delay between polls.

## Behavior
- **Listening:** the proxy listens on port 0, so the OS assigns the port. The caller boots the copies afterwards, using that port, so no port is picked and then left free for a copy to race for.
- **Polling:** `pollForever` polls all targets concurrently, waits, then polls again. The next poll starts only after the previous one finishes, so a slow answer can't overwrite a newer verdict and mark a stopping copy ready. A target that has never been polled counts as not ready.
- **Picking:** `pick` filters the targets to the ready ones and advances a shared cursor once per request. If none are ready, the proxy answers 503 and increments `unavailable`.
- **Forwarding:** the request is sent through one shared `http.Agent({ keepAlive: true })`. The `x-forwarded-for` header is extended with the client's remote address. The response is piped back unbuffered, so live streams arrive frame by frame.
- **Failures:**
  - An upstream request error increments `badGateway`. The proxy sends a 502 if headers haven't been sent yet, and otherwise just ends the response.
  - A reset mid-body (`aborted` or `error` on the upstream response) increments `badGateway` once and destroys the client response.
- **Counting:** `served` is incremented when the upstream response starts, not when it finishes.
- **Stopping:** `stop()` sets a flag, clears the poll timer, destroys the agent, closes all connections and closes the server.

## Relationships
The neighbor `tests/replicas/support/copies.ts` is not imported here. This file only needs `{ name, port }` pairs from the `targets` callback, so the copies' lifecycle stays with that module. Based on the doc comments, copies are booted after the proxy and given its port.

## Notes
- `servedBy()` and `failures()` return the live internal objects, not snapshots.
- Because `stop()` destroys the agent and closes all connections, in-flight requests are cut off.
