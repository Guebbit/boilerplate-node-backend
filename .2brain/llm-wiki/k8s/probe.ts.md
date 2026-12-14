---
source: k8s/probe.ts
source_sha256: 8a0ddce6c9f831e968e081db418e25fa79519ab728543a477ae951a9966e36a4
context_sha256: bbd7b25da0bf935fa4cb1a533a5fe53f5858bc515eaa47d57b6e65b2b9aff817
generated_at: 2026-12-14T07:00:47.151009+00:00
model: claude-code:claude-sonnet-5-5
---

# k8s/probe.ts

## Purpose
Runs a single TCP connectivity probe from a throwaway pod inside the rig's namespace, for the drill's NetworkPolicy checks. The pod runs detached, its phase is polled, and its log is read afterwards. This replaces `kubectl run -i --rm`, whose attach can lose the pod's output and exit 0 with nothing printed. That happened when nine probes ran at once.

## Key elements
- `probeFrom(kubectl, spec, timing?)`: the main export.
  - It creates pod `netpol-probe-<name>` that runs a small `node -e` script. The script opens a TCP connection to `host:port`.
  - It polls the pod until it is `Succeeded` or `Failed`, then reads the pod's log and returns the log's last line.
  - It returns `OPEN`, `TIMEOUT` or `ERROR <code>`.
  - It always deletes the pod afterwards, using `--ignore-not-found --wait=false`.
- `Kubectl`: type `(args: string[]) => Promise<string>`. It runs kubectl against the rig and resolves with stdout.
- `ProbeSpec`: `name` (pod name suffix), `role` (value of the `app.kubernetes.io/name` label, which decides which allow rules match), `image` (must contain `node`) and `target` (`host:port`).
- `ProbeTiming`: `pollMs` and `deadlineMs`. The default is 500 ms polling with a 60 s deadline, and tests can pass shorter values.
- `PROBE_TIMEOUT_S` (5): how long a connection attempt may hang before it is reported as `TIMEOUT`.

## Relationships
- `k8s/drill.ts`: supplies the `Kubectl` runner (as referenced in the type's doc comment). The drill uses this probe for its NetworkPolicy checks.
- `tests/support/eventually.ts`: provides `retryUntil`, which polls the pod's phase until the deadline.
- `tests/unit/k8s/probe.test.ts`: the unit test. The `timing` parameter exists so a test can pass a short one.

## Notes
- A NetworkPolicy drops packets silently, so a blocked target shows up as `TIMEOUT`, not a refusal.
- The script prints its verdict and exits 0 in every case, so only a pod that could not start ends `Failed`.
- `probeFrom` throws if the pod ends `Failed`, if it never ends (the message names its last phase), or if it ends `Succeeded` with an empty log. The log is read for both end phases, so a failed pod's log appears in the error message. A probe that did not run is therefore never read as a verdict.
- The pod is created with `--image-pull-policy=Never` because the image is already on the node and there is no registry for `localhost/…`.
- `--overrides` adds a restricted-compliant security context (non-root user 1000, `RuntimeDefault` seccomp, no privilege escalation, all capabilities dropped). The namespace enforces Pod Security `restricted`, and a bare `kubectl run` pod would be refused.
- `--override-type=strategic` is required. The container is merged by its name, which is the pod's name. The default `merge` would replace the whole container list and drop the image.
- `target` is split on `:` and interpolated directly into the script source. It must be a plain `host:port`, and an IPv6 literal would not work.
