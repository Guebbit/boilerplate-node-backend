---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Process_Entry_Safety_Gates
---

```mermaid
graph LR
    Entry_Points_Boot_Guards["Entry Points & Boot Guards"]
    Process_Boot_Orchestration["Process Boot Orchestration"]
    Managed_Dependency_Connections["Managed Dependency Connections"]
    Entry_Points_Boot_Guards -- "Gate-then-proceed boot handoff" --> Process_Boot_Orchestration
    Entry_Points_Boot_Guards -- "Scenario test-double provisioning for managed adapters" --> Managed_Dependency_Connections
    Process_Boot_Orchestration -- "Boot-failure and operational-warning delegation to installed error handlers" --> Entry_Points_Boot_Guards
    Managed_Dependency_Connections -- "Degradation reporting through installed error-handling infrastructure" --> Entry_Points_Boot_Guards
    Managed_Dependency_Connections -- "Connection state-machine reporting to the lifecycle owner" --> Process_Boot_Orchestration
```

## Details

The outermost layer of the subsystem — the process entry points and the safety gates that decide whether a boot is allowed at all. It owns the src/main.ts / src/serve.ts / src/worker.ts entry callbacks, the runScript wrapper that every CLI script funnels through, the refuseToRun gate that rejects invalid configuration, the assertLiveEntryAllowed guard that refuses production / non-loopback / missing NODE_E2E_RUN for the live entry, the installErrorHandling wiring, and the in-process mongod bootstrap (startInProcessMongod) that the demo profile needs before createApp() can connect. It also carries the CollectionValues helper and the mail-outbox double that the seeded app talks to. This is the gatekeeper node in the flow: nothing downstream runs unless it passes.

### Entry Points & Boot Guards
The gatekeeper node in the flow — the actual process entry callbacks and the safety gates that reject invalid configuration before any downstream code executes. It owns the runScript wrapper, the refuseToRun gate, the assertLiveEntryAllowed guard, the installErrorHandling wiring, and the in-process mongod bootstrap. It also carries the CollectionValues helper and the mail-outbox double. This is the outermost decision point: nothing downstream runs unless it passes.

**Related Classes/Methods**: _None_

**Source Files:**

- `scenarios/collection-values.ts`
  - `scenarios.collection-values.CollectionValues` (L10-L23) - Interface
- `scenarios/support/doubles/mail-outbox.ts`
  - `scenarios.support.doubles.mail-outbox.DemoOutboxEmail` (L17-L36) - Interface
  - `scenarios.support.doubles.mail-outbox.recordDemoEmail.lines.filter() callback` (L67-L67) - Function
  - `scenarios.support.doubles.mail-outbox.recordDemoEmail.lines.map() callback` (L68-L68) - Function
- `scripts/ops/check-config.ts`
  - `scripts.ops.check-config.runScript() callback` (L20-L20) - Function
- `src/app/worker-process.ts`
  - `src.app.worker-process.WorkerInstance` (L32-L39) - Interface
  - `src.app.worker-process.app.use() callback` (L55-L58) - Function
  - `src.app.worker-process.createWorker.start.then() callback` (L98-L102) - Function
  - `src.app.worker-process.createWorker.stop.createStop() callback` (L107-L109) - Function
- `src/globals.d.ts`
  - `src.globals.d.'express-serve-static-core'.Request` (L12-L89) - Interface
- `src/infrastructure/adapters/antibot-providers/turnstile.ts`
  - `src.infrastructure.adapters.antibot-providers.turnstile.logRefusal` (L52-L63) - Class
  - `src.infrastructure.adapters.antibot-providers.turnstile.errorCodes.some() callback` (L54-L54) - Function
  - `src.infrastructure.adapters.antibot-providers.turnstile.logRefusal.errorCodes.some() callback` (L59-L59) - Function
  - `src.infrastructure.adapters.antibot-providers.turnstile.siteverify` (L71-L109) - Class
  - `src.infrastructure.adapters.antibot-providers.turnstile.then() callback` (L85-L94) - Function
  - `src.infrastructure.adapters.antibot-providers.turnstile.siteverify.then() callback` (L95-L109) - Function
  - `src.infrastructure.adapters.antibot-providers.turnstile.siteverify.then() callback.codes.filter() callback` (L106-L106) - Function
  - `src.infrastructure.adapters.antibot-providers.turnstile.turnstileProvider` (L112-L126) - Class
  - `src.infrastructure.adapters.antibot-providers.turnstile.turnstileProvider.verify` (L118-L125) - Method
  - `src.infrastructure.adapters.antibot-providers.turnstile.turnstileProvider.verify.catch() callback` (L119-L125) - Function
- `src/infrastructure/adapters/antibot.ts`
  - `src.infrastructure.adapters.antibot.addressesOf` (L48-L52) - Class
  - `src.infrastructure.adapters.antibot.addressesOf.lookup.catch() callback` (L49-L52) - Function
  - `src.infrastructure.adapters.antibot.hasAddressRecord` (L60-L70) - Class
  - `src.infrastructure.adapters.antibot.hasAddressRecord.then() callback` (L66-L69) - Function
  - `src.infrastructure.adapters.antibot.hasMxRecord` (L80-L95) - Class
  - `src.infrastructure.adapters.antibot.hasMxRecord.then() callback` (L83-L87) - Function
  - `src.infrastructure.adapters.antibot.hasMxRecord.then() callback.records.some() callback` (L86-L86) - Function
  - `src.infrastructure.adapters.antibot.hasMxRecord.catch() callback` (L88-L95) - Function
- `src/infrastructure/adapters/cache.ts`
  - `src.infrastructure.adapters.cache.getCacheValue` (L110-L131) - Class
  - `src.infrastructure.adapters.cache.getCacheValue.then() callback` (L113-L121) - Function
  - `src.infrastructure.adapters.cache.getCacheValue.then() callback.then() callback` (L120-L120) - Function
  - `src.infrastructure.adapters.cache.getCacheValue.catch() callback` (L122-L131) - Function
  - `src.infrastructure.adapters.cache.getCacheValues` (L140-L166) - Class
  - `src.infrastructure.adapters.cache.getCacheValues.then() callback` (L145-L155) - Function
  - `src.infrastructure.adapters.cache.getCacheValues.then() callback.keys.map() callback` (L153-L153) - Function
  - `src.infrastructure.adapters.cache.getCacheValues.then() callback.then() callback` (L154-L154) - Function
  - `src.infrastructure.adapters.cache.getCacheValues.then() callback.then() callback.raws.map() callback` (L154-L154) - Function
  - `src.infrastructure.adapters.cache.getCacheValues.catch() callback` (L156-L165) - Function
  - `src.infrastructure.adapters.cache.getCacheValues.catch() callback.keys.map() callback` (L164-L164) - Function
  - `src.infrastructure.adapters.cache.deleteCacheValues` (L174-L194) - Class
  - `src.infrastructure.adapters.cache.deleteCacheValues.then() callback` (L179-L184) - Function
  - `src.infrastructure.adapters.cache.deleteCacheValues.then() callback.keys.map() callback` (L183-L183) - Function
  - `src.infrastructure.adapters.cache.deleteCacheValues.then() callback.then() callback` (L183-L183) - Function
  - `src.infrastructure.adapters.cache.deleteCacheValues.catch() callback` (L185-L193) - Function
  - `src.infrastructure.adapters.cache.setCacheValue` (L206-L268) - Class
  - `src.infrastructure.adapters.cache.setCacheValue.then() callback` (L224-L258) - Function
  - `src.infrastructure.adapters.cache.setCacheValue.then() callback.then() callback.cacheTags.map() callback` (L245-L251) - Function
  - `src.infrastructure.adapters.cache.setCacheValue.then() callback.then() callback` (L256-L256) - Function
  - `src.infrastructure.adapters.cache.setCacheValue.catch() callback` (L259-L267) - Function
  - `src.infrastructure.adapters.cache.indexUnderTag` (L286-L303) - Class
  - `src.infrastructure.adapters.cache.indexUnderTag.then() callback` (L301-L301) - Function
  - `src.infrastructure.adapters.cache.claimCacheRefresh` (L319-L341) - Class
  - `src.infrastructure.adapters.cache.claimCacheRefresh.then() callback` (L322-L331) - Function
  - `src.infrastructure.adapters.cache.claimCacheRefresh.then() callback.then() callback` (L329-L329) - Function
  - `src.infrastructure.adapters.cache.claimCacheRefresh.catch() callback` (L332-L341) - Function
  - `src.infrastructure.adapters.cache.then() callback.cacheTags.map() callback.then() callback` (L382-L382) - Function
  - `src.infrastructure.adapters.cache.ClearCacheResult` (L442-L453) - Interface
- `src/infrastructure/adapters/filesystem.ts`
  - `src.infrastructure.adapters.filesystem.unlinkIfPresent` (L80-L97) - Class
  - `src.infrastructure.adapters.filesystem.unlinkIfPresent.then() callback` (L87-L96) - Function
  - `src.infrastructure.adapters.filesystem.writeFileAtomically` (L108-L124) - Class
  - `src.infrastructure.adapters.filesystem.writeFileAtomically.then() callback` (L116-L116) - Function
  - `src.infrastructure.adapters.filesystem.writeFileAtomically.catch() callback` (L117-L122) - Function
  - `src.infrastructure.adapters.filesystem.writeFileAtomically.catch() callback.then() callback` (L120-L122) - Function
  - `src.infrastructure.adapters.filesystem.pruneUnreferenced` (L206-L250) - Class
  - `src.infrastructure.adapters.filesystem.pruneUnreferenced.catch() callback` (L212-L215) - Function
  - `src.infrastructure.adapters.filesystem.pruneUnreferenced.then() callback` (L216-L250) - Function
  - `src.infrastructure.adapters.filesystem.pruneUnreferenced.then() callback.then() callback` (L246-L249) - Function
- `src/infrastructure/adapters/image-store.ts`
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep.then() callback.failed` (L425-L449) - Class
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep.then() callback.failed.Delete.Objects.doomed.map() callback` (L435-L435) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep.then() callback.failed.then() callback` (L450-L455) - Function
- `src/infrastructure/adapters/job-drain.ts`
  - `src.infrastructure.adapters.job-drain.renewWhile.timer` (L96-L104) - Class
  - `src.infrastructure.adapters.job-drain.renewWhile.timer.setInterval() callback` (L96-L104) - Function
  - `src.infrastructure.adapters.job-drain.renewWhile.timer.setInterval() callback.catch() callback` (L97-L103) - Function
- `src/infrastructure/adapters/limits-redis.ts`
  - `src.infrastructure.adapters.limits-redis.connection.connect.then() callback` (L93-L93) - Function
  - `src.infrastructure.adapters.limits-redis.isLimitsKeyClaimed` (L190-L201) - Class
  - `src.infrastructure.adapters.limits-redis.isLimitsKeyClaimed.then() callback` (L195-L195) - Function
  - `src.infrastructure.adapters.limits-redis.isLimitsKeyClaimed.catch() callback` (L196-L200) - Function
- `src/infrastructure/adapters/logger.ts`
  - `src.infrastructure.adapters.logger.Logger.warn` (L53-L53) - Method
- `src/infrastructure/adapters/orphaned-images.ts`
  - `src.infrastructure.adapters.orphaned-images.OrphanSweep` (L57-L62) - Interface
- `src/infrastructure/config/shared-rules/registry.ts`
  - `src.infrastructure.config.shared-rules.registry.SharedRuleEntry` (L25-L32) - Interface
- `src/infrastructure/http/middlewares/cache.ts`
  - `src.infrastructure.http.middlewares.cache.armCacheWrite` (L416-L459) - Class
  - `src.infrastructure.http.middlewares.cache.armCacheWrite.<function>` (L425-L458) - Function
  - `src.infrastructure.http.middlewares.cache.serveOrArm` (L553-L655) - Class
  - `src.infrastructure.http.middlewares.cache.serveOrArm.then() callback` (L585-L646) - Function
  - `src.infrastructure.http.middlewares.cache.serveOrArm.then() callback.then() callback` (L623-L645) - Function
- `src/infrastructure/http/middlewares/idempotency.ts`
  - `src.infrastructure.http.middlewares.idempotency.Claim` (L183-L192) - Interface
- `src/infrastructure/http/response.ts`
  - `src.infrastructure.http.response.ResponseErrorItem` (L43-L55) - Interface
  - `src.infrastructure.http.response.ProblemDetails` (L359-L372) - Interface
- `src/infrastructure/observability/audit-changes.ts`
  - `src.infrastructure.observability.audit-changes.FieldChange` (L16-L19) - Interface
  - `src.infrastructure.observability.audit-changes.AuditChanges` (L36-L41) - Interface
  - `src.infrastructure.observability.audit-changes.AuditedFields` (L44-L49) - Interface
- `src/infrastructure/observability/metric-config.ts`
  - `src.infrastructure.observability.metric-config.MetricData` (L15-L22) - Interface
- `src/infrastructure/observability/metrics-outbox.ts`
  - `src.infrastructure.observability.metrics-outbox._outboxPendingGauge` (L58-L79) - Class
  - `src.infrastructure.observability.metrics-outbox._outboxPendingGauge.collect` (L61-L78) - Method
  - `src.infrastructure.observability.metrics-outbox._outboxPendingGauge.collect.then() callback` (L68-L70) - Function
  - `src.infrastructure.observability.metrics-outbox._outboxPendingGauge.collect.catch() callback` (L71-L77) - Function
- `src/infrastructure/observability/metrics-queue.ts`
  - `src.infrastructure.observability.metrics-queue.HeldJobsSummary` (L33-L37) - Interface
  - `src.infrastructure.observability.metrics-queue.withHeldJobs` (L62-L77) - Class
  - `src.infrastructure.observability.metrics-queue.withHeldJobs.catch() callback` (L73-L76) - Function
  - `src.infrastructure.observability.metrics-queue.queueHeldJobsGauge` (L80-L89) - Class
  - `src.infrastructure.observability.metrics-queue.queueHeldJobsGauge.collect` (L83-L88) - Method
  - `src.infrastructure.observability.metrics-queue.queueHeldJobsGauge.collect.withHeldJobs() callback` (L84-L87) - Function
  - `src.infrastructure.observability.metrics-queue.queueHeldJobsOldestAgeGauge` (L95-L105) - Class
  - `src.infrastructure.observability.metrics-queue.queueHeldJobsOldestAgeGauge.collect` (L98-L104) - Method
  - `src.infrastructure.observability.metrics-queue.queueHeldJobsOldestAgeGauge.collect.withHeldJobs() callback` (L99-L103) - Function
- `src/infrastructure/observability/metrics-registry.ts`
  - `src.infrastructure.observability.metrics-registry._processUptimeGauge` (L45-L51) - Class
  - `src.infrastructure.observability.metrics-registry._processUptimeGauge.collect` (L48-L50) - Method
  - `src.infrastructure.observability.metrics-registry._heapSizeLimitGauge` (L61-L67) - Class
  - `src.infrastructure.observability.metrics-registry._heapSizeLimitGauge.collect` (L64-L66) - Method
  - `src.infrastructure.observability.metrics-registry.collectJobGauge` (L87-L105) - Class
  - `src.infrastructure.observability.metrics-registry.collectJobGauge.then() callback` (L95-L100) - Function
  - `src.infrastructure.observability.metrics-registry.collectJobGauge.catch() callback` (L101-L104) - Function
  - `src.infrastructure.observability.metrics-registry._jobLastSuccessGauge` (L115-L125) - Class
  - `src.infrastructure.observability.metrics-registry._jobLastSuccessGauge.collect` (L118-L124) - Method
  - `src.infrastructure.observability.metrics-registry._jobLastSuccessGauge.collect.collectJobGauge() callback` (L122-L122) - Function
  - `src.infrastructure.observability.metrics-registry._jobLastRunGauge` (L133-L143) - Class
  - `src.infrastructure.observability.metrics-registry._jobLastRunGauge.collect` (L136-L142) - Method
  - `src.infrastructure.observability.metrics-registry._jobLastRunGauge.collect.collectJobGauge() callback` (L140-L140) - Function
- `src/infrastructure/persistence/command-metrics.ts`
  - `src.infrastructure.persistence.command-metrics.PendingCommand` (L31-L34) - Interface
  - `src.infrastructure.persistence.command-metrics.observeDatabaseCommands` (L58-L88) - Class
  - `src.infrastructure.persistence.command-metrics.observeDatabaseCommands.client.on('commandStarted') callback` (L80-L85) - Function
  - `src.infrastructure.persistence.command-metrics.observeDatabaseCommands.client.on('commandSucceeded') callback` (L86-L86) - Function
  - `src.infrastructure.persistence.command-metrics.observeDatabaseCommands.client.on('commandFailed') callback` (L87-L87) - Function
- `src/infrastructure/persistence/job-store.ts`
  - `src.infrastructure.persistence.job-store.renewJobLease` (L156-L162) - Class
  - `src.infrastructure.persistence.job-store.renewJobLease.then() callback` (L162-L162) - Function
- `src/infrastructure/persistence/lease.ts`
  - `src.infrastructure.persistence.lease.listLeaseSummaries` (L110-L123) - Class
  - `src.infrastructure.persistence.lease.listLeaseSummaries.then() callback` (L116-L122) - Function
  - `src.infrastructure.persistence.lease.listLeaseSummaries.then() callback.rows.map() callback` (L117-L122) - Function
  - `src.infrastructure.persistence.lease.recordJobOutcome` (L218-L249) - Class
  - `src.infrastructure.persistence.lease.recordJobOutcome.catch() callback` (L238-L249) - Function
- `src/infrastructure/runtime/database.ts`
  - `src.infrastructure.runtime.database.start.attemptConnect` (L164-L200) - Class
  - `src.infrastructure.runtime.database.start.attemptConnect.then() callback` (L172-L199) - Function
  - `src.infrastructure.runtime.database.start.attemptConnect.then() callback.then() callback` (L198-L198) - Function
- `src/kernel/middlewares/authorizations.ts`
  - `src.kernel.middlewares.authorizations.FreshAuthOptions` (L1005-L1013) - Interface
- `src/kernel/translation.ts`
  - `src.kernel.translation.TranslationPort` (L66-L175) - Interface
  - `src.kernel.translation.TranslationWritePlan` (L188-L190) - Interface
- `src/modules/notes/analytics.ts`
  - `src.modules.notes.analytics.'@infrastructure/observability/analytics'.AnalyticsEventMap` (L18-L20) - Interface
- `src/modules/notes/audit.ts`
  - `src.modules.notes.audit.'@infrastructure/observability/audit'.AuditActionMap` (L18-L20) - Interface
- `src/modules/notes/factories.ts`
  - `src.modules.notes.factories.NoteOverrides` (L15-L28) - Interface
- `src/types/server-image.ts`
  - `src.types.server-image.ServerImageFields` (L10-L17) - Interface

### Process Boot Orchestration
The boot sequence that executes after the safety gates pass — the .then/.catch promise chains in src/main.ts, src/serve.ts, src/worker.ts, and scenarios/run-live.ts that wire up the application in the correct order. It owns the tracing-first boot, the development doubles loading, the createApp/createWorker construction, the signal handler registration, and the boot-failure teardown. It also carries the job-drain logic and the mailer integration. This is the orchestration layer: it sequences the boot steps and handles the failure path.

**Related Classes/Methods**:

- `scenarios.support.ephemeral-mongod.startInProcessMongod`:50-105

**Source Files:**

- `scenarios/run-live.ts`
  - `scenarios.run-live.then() callback.catch() callback` (L72-L72) - Function
  - `scenarios.run-live.catch() callback` (L74-L77) - Function
- `scenarios/support/ephemeral-mongod.ts`
  - `scenarios.support.ephemeral-mongod.startInProcessMongod` (L50-L105) - Class
  - `scenarios.support.ephemeral-mongod.catch() callback` (L93-L96) - Function
  - `scenarios.support.ephemeral-mongod.startInProcessMongod.catch() callback` (L100-L103) - Function
  - `scenarios.support.ephemeral-mongod.startInProcessMongod.finally() callback` (L104-L104) - Function
- `src/app/error-handling.ts`
  - `src.app.error-handling.installErrorHandling` (L228-L259) - Class
  - `src.app.error-handling.installErrorHandling.process.on('uncaughtException') callback` (L243-L258) - Function
- `src/infrastructure/adapters/cache.ts`
  - `src.infrastructure.adapters.cache.invalidateCacheTags` (L353-L406) - Class
  - `src.infrastructure.adapters.cache.invalidateCacheTags.then() callback` (L359-L395) - Function
  - `src.infrastructure.adapters.cache.invalidateCacheTags.then() callback.cacheTags.map() callback` (L368-L390) - Function
  - `src.infrastructure.adapters.cache.invalidateCacheTags.then() callback.cacheTags.map() callback.then() callback.then() callback` (L388-L388) - Function
  - `src.infrastructure.adapters.cache.invalidateCacheTags.then() callback.then() callback` (L391-L394) - Function
  - `src.infrastructure.adapters.cache.invalidateCacheTags.then() callback.then() callback.deleted.perTag.reduce() callback` (L392-L392) - Function
  - `src.infrastructure.adapters.cache.invalidateCacheTags.catch() callback` (L396-L405) - Function
  - `src.infrastructure.adapters.cache.invalidateCacheTagsLogged` (L418-L433) - Class
  - `src.infrastructure.adapters.cache.invalidateCacheTagsLogged.then() callback` (L419-L433) - Function
- `src/infrastructure/adapters/job-drain.ts`
  - `src.infrastructure.adapters.job-drain.DrainConsumer` (L42-L53) - Interface
  - `src.infrastructure.adapters.job-drain.DrainConsumer.handler` (L48-L48) - Method
  - `src.infrastructure.adapters.job-drain.renewWhile` (L95-L110) - Class
  - `src.infrastructure.adapters.job-drain.renewWhile.running.finally() callback` (L107-L109) - Function
  - `src.infrastructure.adapters.job-drain.runJob` (L118-L134) - Class
  - `src.infrastructure.adapters.job-drain.runJob.then() callback` (L127-L132) - Function
  - `src.infrastructure.adapters.job-drain.takeOne` (L143-L153) - Class
  - `src.infrastructure.adapters.job-drain.takeOne.then() callback` (L147-L153) - Function
  - `src.infrastructure.adapters.job-drain.takeOne.then() callback.then() callback` (L152-L152) - Function
  - `src.infrastructure.adapters.job-drain.loop.sweepIfDown` (L170-L179) - Class
  - `src.infrastructure.adapters.job-drain.loop.sweepIfDown.sweeps.map() callback` (L174-L174) - Function
  - `src.infrastructure.adapters.job-drain.loop.sweepIfDown.then() callback` (L174-L178) - Function
  - `src.infrastructure.adapters.job-drain.loop.turn.running` (L183-L202) - Class
  - `src.infrastructure.adapters.job-drain.loop.turn.running.catch() callback` (L185-L188) - Function
  - `src.infrastructure.adapters.job-drain.loop.turn.running.then() callback` (L189-L202) - Function
- `src/infrastructure/adapters/logger.ts`
  - `src.infrastructure.adapters.logger.Logger.error` (L56-L56) - Method
- `src/infrastructure/adapters/mailer.ts`
  - `src.infrastructure.adapters.mailer.enqueueEmail` (L217-L271) - Class
- `src/infrastructure/adapters/managed-connection.ts`
  - `src.infrastructure.adapters.managed-connection.UnavailabilityLatch` (L22-L28) - Interface
  - `src.infrastructure.adapters.managed-connection.unavailabilityLatch` (L38-L53) - Class
  - `src.infrastructure.adapters.managed-connection.unavailabilityLatch.report` (L42-L46) - Method
  - `src.infrastructure.adapters.managed-connection.unavailabilityLatch.clear` (L47-L51) - Method
  - `src.infrastructure.adapters.managed-connection.manageConnection.latch` (L184-L192) - Class
  - `src.infrastructure.adapters.managed-connection.manageConnection.latch.unavailabilityLatch() callback` (L184-L192) - Function
  - `src.infrastructure.adapters.managed-connection.manageConnection.NotConfigured` (L195-L195) - Class
  - `src.infrastructure.adapters.managed-connection.manageConnection.attempt.running` (L201-L221) - Class
  - `src.infrastructure.adapters.managed-connection.manageConnection.attempt.running.then() callback` (L202-L212) - Function
  - `src.infrastructure.adapters.managed-connection.manageConnection.attempt.running.catch() callback` (L213-L217) - Function
  - `src.infrastructure.adapters.managed-connection.manageConnection.attempt.running.finally() callback` (L218-L221) - Function
- `src/infrastructure/adapters/queue.ts`
  - `src.infrastructure.adapters.queue.unavailabilityLog.unavailabilityLatch() callback` (L116-L118) - Function
  - `src.infrastructure.adapters.queue.unavailabilityLog` (L116-L119) - Class
  - `src.infrastructure.adapters.queue.setupChannel` (L151-L204) - Class
  - `src.infrastructure.adapters.queue.setupChannel.ch.on('error') callback` (L168-L171) - Function
  - `src.infrastructure.adapters.queue.setupChannel.ch.on('close') callback` (L172-L201) - Function
  - `src.infrastructure.adapters.queue.setupChannel.ch.on('close') callback.retry` (L197-L199) - Class
  - `src.infrastructure.adapters.queue.setupChannel.ch.on('close') callback.retry.setTimeout() callback` (L197-L199) - Function
  - `src.infrastructure.adapters.queue.ensureConnecting` (L255-L297) - Class
  - `src.infrastructure.adapters.queue.ensureConnecting.then() callback` (L269-L291) - Function
  - `src.infrastructure.adapters.queue.ensureConnecting.then() callback.catch() callback` (L274-L274) - Function
  - `src.infrastructure.adapters.queue.ensureConnecting.then() callback.model.on('connect') callback` (L281-L285) - Function
  - `src.infrastructure.adapters.queue.ensureConnecting.then() callback.model.on('disconnect') callback` (L286-L289) - Function
  - `src.infrastructure.adapters.queue.retryLater` (L877-L913) - Class
  - `src.infrastructure.adapters.queue.retryLater.ch.sendToQueue() callback` (L895-L908) - Function
  - `src.infrastructure.adapters.queue.handleDelivery.settled` (L974-L1002) - Class
  - `src.infrastructure.adapters.queue.handleDelivery.settled.then() callback` (L976-L981) - Function
  - `src.infrastructure.adapters.queue.handleDelivery.settled.catch() callback` (L982-L1002) - Function
- `src/infrastructure/http/middlewares/cache.ts`
  - `src.infrastructure.http.middlewares.cache.CachedResponse` (L43-L50) - Interface
  - `src.infrastructure.http.middlewares.cache.invalidateCache` (L749-L766) - Class
  - `src.infrastructure.http.middlewares.cache.invalidateCache.<function>` (L750-L766) - Function
  - `src.infrastructure.http.middlewares.cache.invalidateCache.<function>.response.on('finish') callback` (L757-L763) - Function
- `src/infrastructure/http/middlewares/rate-limit.ts`
  - `src.infrastructure.http.middlewares.rate-limit.limiterLogger` (L217-L222) - Class
  - `src.infrastructure.http.middlewares.rate-limit.limiterLogger.warn` (L218-L219) - Method
  - `src.infrastructure.http.middlewares.rate-limit.limiterLogger.error` (L220-L221) - Method
  - `src.infrastructure.http.middlewares.rate-limit.BudgetCharge` (L312-L317) - Interface
- `src/infrastructure/persistence/job-store.ts`
  - `src.infrastructure.persistence.job-store.completeJob` (L169-L170) - Class
  - `src.infrastructure.persistence.job-store.completeJob.then() callback` (L170-L170) - Function
  - `src.infrastructure.persistence.job-store.retryJobLater` (L179-L189) - Class
  - `src.infrastructure.persistence.job-store.retryJobLater.then() callback` (L189-L189) - Function
- `src/infrastructure/runtime/after-commit.ts`
  - `src.infrastructure.runtime.after-commit.afterCommit` (L20-L31) - Class
  - `src.infrastructure.runtime.after-commit.afterCommit.catch() callback` (L28-L31) - Function
- `src/infrastructure/runtime/server-lifecycle.ts`
  - `src.infrastructure.runtime.server-lifecycle.failBoot` (L70-L76) - Class
  - `src.infrastructure.runtime.server-lifecycle.failBoot.catch() callback` (L74-L74) - Function
  - `src.infrastructure.runtime.server-lifecycle.failBoot.finally() callback` (L75-L75) - Function
  - `src.infrastructure.runtime.server-lifecycle.createShutdownHandler.<function>.forcedExitTimer` (L235-L239) - Class
  - `src.infrastructure.runtime.server-lifecycle.createShutdownHandler.<function>.forcedExitTimer.setTimeout() callback` (L235-L239) - Function
- `src/main.ts`
  - `src.main.then() callback` (L34-L34) - Function
  - `src.main.catch() callback` (L35-L41) - Function
- `src/serve.ts`
  - `src.serve.catch() callback` (L27-L27) - Function
- `src/worker.ts`
  - `src.worker.then() callback` (L40-L45) - Function
  - `src.worker.then() callback.catch() callback` (L44-L44) - Function
  - `src.worker.catch() callback` (L46-L52) - Function

### Managed Dependency Connections
The fail-open dependency lifecycle layer that the boot sequence establishes after the app is constructed. It owns the ManagedConnection abstraction, the limits-redis connection, the cache connection, the altcha provider, and the altcha-store. The architectural invariant is: unconfigured is a supported deployment, unreachable is a degraded one, and neither may turn a request into an error. This is the degrade gracefully layer: the app keeps serving without a cache rather than erroring, and budgets count in-process when the limits Redis is down.

**Related Classes/Methods**:

- `src.infrastructure.adapters.managed-connection.ManagedConnection`:116-159
- `src.infrastructure.adapters.limits-redis.connectionFor`:68-120
- `src.infrastructure.adapters.cache.cacheConnection`:38-71
- `src.infrastructure.adapters.antibot-providers.altcha.check`:111-132
- `src.infrastructure.adapters.antibot-providers.altcha-store.claim`:94-102

**Source Files:**

- `src/infrastructure/adapters/antibot-providers/altcha-store.ts`
  - `src.infrastructure.adapters.antibot-providers.altcha-store.claim` (L94-L102) - Class
  - `src.infrastructure.adapters.antibot-providers.altcha-store.claim.then() callback` (L101-L101) - Function
- `src/infrastructure/adapters/antibot-providers/altcha.ts`
  - `src.infrastructure.adapters.antibot-providers.altcha.issue` (L48-L62) - Class
  - `src.infrastructure.adapters.antibot-providers.altcha.issue.then() callback` (L59-L62) - Function
  - `src.infrastructure.adapters.antibot-providers.altcha.check` (L111-L132) - Class
  - `src.infrastructure.adapters.antibot-providers.altcha.check.then() callback.then() callback` (L126-L126) - Function
  - `src.infrastructure.adapters.antibot-providers.altcha.check.then() callback` (L130-L130) - Function
- `src/infrastructure/adapters/cache.ts`
  - `src.infrastructure.adapters.cache.cacheConnection` (L38-L71) - Class
  - `src.infrastructure.adapters.cache.cacheConnection.isReady` (L46-L46) - Method
  - `src.infrastructure.adapters.cache.cacheConnection.connect` (L47-L69) - Method
  - `src.infrastructure.adapters.cache.cacheConnection.connect.then() callback` (L68-L68) - Function
- `src/infrastructure/adapters/limits-redis.ts`
  - `src.infrastructure.adapters.limits-redis.connectionFor` (L68-L120) - Class
  - `src.infrastructure.adapters.limits-redis.connectionFor.connection` (L79-L109) - Class
  - `src.infrastructure.adapters.limits-redis.connectionFor.connection.isEnabled` (L87-L87) - Method
  - `src.infrastructure.adapters.limits-redis.connectionFor.connection.connect` (L88-L100) - Method
  - `src.infrastructure.adapters.limits-redis.connectionFor.connection.connect.then() callback` (L94-L98) - Function
  - `src.infrastructure.adapters.limits-redis.connectionFor.connection.isReady` (L101-L101) - Method
  - `src.infrastructure.adapters.limits-redis.connectionFor.connection.close` (L102-L105) - Method
  - `src.infrastructure.adapters.limits-redis.connectionFor.connection.onRecovered` (L106-L108) - Method
  - `src.infrastructure.adapters.limits-redis.connectionFor.forget` (L113-L116) - Method
  - `src.infrastructure.adapters.limits-redis.sendToLimits` (L133-L144) - Class
  - `src.infrastructure.adapters.limits-redis.sendToLimits.then() callback` (L136-L142) - Function
  - `src.infrastructure.adapters.limits-redis.sendToLimits.then() callback.catch() callback` (L137-L142) - Function
  - `src.infrastructure.adapters.limits-redis.claimLimitsKey` (L166-L180) - Class
  - `src.infrastructure.adapters.limits-redis.claimLimitsKey.then() callback` (L174-L174) - Function
  - `src.infrastructure.adapters.limits-redis.claimLimitsKey.catch() callback` (L175-L179) - Function
- `src/infrastructure/adapters/managed-connection.ts`
  - `src.infrastructure.adapters.managed-connection.ManagedConnectionOptions` (L64-L113) - Interface
  - `src.infrastructure.adapters.managed-connection.ManagedConnection` (L116-L159) - Interface
  - `src.infrastructure.adapters.managed-connection.manageConnection` (L168-L291) - Class
  - `src.infrastructure.adapters.managed-connection.get` (L236-L243) - Class
  - `src.infrastructure.adapters.managed-connection.manageConnection.get.catch() callback` (L242-L242) - Function
  - `src.infrastructure.adapters.managed-connection.manageConnection.state` (L249-L258) - Method
  - `src.infrastructure.adapters.managed-connection.manageConnection.forget` (L260-L262) - Method
  - `src.infrastructure.adapters.managed-connection.manageConnection.stop` (L266-L289) - Method
  - `src.infrastructure.adapters.managed-connection.manageConnection.stop.catch() callback` (L282-L282) - Function
  - `src.infrastructure.adapters.managed-connection.manageConnection.stop.finally() callback` (L283-L287) - Function
- `src/infrastructure/http/middlewares/rate-limit-store.ts`
  - `src.infrastructure.http.middlewares.rate-limit-store.lazyRedisStore` (L61-L115) - Class
  - `src.infrastructure.http.middlewares.rate-limit-store.lazyRedisStore.store` (L65-L104) - Class
  - `src.infrastructure.http.middlewares.rate-limit-store.lazyRedisStore.store.sendCommand` (L73-L73) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.lazyRedisStore.store.catch() callback` (L90-L99) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.lazyRedisStore.init` (L107-L109) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.lazyRedisStore.increment` (L110-L110) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.lazyRedisStore.decrement` (L111-L111) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.lazyRedisStore.resetKey` (L112-L112) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.lazyRedisStore.get` (L113-L113) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore` (L128-L174) - Class
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore.route` (L140-L162) - Class
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore.route.then() callback` (L145-L148) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore.route.catch() callback` (L149-L161) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore.init` (L165-L168) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore.increment` (L169-L169) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore.increment.route() callback` (L169-L169) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore.decrement` (L170-L170) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore.decrement.route() callback` (L170-L170) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore.decrement.then() callback` (L170-L170) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore.resetKey` (L171-L171) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore.resetKey.route() callback` (L171-L171) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore.resetKey.then() callback` (L171-L171) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore.get` (L172-L172) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.failoverStore.get.route() callback` (L172-L172) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.escalatingStore` (L248-L295) - Class
  - `src.infrastructure.http.middlewares.rate-limit-store.escalatingStore.init` (L270-L278) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.escalatingStore.increment` (L279-L287) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.escalatingStore.decrement` (L289-L289) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.escalatingStore.decrement.then() callback` (L289-L289) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.escalatingStore.resetKey` (L290-L293) - Method
  - `src.infrastructure.http.middlewares.rate-limit-store.escalatingStore.resetKey.map() callback` (L292-L292) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.escalatingStore.resetKey.then() callback` (L293-L293) - Function
- `src/infrastructure/http/middlewares/store-breaker.ts`
  - `src.infrastructure.http.middlewares.store-breaker.Breaker` (L16-L34) - Interface
  - `src.infrastructure.http.middlewares.store-breaker.createBreaker` (L42-L64) - Class
  - `src.infrastructure.http.middlewares.store-breaker.createBreaker.admit` (L47-L52) - Method
  - `src.infrastructure.http.middlewares.store-breaker.createBreaker.succeeded` (L53-L56) - Method
  - `src.infrastructure.http.middlewares.store-breaker.createBreaker.failed` (L57-L62) - Method
