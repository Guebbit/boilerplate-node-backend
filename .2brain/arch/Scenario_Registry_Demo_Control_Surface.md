---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Scenario_Registry_Demo_Control_Surface
---

```mermaid
graph LR
    Ephemeral_Infrastructure_DB_Maintenance_Scripts["Ephemeral Infrastructure & DB Maintenance Scripts"]
    Scenario_Registry_Seed_Restore_Core["Scenario Registry & Seed/Restore Core"]
    Demo_Live_Server_Entry_Points_Control_Surface_["Demo & Live Server Entry Points (Control Surface)"]
    Scenario_Registry_Seed_Restore_Core -- "Quiesces the broker and invokes DB maintenance during seeding" --> Ephemeral_Infrastructure_DB_Maintenance_Scripts
    Scenario_Registry_Seed_Restore_Core -- "Boots the application in-process via the AppExtension contract" --> Demo_Live_Server_Entry_Points_Control_Surface_
    Demo_Live_Server_Entry_Points_Control_Surface_ -- "Provisions disposable Mongo and broker gate for the runtime lifecycle" --> Ephemeral_Infrastructure_DB_Maintenance_Scripts
    Demo_Live_Server_Entry_Points_Control_Surface_ -- "Dispatches scenario build and restore through the REST control surface" --> Scenario_Registry_Seed_Restore_Core
```

## Details

The heart of the subsystem — the named-scenario registry and the two demo/live server entry points that consume it. scenarios/index.ts owns the SCENARIOS table, the Scenario contract (seed + pinned subjects), the isScenarioName type guard, DEFAULT_SCENARIO, and buildScenario(name) — the single call site both apply.ts and demo.ts use to seed. scenarios/apply.ts is the CLI seeder: bootAppInProcess() imports src/app, seed() enforces the non-empty-DB / --reset gate, empties the database, calls buildScenario, clears the cache, optionally writes a --describe-to report, and writes the seed marker. scenarios/run-server.ts and scenarios/run-live.ts boot the real app with an AppExtension that mounts the demo control surface via support/demo.ts, with demo-clock.ts and database-snapshot.ts providing the reset-from-memory and clock-skew primitives. This is the seed + serve node in the flow.

### Ephemeral Infrastructure & DB Maintenance Scripts
The disposable-infrastructure adapters and database-maintenance tooling the demo profile depends on. scenarios/support/ephemeral-mongo.ts resolves a Mongo to demo/test against — an external NODE_TEST_MONGO_URI or an in-process mongod. scenarios/support/live-broker.ts provides the live entry's RabbitMQ view with quiesce and purge operations implemented as the BrokerGate. The scripts/db/* tooling supplies the index-diff/sync, media, and job maintenance operations the profile's database lifecycle relies on.

**Related Classes/Methods**:

- `scenarios.support.ephemeral-mongo.startEphemeralMongo`:68-81
- `scripts.db.index-sync.applyIndexSync`:352-385
- `scenarios.support.live-broker.pendingOutbox`:236-237

**Source Files:**

- `scenarios/support/ephemeral-mongo.ts`
  - `scenarios.support.ephemeral-mongo.startEphemeralMongo` (L68-L81) - Class
  - `scenarios.support.ephemeral-mongo.startEphemeralMongo.stop` (L75-L75) - Method
- `scenarios/support/live-broker.ts`
  - `scenarios.support.live-broker.pendingOutbox` (L236-L237) - Class
  - `scenarios.support.live-broker.pendingOutbox.then() callback` (L237-L237) - Function
- `scripts/db/index-sync.ts`
  - `scripts.db.index-sync.ReplacedIndex` (L35-L40) - Interface
  - `scripts.db.index-sync.IndexDiff` (L45-L58) - Interface
  - `scripts.db.index-sync.IndexSyncOptions` (L63-L66) - Interface
  - `scripts.db.index-sync.RegisteredModel` (L88-L101) - Interface
  - `scripts.db.index-sync.UniqueIndex` (L106-L113) - Interface
  - `scripts.db.index-sync.findDuplicates.$match.keys.map() callback` (L167-L167) - Function
  - `scripts.db.index-sync.findDuplicates.$group._id.keys.map() callback` (L173-L173) - Function
  - `scripts.db.index-sync.storedIndexesOf` (L250-L260) - Class
  - `scripts.db.index-sync.storedIndexesOf.catch() callback` (L257-L260) - Function
  - `scripts.db.index-sync.applyIndexSync` (L352-L385) - Class
  - `scripts.db.index-sync.applyIndexSync.blocking.map() callback` (L359-L359) - Function
  - `scripts.db.index-sync.applyIndexSync.plan.filter() callback` (L365-L365) - Function
- `scripts/db/sync-indexes.ts`
  - `scripts.db.sync-indexes.describe` (L38-L53) - Class
  - `scripts.db.sync-indexes.describe.toCreate.map() callback` (L48-L48) - Function
  - `scripts.db.sync-indexes.describe.toReplace.map() callback` (L49-L49) - Function
  - `scripts.db.sync-indexes.describe.toDropRetired.map() callback` (L50-L50) - Function
  - `scripts.db.sync-indexes.describe.toDropUndeclared.map() callback` (L51-L51) - Function
  - `scripts.db.sync-indexes.describe.kept.map() callback` (L52-L52) - Function
  - `scripts.db.sync-indexes.report` (L56-L63) - Class
  - `scripts.db.sync-indexes.report.plan.map() callback` (L62-L62) - Function
  - `scripts.db.sync-indexes.sync` (L66-L93) - Class
  - `scripts.db.sync-indexes.sync.plan.some() callback` (L88-L88) - Function
  - `scripts.db.sync-indexes.runScript() callback` (L102-L102) - Function
- `scripts/db/sync-media.ts`
  - `scripts.db.sync-media.main` (L25-L39) - Class
  - `scripts.db.sync-media.then() callback` (L33-L33) - Function
  - `scripts.db.sync-media.main.then() callback` (L34-L38) - Function
  - `scripts.db.sync-media.runScript() callback` (L44-L44) - Function
- `scripts/ops/prepare-job.ts`
  - `scripts.ops.prepare-job.runJobWork` (L36-L47) - Class
  - `scripts.ops.prepare-job.runJobWork.run` (L37-L37) - Class
  - `scripts.ops.prepare-job.runJobWork.run.then() callback` (L37-L37) - Function
  - `scripts.ops.prepare-job.runJobWork.withLease() callback` (L43-L43) - Function
  - `scripts.ops.prepare-job.runJobWork.withLease() callback.then() callback` (L43-L43) - Function
  - `scripts.ops.prepare-job.runJobWork.then() callback` (L43-L46) - Function
- `scripts/ops/reencrypt.ts`
  - `scripts.ops.reencrypt.main` (L58-L77) - Class
  - `scripts.ops.reencrypt.main.then() callback` (L61-L77) - Function
  - `scripts.ops.reencrypt.main.then() callback.found.flatMap() callback` (L66-L67) - Function
  - `scripts.ops.reencrypt.main.then() callback.found.flatMap() callback.map() callback` (L67-L67) - Function
- `scripts/ops/run-job.ts`
  - `scripts.ops.run-job.execute` (L38-L43) - Class
  - `scripts.ops.run-job.then() callback` (L40-L40) - Function
  - `scripts.ops.run-job.execute.then() callback` (L43-L43) - Function
  - `scripts.ops.run-job.runScript() callback` (L77-L77) - Function
- `src/app/jobs.ts`
  - `src.app.jobs.appJobs` (L23-L53) - Class
  - `src.app.jobs.run` (L26-L38) - Method
  - `src.app.jobs.run.then() callback` (L34-L36) - Function
  - `src.app.jobs.appJobs.run` (L48-L51) - Method
  - `src.app.jobs.appJobs.run.then() callback` (L49-L51) - Function
- `src/app/process-boot.ts`
  - `src.app.process-boot.then() callback` (L39-L39) - Function
  - `src.app.process-boot.createStop` (L80-L110) - Class
  - `src.app.process-boot.createStop.<function>` (L88-L109) - Function
  - `src.app.process-boot.<function>.shutdownInfra() callback` (L97-L97) - Function
  - `src.app.process-boot.createStop.<function>.shutdownInfra() callback` (L98-L102) - Function
  - `src.app.process-boot.createStop.<function>.shutdownInfra() callback.modules.flatMap() callback` (L101-L101) - Function
  - `src.app.process-boot.createStop.<function>.shutdownInfra() callback.then() callback` (L102-L102) - Function
  - `src.app.process-boot.createStop.<function>.finally() callback` (L103-L106) - Function
- `src/infrastructure/adapters/filesystem.ts`
  - `src.infrastructure.adapters.filesystem.reapDirectory` (L154-L191) - Class
  - `src.infrastructure.adapters.filesystem.reapDirectory.catch() callback` (L156-L167) - Function
  - `src.infrastructure.adapters.filesystem.reapDirectory.then() callback` (L168-L190) - Function
  - `src.infrastructure.adapters.filesystem.reapDirectory.then() callback.entries.map() callback` (L170-L186) - Function
  - `src.infrastructure.adapters.filesystem.reapDirectory.then() callback.entries.map() callback.then() callback` (L173-L176) - Function
  - `src.infrastructure.adapters.filesystem.reapDirectory.then() callback.entries.map() callback.then() callback.then() callback` (L175-L175) - Function
  - `src.infrastructure.adapters.filesystem.reapDirectory.then() callback.entries.map() callback.catch() callback` (L178-L185) - Function
  - `src.infrastructure.adapters.filesystem.reapDirectory.then() callback.then() callback` (L187-L190) - Function
- `src/infrastructure/adapters/logger.ts`
  - `src.infrastructure.adapters.logger.Logger` (L45-L60) - Interface
  - `src.infrastructure.adapters.logger.Logger.info` (L50-L50) - Method
- `src/infrastructure/adapters/media-bucket.ts`
  - `src.infrastructure.adapters.media-bucket.FixtureSyncResult` (L36-L41) - Interface
  - `src.infrastructure.adapters.media-bucket.FIXTURE_FOLDERS.map() callback.then() callback` (L55-L65) - Function
  - `src.infrastructure.adapters.media-bucket.present.then() callback` (L97-L97) - Function
  - `src.infrastructure.adapters.media-bucket.serveBucketAsWebsite` (L130-L142) - Class
  - `src.infrastructure.adapters.media-bucket.serveBucketAsWebsite.then() callback` (L142-L142) - Function
- `src/infrastructure/adapters/queue.ts`
  - `src.infrastructure.adapters.queue.stopQueue` (L374-L408) - Class
  - `src.infrastructure.adapters.queue.stopQueue.then() callback.catch() callback` (L403-L403) - Function
  - `src.infrastructure.adapters.queue.stopQueue.then() callback` (L405-L405) - Function
  - `src.infrastructure.adapters.queue.stopQueue.catch() callback` (L406-L406) - Function
  - `src.infrastructure.adapters.queue.stopConsuming` (L425-L428) - Class
  - `src.infrastructure.adapters.queue.stopConsuming.catch() callback` (L427-L427) - Function
  - `src.infrastructure.adapters.queue.cancelConsumers` (L435-L440) - Class
  - `src.infrastructure.adapters.queue.cancelConsumers.tags.map() callback` (L439-L439) - Function
  - `src.infrastructure.adapters.queue.cancelConsumers.then() callback` (L439-L439) - Function
- `src/infrastructure/persistence/lease.ts`
  - `src.infrastructure.persistence.lease.LeaseDocument` (L38-L51) - Interface
  - `src.infrastructure.persistence.lease.LeaseSummary` (L94-L99) - Interface
  - `src.infrastructure.persistence.lease.acquireLease` (L135-L150) - Class
  - `src.infrastructure.persistence.lease.acquireLease.then() callback` (L145-L145) - Function
  - `src.infrastructure.persistence.lease.acquireLease.catch() callback` (L146-L149) - Function
  - `src.infrastructure.persistence.lease.releaseLease` (L170-L204) - Class
  - `src.infrastructure.persistence.lease.releaseLease.catch() callback` (L191-L204) - Function
  - `src.infrastructure.persistence.lease.withLease` (L263-L281) - Class
  - `src.infrastructure.persistence.lease.withLease.then() callback` (L270-L280) - Function
  - `src.infrastructure.persistence.lease.then() callback.then() callback.then() callback` (L274-L274) - Function
  - `src.infrastructure.persistence.lease.withLease.then() callback.then() callback` (L275-L278) - Function
  - `src.infrastructure.persistence.lease.withLease.then() callback.then() callback.then() callback` (L276-L278) - Function
- `src/infrastructure/runtime/database.ts`
  - `src.infrastructure.runtime.database.watchConnection` (L223-L232) - Class
  - `src.infrastructure.runtime.database.watchConnection.mongoose.connection.on('disconnected') callback` (L227-L229) - Function
  - `src.infrastructure.runtime.database.watchConnection.mongoose.connection.on('reconnected') callback` (L230-L230) - Function
  - `src.infrastructure.runtime.database.stopDatabase` (L241-L259) - Class
  - `src.infrastructure.runtime.database.stopDatabase.then() callback` (L247-L254) - Function
  - `src.infrastructure.runtime.database.stopDatabase.finally() callback` (L256-L258) - Function
- `src/infrastructure/runtime/server-lifecycle.ts`
  - `src.infrastructure.runtime.server-lifecycle.listenOn` (L49-L59) - Class
  - `src.infrastructure.runtime.server-lifecycle.listenOn.<function>` (L50-L59) - Function
  - `src.infrastructure.runtime.server-lifecycle.closeServer` (L121-L139) - Class
  - `src.infrastructure.runtime.server-lifecycle.closeServer.<function>` (L122-L139) - Function
  - `src.infrastructure.runtime.server-lifecycle.closeServer.<function>.cutTimer` (L123-L126) - Class
  - `src.infrastructure.runtime.server-lifecycle.closeServer.<function>.cutTimer.setTimeout() callback` (L124-L124) - Function
  - `src.infrastructure.runtime.server-lifecycle.closeServer.<function>.server.close() callback` (L130-L137) - Function
  - `src.infrastructure.runtime.server-lifecycle.shutdownInfra` (L154-L198) - Class
  - `src.infrastructure.runtime.server-lifecycle.shutdownInfra.then() callback` (L198-L198) - Function
  - `src.infrastructure.runtime.server-lifecycle.createShutdownHandler` (L211-L286) - Class
  - `src.infrastructure.runtime.server-lifecycle.createShutdownHandler.<function>` (L214-L285) - Function
  - `src.infrastructure.runtime.server-lifecycle.<function>.catch() callback` (L251-L251) - Function
  - `src.infrastructure.runtime.server-lifecycle.<function>.then() callback` (L265-L265) - Function
  - `src.infrastructure.runtime.server-lifecycle.createShutdownHandler.<function>.then() callback` (L266-L274) - Function
  - `src.infrastructure.runtime.server-lifecycle.createShutdownHandler.<function>.catch() callback` (L275-L284) - Function
  - `src.infrastructure.runtime.server-lifecycle.registerSignalHandlers` (L293-L306) - Class
  - `src.infrastructure.runtime.server-lifecycle.registerSignalHandlers.process.on('SIGTERM') callback` (L303-L303) - Function
  - `src.infrastructure.runtime.server-lifecycle.registerSignalHandlers.process.on('SIGINT') callback` (L305-L305) - Function
- `src/infrastructure/runtime/settle.ts`
  - `src.infrastructure.runtime.settle.settleWithin` (L14-L32) - Class
  - `src.infrastructure.runtime.settle.settleWithin.then() callback` (L29-L29) - Function
  - `src.infrastructure.runtime.settle.settleWithin.finally() callback` (L29-L30) - Function
- `src/kernel/outbox.ts`
  - `src.kernel.outbox.OutboxEventDocument` (L58-L78) - Interface
  - `src.kernel.outbox.OutboxRow` (L176-L183) - Interface
  - `src.kernel.outbox.RelayResult` (L186-L190) - Interface
  - `src.kernel.outbox.relayOutbox` (L408-L426) - Class
  - `src.kernel.outbox.nudgeOutbox.pass` (L438-L444) - Class
  - `src.kernel.outbox.nudgeOutbox.pass.catch() callback` (L438-L444) - Function
  - `src.kernel.outbox.OutboxAnnouncement` (L452-L459) - Interface
  - `src.kernel.outbox.settleOutboxNudges` (L533-L534) - Class
  - `src.kernel.outbox.settleOutboxNudges.then() callback` (L534-L534) - Function
  - `src.kernel.outbox.setOutboxPendingReader() callback` (L540-L540) - Function
- `src/kernel/registry.ts`
  - `src.kernel.registry.JobDeclaration` (L286-L320) - Interface

### Scenario Registry & Seed/Restore Core
The heart of the subsystem. Owns the named-scenario registry and the two consumers that seed from it: the CLI seeder and the in-memory restore machinery. scenarios/index.ts defines the SCENARIOS table, the Scenario contract, isScenarioName, DEFAULT_SCENARIO, and buildScenario(name) — the single seeding call site. scenarios/apply.ts is the CLI seeder that enforces the non-empty-DB / --reset gate, empties the database, calls buildScenario, clears the cache, and writes the seed marker. scenarios/support/database-snapshot.ts provides the reset-from-memory primitives shared by both the seeder and the demo control surface.

**Related Classes/Methods**:

- `scenarios.index.buildScenario`:72-76
- `scenarios.apply.seed`:100-185
- `scenarios.apply.bootAppInProcess`:92-97
- `scenarios.support.database-snapshot.captureDatabase`:106-114

**Source Files:**

- `scenarios/apply.ts`
  - `scenarios.apply.bootAppInProcess` (L92-L97) - Class
  - `scenarios.apply.bootAppInProcess.then() callback` (L93-L97) - Function
  - `scenarios.apply.seed` (L100-L185) - Function
  - `scenarios.apply.runScript() callback` (L213-L213) - Function
- `scenarios/index.ts`
  - `scenarios.index.Scenario` (L25-L31) - Interface
  - `scenarios.index.buildScenario` (L72-L76) - Class
  - `scenarios.index.buildScenario.then() callback` (L75-L75) - Function
- `scenarios/support/database-snapshot.ts`
  - `scenarios.support.database-snapshot.emptyDatabase` (L52-L57) - Class
  - `scenarios.support.database-snapshot.emptyDatabase.filter() callback` (L55-L55) - Function
  - `scenarios.support.database-snapshot.emptyDatabase.map() callback` (L56-L56) - Function
  - `scenarios.support.database-snapshot.emptyDatabase.then() callback` (L57-L57) - Function
  - `scenarios.support.database-snapshot.readSeedMarker` (L76-L80) - Class
  - `scenarios.support.database-snapshot.readSeedMarker.then() callback` (L80-L80) - Function
  - `scenarios.support.database-snapshot.writeSeedMarker` (L83-L87) - Class
  - `scenarios.support.database-snapshot.writeSeedMarker.then() callback` (L87-L87) - Function
  - `scenarios.support.database-snapshot.captureDatabase` (L106-L114) - Class
  - `scenarios.support.database-snapshot.captureDatabase.map() callback` (L108-L112) - Function
  - `scenarios.support.database-snapshot.captureDatabase.map() callback.then() callback` (L112-L112) - Function
  - `scenarios.support.database-snapshot.captureDatabase.then() callback` (L114-L114) - Function
  - `scenarios.support.database-snapshot.restoreDatabaseCopy` (L127-L138) - Class
  - `scenarios.support.database-snapshot.restoreDatabaseCopy.then() callback.filter() callback` (L132-L132) - Function
  - `scenarios.support.database-snapshot.restoreDatabaseCopy.then() callback.map() callback` (L133-L134) - Function
  - `scenarios.support.database-snapshot.restoreDatabaseCopy.then() callback` (L138-L138) - Function
- `scenarios/support/demo.ts`
  - `scenarios.support.demo.UnknownScenarioError` (L55-L60) - Class
  - `scenarios.support.demo.UnknownScenarioError.constructor` (L57-L59) - Constructor
  - `scenarios.support.demo.BrokerUnavailableError` (L76-L84) - Class
  - `scenarios.support.demo.BrokerUnavailableError.constructor` (L81-L83) - Constructor
  - `scenarios.support.demo.BrokerGate` (L90-L95) - Interface
  - `scenarios.support.demo.buildOnce` (L120-L140) - Class
  - `scenarios.support.demo.buildOnce.then() callback` (L121-L140) - Function
  - `scenarios.support.demo.buildOnce.then() callback.then() callback` (L130-L138) - Function
  - `scenarios.support.demo.buildOnce.then() callback.then() callback.then() callback` (L134-L138) - Function
  - `scenarios.support.demo.runRestore` (L159-L179) - Class
  - `scenarios.support.demo.runRestore.then() callback.then() callback` (L164-L166) - Function
  - `scenarios.support.demo.runRestore.then() callback` (L179-L179) - Function
  - `scenarios.support.demo.restoreScenario.outcome` (L194-L194) - Class
  - `scenarios.support.demo.restoreScenario.outcome.restoreQueue.then() callback` (L194-L194) - Function
  - `scenarios.support.demo.restoreScenario.outcome.then() callback` (L197-L197) - Function
- `scenarios/support/live-broker.ts`
  - `scenarios.support.live-broker.workQueues.waiting.work.map() callback` (L76-L76) - Function
  - `scenarios.support.live-broker.workQueues.parked.work.map() callback` (L77-L77) - Function
  - `scenarios.support.live-broker.onChannel` (L93-L113) - Class
  - `scenarios.support.live-broker.onChannel.then() callback` (L98-L113) - Function
  - `scenarios.support.live-broker.onChannel.then() callback.channel.on('error') callback` (L104-L104) - Function
  - `scenarios.support.live-broker.onChannel.then() callback.catch() callback` (L106-L109) - Function
  - `scenarios.support.live-broker.onChannel.then() callback.finally() callback` (L110-L112) - Function
  - `scenarios.support.live-broker.onChannel.then() callback.finally() callback.catch() callback` (L111-L111) - Function
  - `scenarios.support.live-broker.nonEmpty` (L122-L134) - Class
  - `scenarios.support.live-broker.nonEmpty.queues.map() callback` (L127-L132) - Function
  - `scenarios.support.live-broker.nonEmpty.queues.map() callback.onChannel() callback` (L128-L128) - Function
  - `scenarios.support.live-broker.nonEmpty.queues.map() callback.then() callback` (L132-L132) - Function
  - `scenarios.support.live-broker.nonEmpty.then() callback` (L134-L134) - Function
  - `scenarios.support.live-broker.nonEmpty.then() callback.depths.filter() callback` (L134-L134) - Function
  - `scenarios.support.live-broker.withConnection` (L143-L152) - Class
  - `scenarios.support.live-broker.withConnection.then() callback` (L150-L151) - Function
  - `scenarios.support.live-broker.withConnection.then() callback.finally() callback` (L151-L151) - Function
  - `scenarios.support.live-broker.withConnection.then() callback.finally() callback.catch() callback` (L151-L151) - Function
  - `scenarios.support.live-broker.ManagementTarget` (L155-L162) - Interface
  - `scenarios.support.live-broker.unacknowledged` (L203-L229) - Class
  - `scenarios.support.live-broker.unacknowledged.catch() callback` (L214-L216) - Function
  - `scenarios.support.live-broker.unacknowledged.then() callback` (L225-L228) - Function
  - `scenarios.support.live-broker.unacknowledged.then() callback.list.filter() callback` (L227-L227) - Function
  - `scenarios.support.live-broker.unacknowledged.then() callback.map() callback` (L228-L228) - Function
  - `scenarios.support.live-broker.createBrokerGate` (L246-L300) - Class
  - `scenarios.support.live-broker.purge` (L248-L248) - Method
  - `scenarios.support.live-broker.quiesce` (L248-L248) - Method
  - `scenarios.support.live-broker.createBrokerGate.quiesce` (L255-L277) - Method
  - `scenarios.support.live-broker.createBrokerGate.quiesce.withConnection() callback` (L256-L277) - Function
  - `scenarios.support.live-broker.createBrokerGate.quiesce.withConnection() callback.poll` (L258-L275) - Class
  - `scenarios.support.live-broker.createBrokerGate.quiesce.withConnection() callback.poll.then() callback` (L263-L275) - Function
  - `scenarios.support.live-broker.createBrokerGate.quiesce.withConnection() callback.poll.then() callback.then() callback` (L272-L273) - Function
  - `scenarios.support.live-broker.createBrokerGate.purge` (L278-L298) - Method
  - `scenarios.support.live-broker.createBrokerGate.purge.withConnection() callback` (L279-L284) - Function
  - `scenarios.support.live-broker.createBrokerGate.purge.withConnection() callback.map() callback` (L281-L282) - Function
  - `scenarios.support.live-broker.createBrokerGate.purge.withConnection() callback.map() callback.onChannel() callback` (L282-L282) - Function
  - `scenarios.support.live-broker.createBrokerGate.purge.then() callback` (L285-L298) - Function
  - `scenarios.support.live-broker.createBrokerGate.purge.then() callback.drained` (L288-L296) - Class
  - `scenarios.support.live-broker.createBrokerGate.purge.then() callback.drained.then() callback` (L289-L296) - Function
- `scripts/db/cache-clear.ts`
  - `scripts.db.cache-clear.runScript() callback` (L48-L48) - Function
- `scripts/db/index-sync.ts`
  - `scripts.db.index-sync.uniqueIndexes` (L138-L148) - Class
  - `scripts.db.index-sync.uniqueIndexes.flatMap() callback` (L139-L147) - Function
  - `scripts.db.index-sync.uniqueIndexes.flatMap() callback.filter() callback` (L142-L142) - Function
  - `scripts.db.index-sync.uniqueIndexes.flatMap() callback.map() callback` (L143-L147) - Function
  - `scripts.db.index-sync.findBlockingDuplicates.pending` (L207-L215) - Class
  - `scripts.db.index-sync.findBlockingDuplicates.pending.plan.flatMap() callback` (L210-L213) - Function
  - `scripts.db.index-sync.findBlockingDuplicates.pending.plan.flatMap() callback.toReplace.map() callback` (L211-L211) - Function
  - `scripts.db.index-sync.findBlockingDuplicates.pending.plan.flatMap() callback.map() callback` (L212-L212) - Function
  - `scripts.db.index-sync.classify.storedKeyOf` (L280-L284) - Class
  - `scripts.db.index-sync.classify.storedKeyOf.stored.flatMap() callback` (L281-L282) - Function
  - `scripts.db.index-sync.classify.at` (L292-L292) - Class
  - `scripts.db.index-sync.classify.at.created.findIndex() callback` (L292-L292) - Function
  - `scripts.db.index-sync.applyIndexSync.modelOf` (L363-L363) - Class
  - `scripts.db.index-sync.applyIndexSync.modelOf.map() callback` (L363-L363) - Function
  - `scripts.db.index-sync.applyIndexSync.drops` (L369-L373) - Class
  - `scripts.db.index-sync.applyIndexSync.drops.diff.toReplace.map() callback` (L370-L370) - Function
- `src/infrastructure/adapters/cache.ts`
  - `src.infrastructure.adapters.cache.clearCache` (L493-L529) - Class
  - `src.infrastructure.adapters.cache.clearCache.then() callback` (L496-L510) - Function
  - `src.infrastructure.adapters.cache.clearCache.then() callback.then() callback` (L506-L509) - Function
  - `src.infrastructure.adapters.cache.clearCache.catch() callback` (L511-L529) - Function
- `src/infrastructure/adapters/limits-redis.ts`
  - `src.infrastructure.adapters.limits-redis.buildLimitsClient` (L48-L58) - Class
  - `src.infrastructure.adapters.limits-redis.buildLimitsClient.redisClient.on('error') callback` (L55-L55) - Function
- `src/infrastructure/adapters/redis.ts`
  - `src.infrastructure.adapters.redis.closeRedisClient` (L124-L130) - Class
  - `src.infrastructure.adapters.redis.then() callback` (L127-L127) - Function
  - `src.infrastructure.adapters.redis.closeRedisClient.then() callback` (L128-L128) - Function
- `src/infrastructure/http/middlewares/rate-limit-store.ts`
  - `src.infrastructure.http.middlewares.rate-limit-store.resetMemoryRateLimitCounters` (L190-L192) - Class
  - `src.infrastructure.http.middlewares.rate-limit-store.resetMemoryRateLimitCounters.map() callback` (L191-L191) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.clearRateLimitCounters` (L347-L365) - Class
  - `src.infrastructure.http.middlewares.rate-limit-store.clearRateLimitCounters.then() callback` (L357-L357) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.clearRateLimitCounters.catch() callback` (L358-L363) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.clearRateLimitCounters.finally() callback` (L364-L364) - Function

### Demo & Live Server Entry Points (Control Surface)
The two runtime entry points that consume the registry and expose the demo control surface. scenarios/run-server.ts boots the real app against an in-memory MongoDB with cache/queue disabled, and scenarios/run-live.ts boots it against real Mongo/Redis/RabbitMQ with a worker beside it. Both hand createApp an AppExtension whose install mounts the control surface via support/demo.ts and whose afterBoot builds the first scenario. scenarios/support/demo-clock.ts provides the clock-skew primitive that the /__test/clock routes drive, and src/app.ts's AppExtension/AppInstance/AppInstance are the extension contract the entries plug into.

**Related Classes/Methods**:

- `scenarios.support.demo.installDemo`:247-346
- `scenarios.support.demo-clock.installDemoClock`:64-87
- `src.app.AppExtension`:85-98

**Source Files:**

- `scenarios/run-live.ts`
  - `scenarios.run-live.then() callback` (L58-L73) - Function
- `scenarios/run-server.ts`
  - `scenarios.run-server.poll.then() callback` (L155-L155) - Function
  - `scenarios.run-server.then() callback` (L167-L268) - Function
  - `scenarios.run-server.then() callback.process.once() callback.catch() callback` (L179-L185) - Function
  - `scenarios.run-server.then() callback.process.once() callback.then() callback` (L186-L186) - Function
  - `scenarios.run-server.then() callback.then() callback.extension.install` (L257-L259) - Method
  - `scenarios.run-server.then() callback.then() callback.extension.afterBoot` (L260-L260) - Method
  - `scenarios.run-server.catch() callback` (L269-L272) - Function
- `scenarios/support/demo-clock.ts`
  - `scenarios.support.demo-clock.DemoClock` (L21-L35) - Interface
  - `scenarios.support.demo-clock.installDemoClock` (L64-L87) - Class
  - `scenarios.support.demo-clock.installDemoClock.uninstall` (L74-L74) - Method
  - `scenarios.support.demo-clock.installDemoClock.now` (L75-L75) - Method
  - `scenarios.support.demo-clock.installDemoClock.offsetMs` (L76-L76) - Method
  - `scenarios.support.demo-clock.installDemoClock.advance` (L77-L82) - Method
  - `scenarios.support.demo-clock.installDemoClock.reset` (L83-L85) - Method
- `scenarios/support/demo.ts`
  - `scenarios.support.demo.ScenarioCopy` (L63-L70) - Interface
  - `scenarios.support.demo.then() callback.then() callback` (L129-L129) - Function
  - `scenarios.support.demo.then() callback.then() callback.then() callback` (L133-L133) - Function
  - `scenarios.support.demo.restoreScenario` (L193-L200) - Class
  - `scenarios.support.demo.outcome.then() callback` (L196-L196) - Function
  - `scenarios.support.demo.jobLevers` (L237-L238) - Class
  - `scenarios.support.demo.jobLevers.jobs.map() callback` (L238-L238) - Function
  - `scenarios.support.demo.installDemo` (L247-L346) - Class
  - `scenarios.support.demo.installDemo.app.post('/__test/restore') callback` (L255-L282) - Function
  - `scenarios.support.demo.installDemo.app.post('/__test/restore') callback.then() callback` (L264-L264) - Function
  - `scenarios.support.demo.installDemo.app.post('/__test/restore') callback.catch() callback` (L265-L281) - Function
  - `scenarios.support.demo.installDemo.app.get('/__test/scenario') callback` (L284-L286) - Function
  - `scenarios.support.demo.installDemo.app.get('/__test/clock') callback` (L288-L292) - Function
  - `scenarios.support.demo.installDemo.app.post('/__test/clock') callback` (L294-L306) - Function
  - `scenarios.support.demo.installDemo.app.get('/__test/jobs') callback` (L308-L310) - Function
  - `scenarios.support.demo.installDemo.app.post('/__test/jobs/:name') callback` (L312-L333) - Function
  - `scenarios.support.demo.installDemo.app.post('/__test/jobs/:name') callback.then() callback` (L317-L327) - Function
  - `scenarios.support.demo.installDemo.app.post('/__test/jobs/:name') callback.then() callback.then() callback` (L324-L326) - Function
  - `scenarios.support.demo.installDemo.app.post('/__test/jobs/:name') callback.catch() callback` (L328-L332) - Function
  - `scenarios.support.demo.installDemo.app.get('/__test/emails') callback` (L343-L345) - Function
- `scripts/run-script.ts`
  - `scripts.run-script.refuseToRun` (L33-L49) - Class
  - `scripts.run-script.then() callback` (L40-L40) - Function
  - `scripts.run-script.refuseToRun.then() callback` (L41-L47) - Function
  - `scripts.run-script.runScript` (L107-L127) - Class
  - `scripts.run-script.runScript.then() callback` (L126-L126) - Function
- `src/app.ts`
  - `src.app.AppInstance` (L57-L78) - Interface
  - `src.app.AppExtension` (L85-L98) - Interface
  - `src.app.AppOptions` (L101-L113) - Interface
  - `src.app.start.then() callback` (L151-L151) - Function
  - `src.app.createApp.start.then() callback` (L152-L175) - Function
  - `src.app.createApp.start.then() callback.then() callback` (L162-L174) - Function
  - `src.app.stop.createStop() callback` (L180-L180) - Function
  - `src.app.createApp.stop.createStop() callback` (L182-L184) - Function
- `src/app/development-doubles.ts`
  - `src.app.development-doubles.loadDevelopmentDoubles` (L33-L49) - Class
  - `src.app.development-doubles.loadDevelopmentDoubles.catch() callback` (L39-L44) - Function
  - `src.app.development-doubles.then() callback` (L46-L46) - Function
  - `src.app.development-doubles.loadDevelopmentDoubles.then() callback` (L47-L47) - Function
