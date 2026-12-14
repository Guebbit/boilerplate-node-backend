---
source: tests/unit/k8s/probe.test.ts
source_sha256: 017049bc951c1d1184d90b57989062aa36db3de23eaa4b9a62272cd6a3c7bd93
context_sha256: 76f749d2615482cb595c90e97d2f1ba9d79fc98cd9e182787908c3ac2b34c1b0
generated_at: 2026-12-14T09:15:26.474520+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/k8s/probe.test.ts

## Purpose
Unit tests for `probeFrom` in `k8s/probe.ts`. They check the full lifecycle of a network-policy probe pod (run, wait, read log, delete) against a fake kubectl, so no real cluster is needed.

## Key elements
- `FakePod` — describes the fake cluster's behavior for one pod. `phases` are the phases `kubectl get` reports in turn, and the last one repeats. `log` is the pod's log.
- `fakeKubectl(pod)` — returns `{ run, calls }`. `run` is a `Kubectl` that records each argument list in `calls`. It answers `get` with the next phase, `logs` with the pod's log, and anything else with an empty string.
- `spec` — a probe of role `cron` towards `mongo:27017`, with pod name `x-0` and image `localhost/app:rig`.
- `fast` — `{ pollMs: 1, deadlineMs: 50 }`, so a stuck pod fails quickly.
- `describe('probeFrom')` tests:
  - **Lifecycle:** the verbs run in the order `run`, `get`×3, `logs`, `delete`. The `run` call has no `-i` or `--rm` and includes `--labels=app.kubernetes.io/name=cron`. The verdict is `OPEN`.
  - **Pod Security:** the `--overrides=` JSON satisfies the restricted Pod Security level. At pod level it sets `runAsNonRoot` and a `RuntimeDefault` seccomp profile. The container is named `netpol-probe-x-0`, with `allowPrivilegeEscalation: false` and all capabilities dropped.
  - **Verdict line:** the last log line is the verdict, so `warning\nTIMEOUT\n` gives `TIMEOUT`.
  - **Failed pod:** it rejects with `ended Failed, log: …`, and `delete` is the final call.
  - **Empty log after Succeeded:** it rejects with `ended Succeeded, log: (empty)`, and the final call includes `--ignore-not-found`.
  - **Pod that never ends:** it rejects with `is Running`, never calls `logs`, and still deletes the pod.

## Relationships
Imports `probeFrom` and the `Kubectl` type from `k8s/probe.ts`. Tests inject the fake `run` as the kubectl runner and pass the `fast` timing options.

## Notes
- Every outcome, success or failure, ends with a `delete` call; the tests assert this.
- The tests return promises instead of using `async`/`await`.
