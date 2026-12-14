---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Mutation_Test_Orchestration_CI_Scheduling
---

```mermaid
graph LR
    Local_Sweep_Execution_Baseline_Ratchet["Local Sweep Execution & Baseline Ratchet"]
    Shard_Packing_Local_Selection_Policy["Shard Packing & Local Selection Policy"]
    GitHub_Wave_Planner_Shard_Merge_CI_Ops_Glue["GitHub Wave Planner, Shard Merge & CI/Ops Glue"]
    Local_Sweep_Execution_Baseline_Ratchet -- "Delegates shard planning to pure packing & selection policy" --> Shard_Packing_Local_Selection_Policy
    Local_Sweep_Execution_Baseline_Ratchet -- "Downloads CI merge artifact via shared REPORT_ARTIFACT name contract" --> GitHub_Wave_Planner_Shard_Merge_CI_Ops_Glue
    GitHub_Wave_Planner_Shard_Merge_CI_Ops_Glue -- "Consumes baseline scoring to rank weakest files in merge summary" --> Local_Sweep_Execution_Baseline_Ratchet
```

## Details

The mutation-testing pipeline's planning and execution machinery: local full-sweep sharding by line count, the GitHub wave planner (shards to waves to backlog with timeout-driven re-splitting), baseline/regression comparison, shard merge, and the surrounding CI/ops glue (Stryker config, run-diff, run-shards, pull-report, local policy, stale-generated-file hooks, and reencrypt/pairing sync jobs).

### Local Sweep Execution & Baseline Ratchet
The local full-sweep runner and the per-file mutation ratchet that both sweeps converge on. run-shards.ts drives npm run mutation:full: it walks the real mutate scope, bin-packs it into shards, selects the outstanding ones via the local policy, runs Stryker per shard, and banks each report under tmp/reports/mutation-shards/<shardLines>/<name>/. When the scope closes it folds the reports into mutation-baseline.json through --merge (never lowering a score). baseline.ts is the ratchet itself: it reads Stryker's JSON report, computes per-file scores (excluding non-viable mutants, treating Timeout as killed), and compares against the committed baseline with a small tolerance to absorb the timeout/survivor race. pull-report.ts and github-artifacts.ts bring the newest GitHub sweep's merged report home and fold it into the same baseline, so the local and CI paths share one source of truth. reencrypt.ts and sync-to-frontend.ts are the surrounding ops jobs (re-encrypting at-rest secrets, and pushing the produced shared files to the paired frontend).

**Related Classes/Methods**:

- `scripts.mutation.run-shards.main.recorded`
- `scripts.mutation.baseline.scoresFromReport.scored`
- `scripts.mutation.baseline.formatRegressions.regressed`
- `scripts.mutation.github-artifacts.newestReport.fromMain`:54-56

**Source Files:**

- `scripts/mutation/baseline.ts`
  - `scripts.mutation.baseline.scoresFromReport.scored` (L87-L87) - Class
  - `scripts.mutation.baseline.scoresFromReport.scored.mutants.filter() callback` (L87-L87) - Function
  - `scripts.mutation.baseline.formatRegressions.regressed` (L284-L284) - Class
  - `scripts.mutation.baseline.formatRegressions.regressed.comparisons.filter() callback` (L284-L284) - Function
- `scripts/mutation/github-artifacts.ts`
  - `scripts.mutation.github-artifacts.newestReport.fromMain` (L54-L56) - Class
  - `scripts.mutation.github-artifacts.newestReport.fromMain.named.filter() callback` (L55-L55) - Function
- `scripts/mutation/pull-report.ts`
  - `scripts.mutation.pull-report.missingMessage.named` (L98-L98) - Class
  - `scripts.mutation.pull-report.missingMessage.named.artifacts.filter() callback` (L98-L98) - Function
  - `scripts.mutation.pull-report.missingMessage.named.map() callback` (L108-L108) - Function
- `scripts/mutation/run-shards.ts`
  - `scripts.mutation.run-shards.main.recorded` (L197-L197) - Class
  - `scripts.mutation.run-shards.main.recorded.shards.filter() callback` (L197-L197) - Function
- `scripts/ops/reencrypt.ts`
  - `scripts.ops.reencrypt.runAll` (L48-L55) - Class
  - `scripts.ops.reencrypt.runAll.then() callback` (L54-L54) - Function
  - `scripts.ops.reencrypt.then() callback` (L60-L60) - Function
  - `scripts.ops.reencrypt.then() callback.found` (L66-L68) - Class
- `scripts/pairing/sync-to-frontend.ts`
  - `scripts.pairing.sync-to-frontend.list` (L157-L158) - Class
  - `scripts.pairing.sync-to-frontend.list.items.map() callback` (L158-L158) - Function
- `src/infrastructure/observability/analytics/index.ts`
  - `src.infrastructure.observability.analytics.index.AnalyticsEventMap` (L27-L27) - Interface
  - `src.infrastructure.observability.analytics.index.AnalyticsEvent` (L44-L65) - Interface
  - `src.infrastructure.observability.analytics.index.AnalyticsProvider` (L87-L123) - Interface
  - `src.infrastructure.observability.analytics.index.AnalyticsProvider.capture` (L95-L95) - Method
  - `src.infrastructure.observability.analytics.index.AnalyticsProvider.configured` (L103-L103) - Method
  - `src.infrastructure.observability.analytics.index.AnalyticsProvider.forget` (L114-L114) - Method
  - `src.infrastructure.observability.analytics.index.AnalyticsProvider.shutdown` (L122-L122) - Method
  - `src.infrastructure.observability.analytics.index.shutdownAnalytics` (L238-L247) - Class
  - `src.infrastructure.observability.analytics.index.shutdownAnalytics.then() callback` (L240-L246) - Function
- `src/infrastructure/observability/analytics/none.ts`
  - `src.infrastructure.observability.analytics.none.noneAnalyticsProvider` (L14-L34) - Class
  - `src.infrastructure.observability.analytics.none.noneAnalyticsProvider.capture` (L17-L19) - Method
  - `src.infrastructure.observability.analytics.none.noneAnalyticsProvider.forget` (L22-L24) - Method
  - `src.infrastructure.observability.analytics.none.noneAnalyticsProvider.configured` (L27-L29) - Method
  - `src.infrastructure.observability.analytics.none.noneAnalyticsProvider.shutdown` (L31-L33) - Method
- `src/infrastructure/observability/analytics/posthog.ts`
  - `src.infrastructure.observability.analytics.posthog.BulkDeleteResponse` (L58-L61) - Interface
  - `src.infrastructure.observability.analytics.posthog.posthogAnalyticsProvider` (L82-L180) - Class
  - `src.infrastructure.observability.analytics.posthog.posthogAnalyticsProvider.configured` (L85-L87) - Method
  - `src.infrastructure.observability.analytics.posthog.posthogAnalyticsProvider.capture` (L89-L117) - Method
  - `src.infrastructure.observability.analytics.posthog.posthogAnalyticsProvider.forget` (L127-L159) - Method
  - `src.infrastructure.observability.analytics.posthog.posthogAnalyticsProvider.forget.then() callback` (L147-L158) - Function
  - `src.infrastructure.observability.analytics.posthog.posthogAnalyticsProvider.forget.then() callback.then() callback` (L154-L157) - Function
  - `src.infrastructure.observability.analytics.posthog.posthogAnalyticsProvider.shutdown` (L165-L179) - Method
- `src/infrastructure/observability/analytics/umami.ts`
  - `src.infrastructure.observability.analytics.umami.umamiAnalyticsProvider` (L84-L189) - Class
  - `src.infrastructure.observability.analytics.umami.umamiAnalyticsProvider.configured` (L91-L93) - Method
  - `src.infrastructure.observability.analytics.umami.umamiAnalyticsProvider.capture` (L95-L174) - Method
  - `src.infrastructure.observability.analytics.umami.umamiAnalyticsProvider.capture.then() callback` (L150-L164) - Function
  - `src.infrastructure.observability.analytics.umami.umamiAnalyticsProvider.capture.catch() callback` (L165-L173) - Function
  - `src.infrastructure.observability.analytics.umami.umamiAnalyticsProvider.forget` (L177-L179) - Method
  - `src.infrastructure.observability.analytics.umami.umamiAnalyticsProvider.shutdown` (L186-L188) - Method
- `src/infrastructure/observability/audit.ts`
  - `src.infrastructure.observability.audit.AuditActionMap` (L38-L40) - Interface
  - `src.infrastructure.observability.audit.AuditEvent` (L74-L128) - Interface
  - `src.infrastructure.observability.audit.AuditEntry` (L134-L139) - Interface

### Shard Packing & Local Selection Policy
The pure planning core of the local sweep: how the mutate scope becomes shards, and which shards an evening actually runs. sharding.ts defines the Shard shape and packIntoShards, a largest-file-first greedy bin-packer that balances shards by line count against TARGET_LINES_PER_SHARD (600, measured from a real run). local-policy.ts is the resumability rule: given the shards and the set already recorded on disk, it returns { run, done } after applying --only, --limit, and --force. This group also carries the shared domain primitives and persistence contracts that the rest of the subsystem (and the wider project) lean on: time.ts (zone-aware day/year helpers and the canonical minute/hour/day constants), money-field.ts (the money value type), create-repository.ts (the generic Mongoose repository factory with SearchSpec, FindAllOptions, PaginatedResult), and changes.ts (the SetAndUnset change-set shape). These are the 'below every tier' building blocks that keep the mutation tooling and the application code on the same ruler.

**Related Classes/Methods**:

- `scripts.mutation.local-policy.ShardSelection`:14-19
- `src.infrastructure.persistence.create-repository.SearchSpec`:77-117

**Source Files:**

- `scripts/mutation/local-policy.ts`
  - `scripts.mutation.local-policy.ShardSelection` (L14-L19) - Interface
  - `scripts.mutation.local-policy.done` (L48-L48) - Class
- `scripts/mutation/sharding.ts`
  - `scripts.mutation.sharding.Shard` (L18-L25) - Interface
  - `scripts.mutation.sharding.packIntoShards.totalLines` (L51-L51) - Class
  - `scripts.mutation.sharding.packIntoShards.totalLines.files.reduce() callback` (L51-L51) - Function
  - `scripts.mutation.sharding.packIntoShards.bins` (L53-L56) - Class
  - `scripts.mutation.sharding.packIntoShards.bins.Array.from() callback` (L53-L56) - Function
  - `scripts.mutation.sharding.packIntoShards.bins.map() callback` (L66-L70) - Function
- `scripts/pairing/spec-identity.ts`
  - `scripts.pairing.spec-identity.formatSharedFileProblems.lines` (L212-L228) - Class
  - `scripts.pairing.spec-identity.formatSharedFileProblems.lines.problems.map() callback` (L212-L228) - Function
- `src/domain-primitives/time.ts`
  - `src.domain-primitives.time.dayInZone.field` (L80-L81) - Class
  - `src.domain-primitives.time.dayInZone.field.parts.find() callback` (L81-L81) - Function
- `src/infrastructure/persistence/changes.ts`
  - `src.infrastructure.persistence.changes.SetAndUnset` (L19-L24) - Interface
  - `src.infrastructure.persistence.changes.setAndUnset.$unset` (L37-L39) - Class
  - `src.infrastructure.persistence.changes.setAndUnset.$unset.entries.filter() callback` (L38-L38) - Function
  - `src.infrastructure.persistence.changes.setAndUnset.$unset.map() callback` (L38-L38) - Function
- `src/infrastructure/persistence/create-repository.ts`
  - `src.infrastructure.persistence.create-repository.FindAllOptions` (L56-L67) - Interface
  - `src.infrastructure.persistence.create-repository.SearchSpec` (L77-L117) - Interface
  - `src.infrastructure.persistence.create-repository.PaginatedResult` (L256-L259) - Interface
  - `src.infrastructure.persistence.create-repository.RepositoryOptions` (L262-L271) - Interface
  - `src.infrastructure.persistence.create-repository.createRepository.normalize.transformed.items.map() callback` (L421-L422) - Function
  - `src.infrastructure.persistence.create-repository.createRepository.normalize.transformed` (L421-L423) - Class
  - `src.infrastructure.persistence.create-repository.findByIds` (L470-L473) - Class
  - `src.infrastructure.persistence.create-repository.createRepository.findByIds.then() callback` (L471-L472) - Function
  - `src.infrastructure.persistence.create-repository.createRepository.findByIds.then() callback._id.$in.ids.map() callback` (L472-L472) - Function
  - `src.infrastructure.persistence.create-repository.save` (L492-L497) - Class
  - `src.infrastructure.persistence.create-repository.createRepository.save.fencedSave() callback` (L497-L497) - Function
  - `src.infrastructure.persistence.create-repository.deleteOne` (L510-L515) - Class
  - `src.infrastructure.persistence.create-repository.createRepository.deleteOne.checkedDelete() callback` (L514-L514) - Function
  - `src.infrastructure.persistence.create-repository.search` (L526-L569) - Class
  - `src.infrastructure.persistence.create-repository.createRepository.search.total.then() callback` (L558-L567) - Function
  - `src.infrastructure.persistence.create-repository.createRepository.search.total.then() callback.then() callback` (L564-L567) - Function
- `src/infrastructure/persistence/job-store.ts`
  - `src.infrastructure.persistence.job-store.stringsOf` (L221-L227) - Class
  - `src.infrastructure.persistence.job-store.stringsOf.value.flatMap() callback` (L223-L223) - Function
  - `src.infrastructure.persistence.job-store.stringsOf.flatMap() callback` (L225-L225) - Function
  - `src.infrastructure.persistence.job-store.deleteJobsMentioning` (L263-L294) - Class
  - `src.infrastructure.persistence.job-store.deleteJobsMentioning.then() callback.rows.filter() callback` (L277-L282) - Function
  - `src.infrastructure.persistence.job-store.deleteJobsMentioning.then() callback.rows.filter() callback.addresses.some() callback` (L279-L280) - Function
  - `src.infrastructure.persistence.job-store.deleteJobsMentioning.then() callback.rows.filter() callback.addresses.some() callback.texts.some() callback` (L280-L280) - Function
  - `src.infrastructure.persistence.job-store.deleteJobsMentioning.then() callback.map() callback` (L283-L283) - Function
  - `src.infrastructure.persistence.job-store.deleteJobsMentioning.then() callback` (L285-L292) - Function
  - `src.infrastructure.persistence.job-store.deleteJobsMentioning.then() callback.then() callback` (L292-L292) - Function
- `src/infrastructure/persistence/money-field.ts`
  - `src.infrastructure.persistence.money-field.MoneyPathOptions` (L82-L89) - Interface
  - `src.infrastructure.persistence.money-field.moneyPath.validate.message` (L123-L124) - Method
  - `src.infrastructure.persistence.money-field.WalkableSchemaType` (L154-L157) - Interface
  - `src.infrastructure.persistence.money-field.MoneyWalkableSchema` (L160-L162) - Interface
- `src/infrastructure/persistence/revision-plugin.ts`
  - `src.infrastructure.persistence.revision-plugin.stampsUpdatedAt` (L65-L70) - Class
  - `src.infrastructure.persistence.revision-plugin.stampsUpdatedAt.setters.map() callback` (L66-L67) - Function
  - `src.infrastructure.persistence.revision-plugin.stampsUpdatedAt.setters` (L66-L68) - Class
  - `src.infrastructure.persistence.revision-plugin.stampsUpdatedAt.setters.some() callback` (L69-L69) - Function
  - `src.infrastructure.persistence.revision-plugin.incrementOnUpdate` (L81-L99) - Function
  - `src.infrastructure.persistence.revision-plugin.revisionPlugin` (L109-L126) - Class
  - `src.infrastructure.persistence.revision-plugin.revisionPlugin.flagEdit` (L116-L122) - Function
- `src/infrastructure/persistence/serialize.ts`
  - `src.infrastructure.persistence.serialize.SerializableSchema` (L54-L56) - Interface
- `src/infrastructure/persistence/translatable-columns.ts`
  - `src.infrastructure.persistence.translatable-columns.translatableColumnsOf.sourceOf.row` (L65-L73) - Class
  - `src.infrastructure.persistence.translatable-columns.translatableColumnsOf.sourceOf.row.fields.map() callback` (L69-L69) - Function

### GitHub Wave Planner, Shard Merge & CI/Ops Glue
The GitHub sweep's planner and the merge that folds its shards back into one report, plus the surrounding CI/ops glue. ci/waves.ts is the wave planner: it sizes the scope into Units (whole files or line slices), packs them into CiShards bounded by MAX_SHARDS_PER_WAVE (256) and SHARD_LINES (200), and — when a shard times out — re-splits it by SPLIT_FACTOR (4) into the next wave's backlog, giving up only after MAX_ERROR_RETRIES non-timeout failures. ci/merge.ts is the fold: it merges every shard's Stryker report into one StrykerReport, re-keying test ids by file+name+line, resolving slice-edge mutants (first report wins), and reporting incompleteFiles that no finished shard covered so the ratchet records nothing for them. Around this core sit the CI/ops hooks: k8s/drill.ts (the rolling-restart + NetworkPolicy drill run by rig.sh), scripts/hooks/stale-generated-files.ts (the pre-commit 'refuse a stale generated file' check that exports the index to a scratch tree, regenerates, and diffs), and the config.ts / database.ts slices that wire the app's config and persistence for the CI environment.

**Related Classes/Methods**:

- `scripts.mutation.ci.merge.MergeResult`:70-75

**Source Files:**

- `k8s/drill.ts`
  - `k8s.drill.checkOldPods.gaps` (L269-L272) - Class
  - `k8s.drill.checkOldPods.gaps.rows.map() callback` (L269-L272) - Function
- `scripts/eslint/no-persistence-imports.ts`
  - `scripts.eslint.no-persistence-imports.noPersistenceImports.create.ImportDeclaration.name.find() callback` (L113-L114) - Function
  - `scripts.eslint.no-persistence-imports.noPersistenceImports.create.ImportDeclaration.name` (L113-L115) - Class
  - `scripts.eslint.no-persistence-imports.noPersistenceImports.create.ImportDeclaration.name.find() callback.bindings.some() callback` (L114-L114) - Function
- `scripts/hooks/stale-generated-files.ts`
  - `scripts.hooks.stale-generated-files.StaleGeneratedOptions` (L23-L37) - Interface
  - `scripts.hooks.stale-generated-files.paths` (L58-L58) - Class
  - `scripts.hooks.stale-generated-files.paths.filter() callback` (L58-L58) - Function
- `scripts/mutation/ci/merge.ts`
  - `scripts.mutation.ci.merge.ReportMutant` (L21-L39) - Interface
  - `scripts.mutation.ci.merge.ReportTest` (L42-L50) - Interface
  - `scripts.mutation.ci.merge.StrykerReport` (L53-L59) - Interface
  - `scripts.mutation.ci.merge.ShardReport` (L62-L67) - Interface
  - `scripts.mutation.ci.merge.MergeResult` (L70-L75) - Interface
  - `scripts.mutation.ci.merge.mergeTests.idMaps` (L126-L142) - Class
  - `scripts.mutation.ci.merge.mergeTests.idMaps.reports.map() callback` (L126-L142) - Function
  - `scripts.mutation.ci.merge.FileMutants` (L151-L158) - Interface
  - `scripts.mutation.ci.merge.mergeReports.incomplete.finished.map() callback` (L194-L194) - Function
  - `scripts.mutation.ci.merge.overlayReport.files.kept.map() callback` (L255-L255) - Function
  - `scripts.mutation.ci.merge.overlayReport.files.map() callback` (L257-L268) - Function
  - `scripts.mutation.ci.merge.overlayReport.files.map() callback.mutants.entry.mutants.map() callback` (L261-L266) - Function
- `scripts/mutation/ci/waves.ts`
  - `scripts.mutation.ci.waves.packUnits.slices` (L128-L128) - Class
  - `scripts.mutation.ci.waves.packUnits.slices.map() callback` (L128-L128) - Function
  - `scripts.mutation.ci.waves.packUnits.slices.units.filter() callback` (L128-L128) - Function
- `scripts/mutation/local-policy.ts`
  - `scripts.mutation.local-policy.selectShards.asked` (L47-L47) - Class
  - `scripts.mutation.local-policy.selectShards.asked.shards.filter() callback` (L47-L47) - Function
  - `scripts.mutation.local-policy.selectShards.done.asked.filter() callback` (L48-L48) - Function
- `src/app/config.ts`
  - `src.app.config.APP_CONFIG_SLICES` (L93-L123) - Class
  - `src.app.config.APP_CONFIG_SLICES.map() callback` (L123-L123) - Function
- `src/infrastructure/runtime/database.ts`
  - `src.infrastructure.runtime.database.uriSetsServerSelectionTimeout` (L99-L105) - Class
  - `src.infrastructure.runtime.database.uriSetsServerSelectionTimeout.some() callback` (L103-L103) - Function
  - `src.infrastructure.runtime.database.attemptConnect.then() callback` (L171-L171) - Function
- `src/infrastructure/runtime/otel-sdk.ts`
  - `src.infrastructure.runtime.otel-sdk.redactUrlSecrets.query` (L160-L164) - Class
  - `src.infrastructure.runtime.otel-sdk.redactUrlSecrets.query.map() callback` (L163-L163) - Function
  - `src.infrastructure.runtime.otel-sdk.publicEndpointPropagator` (L222-L232) - Class
  - `src.infrastructure.runtime.otel-sdk.publicEndpointPropagator.inject` (L225-L227) - Method
  - `src.infrastructure.runtime.otel-sdk.publicEndpointPropagator.extract` (L229-L229) - Method
  - `src.infrastructure.runtime.otel-sdk.publicEndpointPropagator.fields` (L230-L230) - Method
- `src/infrastructure/runtime/provider-registry.ts`
  - `src.infrastructure.runtime.provider-registry.ProviderRegistry` (L17-L34) - Interface
  - `src.infrastructure.runtime.provider-registry.ProviderRegistry.register` (L23-L23) - Method
  - `src.infrastructure.runtime.provider-registry.ProviderRegistry.names` (L26-L26) - Method
  - `src.infrastructure.runtime.provider-registry.ProviderRegistry.resolve` (L33-L33) - Method
  - `src.infrastructure.runtime.provider-registry.registryOver` (L41-L47) - Class
  - `src.infrastructure.runtime.provider-registry.registryOver.register` (L42-L44) - Method
  - `src.infrastructure.runtime.provider-registry.registryOver.names` (L45-L45) - Method
  - `src.infrastructure.runtime.provider-registry.registryOver.resolve` (L46-L46) - Method
- `src/infrastructure/runtime/span-scrub.ts`
  - `src.infrastructure.runtime.span-scrub.scrubSpan` (L27-L58) - Class
  - `src.infrastructure.runtime.span-scrub.scrubSpan.type` (L37-L39) - Class
  - `src.infrastructure.runtime.span-scrub.scrubSpan.type.events.find() callback` (L39-L39) - Function
  - `src.infrastructure.runtime.span-scrub.scrubSpan.get` (L48-L56) - Method
  - `src.infrastructure.runtime.span-scrub.scrubbingExporter` (L65-L74) - Class
  - `src.infrastructure.runtime.span-scrub.scrubbingExporter.export` (L66-L71) - Method
  - `src.infrastructure.runtime.span-scrub.scrubbingExporter.export.spans.map() callback` (L68-L68) - Function
  - `src.infrastructure.runtime.span-scrub.scrubbingExporter.shutdown` (L72-L72) - Method
  - `src.infrastructure.runtime.span-scrub.scrubbingExporter.forceFlush` (L73-L73) - Method
