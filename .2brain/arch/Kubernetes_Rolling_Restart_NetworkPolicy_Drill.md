---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Kubernetes_Rolling_Restart_NetworkPolicy_Drill
---

```mermaid
graph LR
    Drill_Orchestration_Verdict_Reporting["Drill Orchestration & Verdict Reporting"]
    NetworkPolicy_Probe_Pod_State_Verification["NetworkPolicy Probe & Pod State Verification"]
    Real_Time_Pod_Telemetry_Endpoint_Sampling["Real-Time Pod Telemetry & Endpoint Sampling"]
    Drill_Orchestration_Verdict_Reporting -- "Delegates verification checks and supplies shared configuration" --> NetworkPolicy_Probe_Pod_State_Verification
    Drill_Orchestration_Verdict_Reporting -- "Spawns and controls the observation lifecycle" --> Real_Time_Pod_Telemetry_Endpoint_Sampling
    Real_Time_Pod_Telemetry_Endpoint_Sampling -- "Feeds pod state data for drain-gap and exit-code verdict evaluation" --> NetworkPolicy_Probe_Pod_State_Verification
```

## Details

The rig's end-to-end drill that performs a kubectl rollout restart of the app deployment under steady HTTP traffic, watches old pods for graceful drain (exit code 0, no forced-shutdown log, endpoint removal before exit), and validates NetworkPolicy enforcement by launching throwaway TCP probe pods with specific role labels. The drill is a single CLI entry point (k8s/drill.ts) that orchestrates: capturing ready pods, starting concurrent HTTP loaders, triggering the rollout, collecting per-pod exit codes and logs, running nine NetworkPolicy probe cases, and reporting PASS/FAIL verdicts. The probe.ts module provides the isolated TCP-connection probe mechanism.

### Drill Orchestration & Verdict Reporting
The top-level flow controller of the drill. drill() is the single entry point that sequences the entire exercise: it captures the set of ready pods before the restart, starts concurrent HTTP loaders against the edge, triggers kubectl rollout restart, waits for the rollout to complete and for all old pods to exit, then assembles the full list of Check verdicts (traffic health, old-pod exit codes, drain-gap timing, and NetworkPolicy results) and hands them to report(), which prints PASS/FAIL lines and sets the process exit code. startTraffic() implements the steady-load generator: it spawns LOADERS concurrent request loops that repeatedly GET / through the edge, collecting status codes and errors into a Traffic handle whose stop() method cleanly drains in-flight requests. The orchestration layer owns the lifecycle: it allocates cleanup handles (kill child processes, stop sampling, stop traffic) and guarantees they all run in a finally block so the cluster is never left in a half-observed state.

**Related Classes/Methods**:

- `k8s.drill.drill`:347-398
- `k8s.drill.startTraffic`:167-190
- `k8s.drill.report`:340-344
- `k8s.drill.Traffic`:153-160

**Source Files:**

- `k8s/drill.ts`
  - `k8s.drill.Traffic` (L153-L160) - Interface
  - `k8s.drill.startTraffic` (L167-L190) - Class
  - `k8s.drill.startTraffic.stop` (L185-L188) - Method
  - `k8s.drill.startTraffic.stop.then() callback` (L187-L187) - Function
  - `k8s.drill.report` (L340-L344) - Class
  - `k8s.drill.report.checks.every() callback` (L343-L343) - Function
  - `k8s.drill.drill` (L347-L398) - Class
  - `k8s.drill.drill.cleanups.push() callback` (L354-L357) - Function
  - `k8s.drill.drill.then() callback` (L362-L362) - Function
  - `k8s.drill.drill.finally() callback` (L363-L363) - Function
  - `k8s.drill.drill.retryUntil() callback` (L366-L373) - Function
  - `k8s.drill.drill.retryUntil() callback.every() callback` (L367-L367) - Function
  - `k8s.drill.drill.retryUntil() callback.map() callback` (L371-L371) - Function
  - `k8s.drill.drill.checks.ok.traffic.statuses.every() callback` (L385-L385) - Function
  - `k8s.drill.drill.checks.detail.traffic.statuses.filter() callback` (L387-L387) - Function
  - `k8s.drill.drill.cleanups.map() callback` (L396-L396) - Function
  - `k8s.drill.then() callback` (L401-L403) - Function
- `scripts/mutation/ci/slice-ignorer.ts`
  - `scripts.mutation.ci.slice-ignorer.LineSlice` (L17-L22) - Interface
  - `scripts.mutation.ci.slice-ignorer.NodeLocation` (L25-L30) - Interface
  - `scripts.mutation.ci.slice-ignorer.IgnorerPath` (L33-L36) - Interface
  - `scripts.mutation.ci.slice-ignorer.strykerPlugins.value.shouldIgnore` (L89-L92) - Method
- `scripts/mutation/github-artifacts.ts`
  - `scripts.mutation.github-artifacts.GitHubArtifact` (L20-L34) - Interface
  - `scripts.mutation.github-artifacts.artifact` (L58-L61) - Class
  - `scripts.mutation.github-artifacts.newestReport.artifact.fromMain.filter() callback` (L59-L59) - Function
  - `scripts.mutation.github-artifacts.newestReport.artifact.toSorted() callback` (L60-L60) - Function
- `scripts/scaffold/names.ts`
  - `scripts.scaffold.names.ModuleNames` (L8-L31) - Interface
- `src/app/config-routes.ts`
  - `src.app.config-routes.router.get('/config') callback.then() callback` (L37-L51) - Function
- `src/app/security.ts`
  - `src.app.security.installSecurity.origin` (L163-L182) - Method
  - `src.app.security.app.use() callback` (L307-L310) - Function
- `src/infrastructure/http/middlewares/upload.ts`
  - `src.infrastructure.http.middlewares.upload.UnsupportedUploadTypeError` (L140-L140) - Class
- `src/infrastructure/observability/metrics-http.ts`
  - `src.infrastructure.observability.metrics-http.RequestMetricInput` (L99-L105) - Interface

### NetworkPolicy Probe & Pod State Verification
The verification layer that turns raw cluster state into boolean verdicts. checkNetworkPolicy() defines the nine probe cases (stranger→app/mongo/cache must TIMEOUT; worker/worker-heavy/cron→mongo/cache must OPEN), resolves the app's container image from the deployment, and fans out concurrent probeFrom() calls — one throwaway pod per case. probeFrom() (in k8s/probe.ts) is the isolated TCP-connection probe mechanism: it creates a detached pod with the role label and a node -e script that attempts a single TCP connect with a 5-second timeout, polls the pod's phase until it reaches Succeeded or Failed, reads the log to extract the verdict (OPEN, TIMEOUT, or ERROR <code>), and deletes the pod in a finally block. checkOldPods() evaluates the PodRecord map produced by the observation layer: it checks that every old pod exited 0, that none logged Graceful shutdown timeout, and that each pod left the ready endpoints at least MIN_DRAIN_GAP_MS before its container exited. kubectl() is the shared one-shot command runner (execFile with context/namespace flags) used by both the probe and the pod-state queries.

**Related Classes/Methods**:

- `k8s.drill.checkNetworkPolicy`:302-337
- `k8s.probe.probeFrom`:54-126
- `k8s.drill.kubectl`:83-97

**Source Files:**

- `k8s/drill.ts`
  - `k8s.drill.kubectl` (L83-L97) - Class
  - `k8s.drill.kubectl.<function>` (L84-L97) - Function
  - `k8s.drill.kubectl.<function>.execFile('kubectl') callback` (L89-L95) - Function
  - `k8s.drill.readyPods` (L126-L135) - Class
  - `k8s.drill.readyPods.then() callback` (L135-L135) - Function
  - `k8s.drill.readyPods.then() callback.filter() callback` (L135-L135) - Function
  - `k8s.drill.checkOldPods.forced` (L266-L268) - Class
  - `k8s.drill.checkOldPods.forced.rows.filter() callback` (L267-L267) - Function
  - `k8s.drill.checkOldPods.forced.map() callback` (L268-L268) - Function
  - `k8s.drill.checkNetworkPolicy` (L302-L337) - Class
  - `k8s.drill.checkNetworkPolicy.cases.map() callback` (L322-L334) - Function
  - `k8s.drill.checkNetworkPolicy.cases.map() callback.then() callback` (L329-L333) - Function
- `k8s/probe.ts`
  - `k8s.probe.ProbeTiming` (L20-L25) - Interface
  - `k8s.probe.ProbeSpec` (L31-L40) - Interface
  - `k8s.probe.probeFrom` (L54-L126) - Class
  - `k8s.probe.probeFrom.then() callback` (L112-L118) - Function
  - `k8s.probe.probeFrom.then() callback.then() callback` (L114-L118) - Function
  - `k8s.probe.probeFrom.finally() callback` (L120-L124) - Function
  - `k8s.probe.probeFrom.finally() callback.then() callback` (L123-L123) - Function

### Real-Time Pod Telemetry & Endpoint Sampling
The observation layer that provides continuous, real-time visibility into what the cluster is doing to the old pods during the restart window. watchOldPods() is the central coordinator: it spawns one kubectl logs -f stream per old pod (capturing every log line into the shared PodRecord map), one kubectl get pods --watch stream (capturing each pod's exit code and timestamp the moment the container terminates), and a periodic readyEndpoints() sampler (polling the app Service's EndpointSlices every 250 ms to detect the exact moment each pod drops out of the ready set). kubectlStream() is the low-level primitive: it spawns a long-running kubectl child process, buffers partial lines, and invokes a per-line callback — the building block for both the log streams and the watch stream. readyEndpoints() queries the EndpointSlices for the app Service and returns the set of currently-ready pod names. probeFrom.ended (the inner ended() closure in probe.ts) is the phase-polling loop that retries kubectl get pod until the probe pod reaches a terminal phase, providing the same poll-until-terminal pattern used by the drill's retryUntil wait for old-pod exits.

**Related Classes/Methods**:

- `k8s.drill.watchOldPods`:200-256
- `k8s.drill.kubectlStream`:106-119
- `k8s.drill.readyEndpoints`:142-150
- `k8s.probe.probeFrom.ended`:66-71

**Source Files:**

- `k8s/drill.ts`
  - `k8s.drill.kubectlStream` (L106-L119) - Class
  - `k8s.drill.kubectlStream.child.stdout.on('data') callback` (L113-L117) - Function
  - `k8s.drill.readyEndpoints` (L142-L150) - Class
  - `k8s.drill.readyEndpoints.then() callback` (L150-L150) - Function
  - `k8s.drill.readyEndpoints.then() callback.filter() callback` (L150-L150) - Function
  - `k8s.drill.watchOldPods` (L200-L256) - Class
  - `k8s.drill.watchOldPods.children.oldPods.map() callback` (L205-L209) - Function
  - `k8s.drill.watchOldPods.children.oldPods.map() callback.kubectlStream() callback` (L206-L209) - Function
  - `k8s.drill.watchOldPods.kubectlStream() callback` (L223-L229) - Function
  - `k8s.drill.watchOldPods.sample` (L234-L248) - Class
  - `k8s.drill.watchOldPods.sample.catch() callback` (L245-L245) - Function
  - `k8s.drill.watchOldPods.sample.then() callback` (L246-L246) - Function
  - `k8s.drill.watchOldPods.catch() callback` (L249-L249) - Function
  - `k8s.drill.watchOldPods.stopSampling` (L252-L254) - Method
- `k8s/probe.ts`
  - `k8s.probe.probeFrom.ended` (L66-L71) - Class
  - `k8s.probe.probeFrom.ended.then() callback` (L67-L70) - Function
- `scenarios/run-server.ts`
  - `scenarios.run-server.waitUntilListening.poll` (L153-L161) - Class
  - `scenarios.run-server.waitUntilListening.poll.then() callback` (L156-L160) - Function
  - `scenarios.run-server.then() callback.then() callback` (L265-L267) - Function
