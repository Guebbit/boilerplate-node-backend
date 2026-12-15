---
source: tests/unit/k8s/probe.test.ts
source_sha256: 017049bc951c1d1184d90b57989062aa36db3de23eaa4b9a62272cd6a3c7bd93
context_sha256: 76f749d2615482cb595c90e97d2f1ba9d79fc98cd9e182787908c3ac2b34c1b0
generated_at: 2026-12-14T13:59:33.006897+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/k8s/probe.test.ts

## Purpose
Unit tests for `probeFrom` in `k8s/probe.ts`. The tests use a fake `kubectl` function, so they need no real cluster. They check the full lifecycle of a network-probe pod (run, poll, read log, delete) and its failure handling.

## Key elements
- **`FakePod`**: the fake cluster's behavior for one pod. `phases` are the phases `kubectl get` reports in turn, and the last one repeats. `log` is the pod's log.
- **`fakeKubectl(pod)`**: returns `{ run, calls }`. `run` is a `Kubectl` that records every argument array in `calls`.
  - `get` returns the next phase.
  - `logs` returns the pod's log.
  - Any other verb returns `''`.
- **`spec`**: a probe of role `cron` towards `mongo:27017`, with name `x-0` and image `localhost/app:rig`.
- **`fast`**: `{ pollMs: 1, deadlineMs: 50 }`, so a stuck pod fails quickly.
- **`describe('probeFrom')` cases**:
  - **Lifecycle:** with phases Pending, Running, Succeeded, the verb order is `run`, `get`×3, `logs`, `delete`, and the verdict is `OPEN`. The `run` call has no `-i` or `--rm` and carries `--labels=app.kubernetes.io/name=cron`.
  - **Pod Security:** the JSON in `--overrides=` must set these fields:
    - `runAsNonRoot`
    - `seccompProfile: RuntimeDefault`
    - container name `netpol-probe-x-0`
    - `allowPrivilegeEscalation: false`
    - `capabilities.drop: ['ALL']`
  - **Last log line:** a log of `warning\nTIMEOUT\n` resolves to `TIMEOUT`.
  - **Failed pod:** rejects with `ended Failed, log: <log>`, and the last call is `delete`.
  - **Empty log after Succeeded:** rejects with `ended Succeeded, log: (empty)`, and the last call includes `--ignore-not-found`.
  - **Pod that never ends:** rejects with `is Running`. The pod is still deleted and `logs` is never called.

## Relationships
- Imports `probeFrom` and the `Kubectl` type from `k8s/probe.ts`.
- Calls `probeFrom` with the fake `Kubectl` defined in this file, a spec and the timing options. Because `probeFrom` takes the `Kubectl` as an argument, the tests run without a real `kubectl`.

## Notes
- Cleanup is asserted in every outcome (success, Failed, empty log, timeout). The final call is always `delete`.
- A probe pod that ends Failed, or ends Succeeded with an empty log, is expected to raise an error. It must never be reported as empty output.
- Tests return promises instead of using `async`/`await`.
