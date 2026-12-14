---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Scenario_Seeding_Fixture_Wave_Execution
---

```mermaid
graph LR
    Module_Metadata_Generators_Tier_Parity_Audits["Module Metadata Generators & Tier Parity Audits"]
    Scenario_Runtime_Orchestrator_Wave_Executor["Scenario Runtime Orchestrator & Wave Executor"]
    Shared_Rules_Schema_Config_Validation_Layer["Shared-Rules Schema & Config Validation Layer"]
    Module_Metadata_Generators_Tier_Parity_Audits -- "Consumes Zod schemas and codegen contract for descriptor validation and spec emission" --> Shared_Rules_Schema_Config_Validation_Layer
    Scenario_Runtime_Orchestrator_Wave_Executor -- "Reads module descriptors to enumerate every rate-limit budget a scripted driver would trip" --> Module_Metadata_Generators_Tier_Parity_Audits
    Scenario_Runtime_Orchestrator_Wave_Executor -- "Consumes rules schemas for env-var computation and boot-gate assertions to refuse unsafe environments" --> Shared_Rules_Schema_Config_Validation_Layer
```

## Details

The declarative 'what to seed' layer and the core of this subsystem. It defines the per-module fixture table (moduleFixtures, auto-collected from each scenarios/<module>.ts via the generated registry), the two named scenario definitions — blank (baseline-only rows for harness restore) and furnished (every fixture the tree carries) — and the two seed account credentials (admin + user) that the generated API client collection uses to sign in. The runInWaves executor topologically sorts fixture entries by their after dependency graph into the fewest sequential waves, then runs each wave concurrently via Promise.all, giving deterministic ordering without hand-written special cases. The rate-limits module computes the environment-variable overrides that raise every declared budget to a scripted maximum and pin counters in-memory, so the e2e suite never trips a human-sized 429. The apply.ts runner orchestrates the whole sequence: boot the app in-process, refuse unsafe environments, write the seed marker, build the named scenario, and optionally publish the --describe-to JSON for the paired frontend.

### Module Metadata Generators & Tier Parity Audits
The declarative data plane that reads each module's module.yaml (via the shared module-descriptor.ts reader) and the shared rules YAML files to generate the docs artifacts (module graph, role matrix, module catalog, shallow-candidates) and to run the cross-cutting audits (tier-parity, code-shape shallow-candidates). It also owns the regenerate-artifacts step pipeline and the prune-stray-generated sweep that keeps the generated registry in lockstep with the tree. The scenarios/rate-limits.ts module's RAISED_RATE_LIMIT_ENV_VARS computation lives here because it reads the same module.yaml descriptors and shared/rules/rate-limits.yaml to enumerate every budget a scripted driver would trip — the data source is shared, the consumer (the seeder) is in Group 2.

**Related Classes/Methods**:

- `scripts.docs.module-descriptor.readAllModuleDescriptors`:103-109
- `scripts.docs.generate-module-graph.readEdges`:88-121
- `scripts.regenerate-artifacts.steps`:217-221
- `scenarios.rate-limits.RAISED_RATE_LIMIT_ENV_VARS`:56-63

**Source Files:**

- `scenarios/rate-limits.ts`
  - `scenarios.rate-limits.RAISED_RATE_LIMIT_ENV_VARS` (L56-L63) - Class
  - `scenarios.rate-limits.RAISED_RATE_LIMIT_ENV_VARS.flatMap() callback` (L58-L59) - Function
  - `scenarios.rate-limits.RAISED_RATE_LIMIT_ENV_VARS.map() callback` (L62-L62) - Function
  - `scenarios.rate-limits.RAISED_RATE_LIMIT_ENV_VARS.filter() callback` (L63-L63) - Function
- `scripts/audit/code-shape/scripts/generate-shallow-candidates.ts`
  - `scripts.audit.code-shape.scripts.generate-shallow-candidates.scopeArguments` (L32-L34) - Class
  - `scripts.audit.code-shape.scripts.generate-shallow-candidates.scopeArguments.filter() callback` (L34-L34) - Function
  - `scripts.audit.code-shape.scripts.generate-shallow-candidates.rawConfig.ts.readConfigFile() callback` (L43-L44) - Function
  - `scripts.audit.code-shape.scripts.generate-shallow-candidates.rawConfig` (L43-L45) - Class
- `scripts/audit/code-shape/scripts/shallow-candidates.ts`
  - `scripts.audit.code-shape.scripts.shallow-candidates.forwardTarget.passed` (L414-L419) - Class
  - `scripts.audit.code-shape.scripts.shallow-candidates.forwardTarget.passed.call.arguments.map() callback` (L414-L419) - Function
- `scripts/audit/tier-parity/tier-parity.ts`
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.entries` (L106-L108) - Class
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.entries.config.allowed.filter() callback` (L107-L107) - Function
- `scripts/docs/generate-module-graph.ts`
  - `scripts.docs.generate-module-graph.readEdges` (L88-L121) - Class
  - `scripts.docs.generate-module-graph.readEdges.edges.toSorted() callback` (L120-L120) - Function
  - `scripts.docs.generate-module-graph.readEventEdges` (L186-L199) - Class
  - `scripts.docs.generate-module-graph.readEventEdges.edges.toSorted() callback` (L194-L197) - Function
  - `scripts.docs.generate-module-graph.renderNeighbourhood` (L202-L255) - Class
  - `scripts.docs.generate-module-graph.renderNeighbourhood.listens` (L210-L210) - Class
  - `scripts.docs.generate-module-graph.renderNeighbourhood.listens.events.filter() callback` (L210-L210) - Function
  - `scripts.docs.generate-module-graph.renderNeighbourhood.byKind` (L225-L226) - Class
  - `scripts.docs.generate-module-graph.renderNeighbourhood.byKind.map() callback` (L226-L226) - Function
  - `scripts.docs.generate-module-graph.renderNeighbourhood.byKind.neighbours.filter() callback` (L226-L226) - Function
  - `scripts.docs.generate-module-graph.renderNeighbourhood.listens.map() callback` (L242-L242) - Function
  - `scripts.docs.generate-module-graph.render` (L258-L302) - Class
  - `scripts.docs.generate-module-graph.render.declare` (L261-L261) - Class
  - `scripts.docs.generate-module-graph.render.declare.names.map() callback` (L261-L261) - Function
  - `scripts.docs.generate-module-graph.render.byKind` (L262-L263) - Class
  - `scripts.docs.generate-module-graph.render.byKind.map() callback` (L263-L263) - Function
  - `scripts.docs.generate-module-graph.render.byKind.names.filter() callback` (L263-L263) - Function
  - `scripts.docs.generate-module-graph.render.isolated` (L264-L264) - Class
  - `scripts.docs.generate-module-graph.render.isolated.map() callback` (L264-L264) - Function
  - `scripts.docs.generate-module-graph.render.isolated.names.filter() callback` (L264-L264) - Function
  - `scripts.docs.generate-module-graph.render.edges.map() callback` (L272-L272) - Function
  - `scripts.docs.generate-module-graph.render.names.map() callback` (L291-L295) - Function
  - `scripts.docs.generate-module-graph.render.names.map() callback.reaches.edges.filter() callback` (L292-L292) - Function
  - `scripts.docs.generate-module-graph.render.names.map() callback.reaches.map() callback` (L292-L292) - Function
  - `scripts.docs.generate-module-graph.render.names.map() callback.reached.edges.filter() callback` (L293-L293) - Function
  - `scripts.docs.generate-module-graph.render.names.map() callback.reached.map() callback` (L293-L293) - Function
  - `scripts.docs.generate-module-graph.render.toSorted() callback` (L296-L296) - Function
  - `scripts.docs.generate-module-graph.render.map() callback` (L298-L299) - Function
  - `scripts.docs.generate-module-graph.targets` (L316-L337) - Class
  - `scripts.docs.generate-module-graph.targets.map() callback` (L330-L335) - Function
- `scripts/docs/generate-role-matrix.ts`
  - `scripts.docs.generate-role-matrix.legend.coded` (L180-L182) - Class
  - `scripts.docs.generate-role-matrix.legend.coded.filter() callback` (L181-L181) - Function
  - `scripts.docs.generate-role-matrix.legend.coded.map() callback` (L182-L182) - Function
- `scripts/docs/module-catalog.ts`
  - `scripts.docs.module-catalog.CatalogPage` (L27-L32) - Interface
  - `scripts.docs.module-catalog.CatalogEntry` (L35-L46) - Interface
  - `scripts.docs.module-catalog.pageOwner` (L82-L87) - Class
  - `scripts.docs.module-catalog.pageOwner.filter() callback` (L85-L85) - Function
  - `scripts.docs.module-catalog.pageOwner.toSorted() callback` (L86-L86) - Function
  - `scripts.docs.module-catalog.readCatalog` (L99-L118) - Class
  - `scripts.docs.module-catalog.readCatalog.stems` (L102-L107) - Class
  - `scripts.docs.module-catalog.readCatalog.stems.filter() callback` (L104-L104) - Function
  - `scripts.docs.module-catalog.readCatalog.stems.map() callback` (L105-L105) - Function
  - `scripts.docs.module-catalog.readCatalog.map() callback` (L109-L117) - Function
  - `scripts.docs.module-catalog.readCatalog.map() callback.pages.stems.filter() callback` (L115-L115) - Function
  - `scripts.docs.module-catalog.readCatalog.map() callback.pages.map() callback` (L116-L116) - Function
  - `scripts.docs.module-catalog.inTier` (L121-L122) - Class
  - `scripts.docs.module-catalog.inTier.entries.filter() callback` (L122-L122) - Function
  - `scripts.docs.module-catalog.inTier.toSorted() callback` (L122-L122) - Function
  - `scripts.docs.module-catalog.renderModuleList` (L139-L146) - Class
  - `scripts.docs.module-catalog.renderModuleList.TIER_HEADINGS.flatMap() callback` (L140-L144) - Function
  - `scripts.docs.module-catalog.renderModuleList.TIER_HEADINGS.flatMap() callback.members.map() callback` (L143-L143) - Function
  - `scripts.docs.module-catalog.SidebarItem` (L149-L156) - Interface
  - `scripts.docs.module-catalog.SidebarSection` (L159-L166) - Interface
  - `scripts.docs.module-catalog.moduleSidebar` (L173-L197) - Class
  - `scripts.docs.module-catalog.moduleSidebar.TIER_HEADINGS.flatMap() callback` (L175-L196) - Function
  - `scripts.docs.module-catalog.moduleSidebar.TIER_HEADINGS.flatMap() callback.items.members.map() callback` (L182-L193) - Function
- `scripts/docs/module-descriptor.ts`
  - `scripts.docs.module-descriptor.moduleDescriptorSchema.tags.refine() callback` (L63-L63) - Function
  - `scripts.docs.module-descriptor.readAllModuleDescriptors` (L103-L109) - Class
  - `scripts.docs.module-descriptor.readAllModuleDescriptors.map() callback` (L105-L108) - Function
- `scripts/docs/module-registry.ts`
  - `scripts.docs.module-registry.renderModuleRegistry` (L22-L46) - Class
  - `scripts.docs.module-registry.renderModuleRegistry.names.map() callback` (L43-L43) - Function
- `scripts/docs/repo-references.ts`
  - `scripts.docs.repo-references.throughAliases.alias.aliases.find() callback` (L268-L269) - Function
  - `scripts.docs.repo-references.throughAliases.alias` (L268-L270) - Class
- `scripts/eslint/max-depth-through-closures.ts`
  - `scripts.eslint.max-depth-through-closures.RuleOptions` (L24-L27) - Interface
  - `scripts.eslint.max-depth-through-closures.maxDepthThroughClosures` (L131-L164) - Class
  - `scripts.eslint.max-depth-through-closures.maxDepthThroughClosures.create` (L149-L163) - Method
  - `scripts.eslint.max-depth-through-closures.maxDepthThroughClosures.create.map() callback` (L162-L162) - Function
- `scripts/mutation/baseline.ts`
  - `scripts.mutation.baseline.compareToBaseline` (L175-L199) - Class
  - `scripts.mutation.baseline.compareToBaseline.files.map() callback` (L182-L198) - Function
  - `scripts.mutation.baseline.compareMerged` (L207-L211) - Class
  - `scripts.mutation.baseline.compareMerged.filter() callback` (L211-L211) - Function
  - `scripts.mutation.baseline.missingFromReport` (L248-L254) - Class
  - `scripts.mutation.baseline.missingFromReport.filter() callback` (L253-L253) - Function
- `scripts/mutation/ci/merge.ts`
  - `scripts.mutation.ci.merge.overlayReport.kept` (L250-L250) - Class
  - `scripts.mutation.ci.merge.overlayReport.kept.filter() callback` (L250-L250) - Function
- `scripts/mutation/ci/waves.ts`
  - `scripts.mutation.ci.waves.packUnits.bin` (L132-L132) - Class
  - `scripts.mutation.ci.waves.packUnits.bin.bins.find() callback` (L132-L132) - Function
- `scripts/mutation/run-shards.ts`
  - `scripts.mutation.run-shards.listArgument` (L41-L45) - Class
  - `scripts.mutation.run-shards.listArgument.map() callback` (L44-L44) - Function
- `scripts/prune-stray-generated.ts`
  - `scripts.prune-stray-generated.pruneStrayGenerated` (L24-L79) - Class
  - `scripts.prune-stray-generated.candidates.filter() callback` (L28-L28) - Function
  - `scripts.prune-stray-generated.pruneStrayGenerated.every() callback` (L73-L73) - Function
- `scripts/regenerate-artifacts.ts`
  - `scripts.regenerate-artifacts.Step` (L46-L57) - Interface
  - `scripts.regenerate-artifacts.steps` (L217-L221) - Class
  - `scripts.regenerate-artifacts.STEPS.filter() callback` (L218-L218) - Function
  - `scripts.regenerate-artifacts.steps.STEPS.filter() callback` (L220-L220) - Function

### Scenario Runtime Orchestrator & Wave Executor
The runtime execution core of the subsystem. Defines the per-module fixture table (moduleFixtures, auto-collected from each scenarios/<module>.ts via the generated registry), the two named scenario definitions — blank (baseline-only rows for harness restore) and furnished (every fixture the tree carries) — and the two seed account credentials (admin + user) that the generated API client collection uses to sign in. The runInWaves executor topologically sorts fixture entries by their after dependency graph into the fewest sequential waves, then runs each wave concurrently via Promise.all, giving deterministic ordering without hand-written special cases. The rate-limits.ts module computes the environment-variable overrides that raise every declared budget to a scripted maximum and pin counters in-memory, so the e2e suite never trips a human-sized 429. The apply.ts runner orchestrates the whole sequence: boot the app in-process, refuse unsafe environments, write the seed marker, build the named scenario, and optionally publish the --describe-to JSON for the paired frontend.

**Related Classes/Methods**:

- `scenarios.module-fixtures.baselineModuleFixtures`:64-74
- `scenarios.accounts.seedCredentials`:27-33
- `scenarios.waves.runInWaves`:60-68
- `scenarios.blank.seedBlank`:18-19

**Source Files:**

- `scenarios/accounts.ts`
  - `scenarios.accounts.SeedLogin` (L19-L24) - Interface
  - `scenarios.accounts.seedCredentials` (L27-L33) - Class
  - `scenarios.accounts.seedCredentials.<function>` (L27-L33) - Function
- `scenarios/apply.ts`
  - `scenarios.apply.scenarioArgument` (L74-L74) - Class
  - `scenarios.apply.scenarioArgument.find() callback` (L74-L74) - Function
  - `scenarios.apply.describeTo` (L84-L86) - Class
  - `scenarios.apply.describeTo.process.argv.find() callback` (L85-L85) - Function
  - `scenarios.apply.then() callback` (L213-L214) - Function
- `scenarios/blank.ts`
  - `scenarios.blank.seedBlank` (L18-L19) - Class
  - `scenarios.blank.seedBlank.then() callback` (L19-L19) - Function
- `scenarios/furnished.scenario.ts`
  - `scenarios.furnished.scenario.seedFurnished` (L18-L19) - Class
  - `scenarios.furnished.scenario.seedFurnished.then() callback` (L19-L19) - Function
- `scenarios/module-fixtures.ts`
  - `scenarios.module-fixtures.ModuleFixtureEntry` (L15-L28) - Interface
  - `scenarios.module-fixtures.asWaveEntries` (L49-L57) - Class
  - `scenarios.module-fixtures.asWaveEntries.map() callback` (L53-L56) - Function
  - `scenarios.module-fixtures.baselineModuleFixtures` (L64-L74) - Class
  - `scenarios.module-fixtures.baselineModuleFixtures.filter() callback` (L73-L73) - Function
- `scenarios/rate-limits.ts`
  - `scenarios.rate-limits.LIVE_RATE_LIMITS` (L85-L90) - Class
  - `scenarios.rate-limits.LIVE_RATE_LIMITS.RAISED_RATE_LIMIT_ENV_VARS.filter() callback` (L86-L86) - Function
  - `scenarios.rate-limits.LIVE_RATE_LIMITS.map() callback` (L86-L89) - Function
- `scenarios/waves.ts`
  - `scenarios.waves.runInWaves` (L60-L68) - Class
  - `scenarios.waves.runInWaves.wave.map() callback` (L65-L65) - Function

### Shared-Rules Schema & Config Validation Layer
The Zod schema layer that validates the shared rules YAML files (shared/rules/rate-limits.yaml, shared/rules/metrics.yaml, shared/rules/cookies.yaml) and the generate-spec.ts helper that turns a rules file into a committed as const TypeScript file. It also owns the define.ts config assertion helpers (assertConfigIn) that the app's boot path uses to refuse unsafe environments, and a couple of infrastructure adapters (orphaned-images.ts, ids.ts) that the seeder's cleanup path touches. This is the 'shape of the data' layer: it defines what a rate-limit budget, a metric, and a cookie policy look like as data, so a twin backend can copy them verbatim.

**Related Classes/Methods**:

- `src.infrastructure.config.shared-rules.rate-limits.rateLimitsBlockSchema`:44-49
- `src.infrastructure.config.shared-rules.metrics.metricsSchema`:54-61

**Source Files:**

- `src/infrastructure/adapters/orphaned-images.ts`
  - `src.infrastructure.adapters.orphaned-images.referencedFilenames.rows` (L39-L46) - Class
  - `src.infrastructure.adapters.orphaned-images.referencedFilenames.rows.collections.map() callback` (L40-L44) - Function
- `src/infrastructure/config/define.ts`
  - `src.infrastructure.config.define.assertConfigIn.clauses` (L319-L325) - Class
  - `src.infrastructure.config.define.assertConfigIn.clauses.filter() callback` (L325-L325) - Function
- `src/infrastructure/config/shared-rules/cookies.ts`
  - `src.infrastructure.config.shared-rules.cookies.cookies.refine() callback` (L50-L50) - Function
  - `src.infrastructure.config.shared-rules.cookies.cookiesSchema.cookies.refine() callback.every() callback` (L54-L54) - Function
  - `src.infrastructure.config.shared-rules.cookies.cookiesSchema.cookies.refine() callback` (L60-L63) - Function
  - `src.infrastructure.config.shared-rules.cookies.cookiesSchema.cookies.refine() callback.names` (L61-L61) - Class
  - `src.infrastructure.config.shared-rules.cookies.cookiesSchema.cookies.refine() callback.names.map() callback` (L61-L61) - Function
- `src/infrastructure/config/shared-rules/generate-spec.ts`
  - `src.infrastructure.config.shared-rules.generate-spec.GeneratedExport` (L22-L31) - Interface
  - `src.infrastructure.config.shared-rules.generate-spec.GenerateSpec` (L34-L39) - Interface
  - `src.infrastructure.config.shared-rules.generate-spec.KeyedEntry` (L42-L47) - Interface
  - `src.infrastructure.config.shared-rules.generate-spec.keyedListSchema` (L55-L62) - Class
  - `src.infrastructure.config.shared-rules.generate-spec.keyedListSchema.refine() callback` (L59-L59) - Function
  - `src.infrastructure.config.shared-rules.generate-spec.keyedListSchema.refine() callback.entries.map() callback` (L59-L59) - Function
- `src/infrastructure/config/shared-rules/images.ts`
  - `src.infrastructure.config.shared-rules.images.imagesSchema.images.refine() callback` (L51-L54) - Function
  - `src.infrastructure.config.shared-rules.images.imagesSchema.images.refine() callback.mimes` (L52-L52) - Class
  - `src.infrastructure.config.shared-rules.images.imagesSchema.images.refine() callback.mimes.formats.flatMap() callback` (L52-L52) - Function
- `src/infrastructure/config/shared-rules/metrics.ts`
  - `src.infrastructure.config.shared-rules.metrics.metricDataSchema` (L13-L48) - Class
  - `src.infrastructure.config.shared-rules.metrics.refine() callback` (L29-L29) - Function
  - `src.infrastructure.config.shared-rules.metrics.metricDataSchema.refine() callback` (L40-L43) - Function
  - `src.infrastructure.config.shared-rules.metrics.metricsSchema` (L54-L61) - Class
  - `src.infrastructure.config.shared-rules.metrics.metricsSchema.refine() callback` (L55-L58) - Function
  - `src.infrastructure.config.shared-rules.metrics.metricsSchema.refine() callback.names` (L56-L56) - Class
  - `src.infrastructure.config.shared-rules.metrics.metricsSchema.refine() callback.names.map() callback` (L56-L56) - Function
- `src/infrastructure/config/shared-rules/rate-limits.ts`
  - `src.infrastructure.config.shared-rules.rate-limits.camelCaseOf` (L40-L41) - Class
  - `src.infrastructure.config.shared-rules.rate-limits.camelCaseOf.namespace.replaceAll() callback` (L41-L41) - Function
  - `src.infrastructure.config.shared-rules.rate-limits.rateLimitsBlockSchema` (L44-L49) - Class
  - `src.infrastructure.config.shared-rules.rate-limits.rateLimitsBlockSchema.refine() callback` (L45-L46) - Function
  - `src.infrastructure.config.shared-rules.rate-limits.rateLimitsBlockSchema.refine() callback.every() callback` (L46-L46) - Function
- `src/infrastructure/config/store.ts`
  - `src.infrastructure.config.store.overrideEnvironment.before` (L118-L120) - Class
  - `src.infrastructure.config.store.overrideEnvironment.before.map() callback` (L119-L119) - Function
- `src/infrastructure/http/ids.ts`
  - `src.infrastructure.http.ids.carriedAt` (L216-L229) - Class
  - `src.infrastructure.http.ids.carriedAt.value.flatMap() callback` (L222-L223) - Function
- `src/infrastructure/http/middlewares/upload.ts`
  - `src.infrastructure.http.middlewares.upload.validateUploadedImages.then() callback.rejected` (L311-L315) - Class
  - `src.infrastructure.http.middlewares.upload.validateUploadedImages.then() callback.rejected.paths.filter() callback` (L312-L314) - Function
  - `src.infrastructure.http.middlewares.upload.validateUploadedImages.then() callback.rejected.map() callback` (L335-L335) - Function
