---
source: k8s/probe.ts
source_sha256: 8a0ddce6c9f831e968e081db418e25fa79519ab728543a477ae951a9966e36a4
context_sha256: bbd7b25da0bf935fa4cb1a533a5fe53f5858bc515eaa47d57b6e65b2b9aff817
generated_at: 2026-12-14T09:48:17.919887+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/probe.ts

## Purpose
Runs a single TCP connectivity probe from a throwaway pod inside the rig's namespace, so the drill can check NetworkPolicy behavior. It avoids `kubectl run -i --rm` because its attach can lose output when the pod finishes before the stream attaches (it exits 0 with nothing printed, which happened with nine probes running at once). Instead the pod runs detached, its phase is polled, and its log is read afterwards.

## Key elements
- `probeFrom(kubectl, spec, timing?)`: the main export. It creates pod `netpol-probe-<name>` and polls until the pod is `Succeeded` or `Failed`. It then reads the log, returns the last log line as the verdict (`OPEN`, `TIMEOUT` or `ERROR <code>`), and deletes the pod in `.finally`.
- `Kubectl`: type alias for `(args: string[]) => Promise<string>`. It runs kubectl against the rig and resolves with stdout.
- `ProbeSpec`: `name` (pod name suffix), `role` (the `app.kubernetes.io/name` label, which decides which allow rules match), `image` (must contain `node`) and `target` (`host:port`).
- `ProbeTiming`: `pollMs` and `deadlineMs`. The default is 500 ms polling with a 60 s deadline.
- `PROBE_TIMEOUT_S` (5): the socket timeout inside the pod. Past it, the connection counts as dropped.

## Relationships
- `k8s/drill.ts`: supplies the `Kubectl` runner (per the doc comment on `Kubectl`) and the drill's NetworkPolicy checks that use the probe.
- `tests/support/eventually.ts`: provides `retryUntil`, which re-polls the `ended` check (a rejection means "not finished yet") until the deadline.
- `tests/unit/k8s/probe.test.ts`: unit test for this module. Its short `timing` override matches the "a test passes a short one" comment on `DEFAULT_TIMING`.

## Notes
- A NetworkPolicy drops packets silently, so a blocked target shows up as `TIMEOUT`, not a refusal.
- The in-pod `node -e` script always exits 0 and prints its verdict. Only a pod that could not start ends `Failed`.
- `probeFrom` throws when the pod ends `Failed`, never ends (the message names the last phase), or ends `Succeeded` with an empty log. The error carries the phase and log, so a probe that did not run is never read as a verdict.
- The pod uses `--image-pull-policy=Never` because the image is already on the node and there is no registry for `localhost/…`.
- Pod Security `restricted` would refuse a bare `kubectl run` pod, so the overrides set `runAsNonRoot`, `runAsUser: 1000`, the `RuntimeDefault` seccomp profile, no privilege escalation and dropped capabilities.
- `--override-type=strategic` is required. The container is named after the pod so it merges with the generated one, where the default `merge` would replace the container list and drop the image.
- The cleanup delete uses `--ignore-not-found --wait=false`.
- `host` and `port` are interpolated directly into the script from `spec.target`, so the target must be trusted input.
