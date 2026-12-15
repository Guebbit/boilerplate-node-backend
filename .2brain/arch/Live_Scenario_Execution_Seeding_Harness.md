---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Live_Scenario_Execution_Seeding_Harness
---

```mermaid
graph LR
    Live_Scenario_Runner_Seed_Application["Live Scenario Runner & Seed Application"]
    Documentation_Reference_Dependency_Map_Generation["Documentation Reference & Dependency-Map Generation"]
    Audit_Integrity_Tier_Parity_Tripwires["Audit Integrity & Tier-Parity Tripwires"]
    Live_Scenario_Runner_Seed_Application -- "Consumes module-descriptor data layer for rate-limit budget derivation" --> Documentation_Reference_Dependency_Map_Generation
    Audit_Integrity_Tier_Parity_Tripwires -- "Enforces citation floors and dead-link detection via shared citation-checking utilities" --> Documentation_Reference_Dependency_Map_Generation
```

## Details

The scenario runner that boots a live (or scripted) environment, seeds accounts/users, applies rate-limit and access-model scenarios, and drives the API end-to-end. It provides the sign-up/login and role-granting support processes (grant-role.ts, runSupportProcess) that the drill reuses to establish an operator account before the restart.

### Live Scenario Runner & Seed Application
The heart of the harness. It parses the CLI (--reset, --describe-to, scenario name), boots the app in-process via createApp().boot(), manages the seed marker lifecycle (empty/rebuild/skip), clears Redis rate-limit counters, and builds and applies the named scenario. It owns account/user seeding (persona accounts plus the ten-customer base) and the rate-limit budget model that distinguishes a scripted driver from a live run.

**Related Classes/Methods**:

- `scenarios.rate-limits.LIVE_RATE_LIMITS`:92-97

**Source Files:**

- `scenarios/apply.ts`
  - `scenarios.apply.scenarioArgument` (L74-L74) - Class
  - `scenarios.apply.scenarioArgument.find() callback` (L74-L74) - Function
  - `scenarios.apply.describeTo` (L84-L86) - Class
  - `scenarios.apply.describeTo.process.argv.find() callback` (L85-L85) - Function
  - `scenarios.apply.then() callback` (L214-L215) - Function
- `scenarios/rate-limits.ts`
  - `scenarios.rate-limits.RAISED_RATE_LIMIT_ENV_VARS` (L56-L63) - Class
  - `scenarios.rate-limits.RAISED_RATE_LIMIT_ENV_VARS.flatMap() callback` (L58-L59) - Function
  - `scenarios.rate-limits.RAISED_RATE_LIMIT_ENV_VARS.map() callback` (L62-L62) - Function
  - `scenarios.rate-limits.RAISED_RATE_LIMIT_ENV_VARS.filter() callback` (L63-L63) - Function
  - `scenarios.rate-limits.LIVE_RATE_LIMITS` (L92-L97) - Class
  - `scenarios.rate-limits.LIVE_RATE_LIMITS.RAISED_RATE_LIMIT_ENV_VARS.filter() callback` (L93-L93) - Function
  - `scenarios.rate-limits.LIVE_RATE_LIMITS.map() callback` (L93-L96) - Function
- `scenarios/users.ts`
  - `scenarios.users.SEED_CUSTOMER_EMAILS` (L170-L176) - Class
  - `scenarios.users.SEED_CUSTOMER_EMAILS.CUSTOMER_NAMES.map() callback` (L171-L171) - Function
- `scripts/docs/check-references.ts`
  - `scripts.docs.check-references.run.auditFiles` (L325-L328) - Class
  - `scripts.docs.check-references.run.auditFiles.tracked.filter() callback` (L326-L326) - Function
  - `scripts.docs.check-references.run.auditFiles.filter() callback` (L327-L327) - Function
  - `scripts.docs.check-references.run.auditFiles.map() callback` (L328-L328) - Function
- `scripts/docs/generate-audit-actions.ts`
  - `scripts.docs.generate-audit-actions.collectDeclaredActions.infrastructureActions` (L96-L101) - Class
  - `scripts.docs.generate-audit-actions.collectDeclaredActions.infrastructureActions.map() callback` (L96-L101) - Function
  - `scripts.docs.generate-audit-actions.actionTable` (L167-L177) - Class
  - `scripts.docs.generate-audit-actions.actionTable.rows.toSorted() callback` (L172-L172) - Function
  - `scripts.docs.generate-audit-actions.actionTable.map() callback` (L174-L175) - Function
- `scripts/docs/generate-module-graph.ts`
  - `scripts.docs.generate-module-graph.readEdges` (L88-L121) - Class
  - `scripts.docs.generate-module-graph.readEdges.labels` (L108-L110) - Class
  - `scripts.docs.generate-module-graph.readEdges.labels.map() callback` (L109-L109) - Function
  - `scripts.docs.generate-module-graph.readEdges.edges.toSorted() callback` (L120-L120) - Function
  - `scripts.docs.generate-module-graph.readEventEdges` (L186-L199) - Class
  - `scripts.docs.generate-module-graph.readEventEdges.edges.toSorted() callback` (L194-L197) - Function
  - `scripts.docs.generate-module-graph.renderNeighbourhood` (L202-L255) - Class
  - `scripts.docs.generate-module-graph.renderNeighbourhood.reached` (L208-L208) - Class
  - `scripts.docs.generate-module-graph.renderNeighbourhood.reached.edges.filter() callback` (L208-L208) - Function
  - `scripts.docs.generate-module-graph.renderNeighbourhood.neighbours` (L212-L219) - Class
  - `scripts.docs.generate-module-graph.renderNeighbourhood.neighbours.announces.map() callback` (L216-L216) - Function
  - `scripts.docs.generate-module-graph.renderNeighbourhood.neighbours.listens.map() callback` (L217-L217) - Function
  - `scripts.docs.generate-module-graph.renderNeighbourhood.neighbours.map() callback` (L238-L238) - Function
  - `scripts.docs.generate-module-graph.renderNeighbourhood.reached.map() callback` (L240-L240) - Function
  - `scripts.docs.generate-module-graph.render` (L258-L302) - Class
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
  - `scripts.docs.generate-role-matrix.heldActions.held` (L134-L136) - Class
  - `scripts.docs.generate-role-matrix.heldActions.held.PERMISSION_RULES.filter() callback` (L135-L135) - Function
- `scripts/docs/module-catalog.ts`
  - `scripts.docs.module-catalog.pageOwner` (L82-L87) - Class
  - `scripts.docs.module-catalog.pageOwner.filter() callback` (L85-L85) - Function
  - `scripts.docs.module-catalog.pageOwner.toSorted() callback` (L86-L86) - Function
  - `scripts.docs.module-catalog.readCatalog` (L99-L118) - Class
  - `scripts.docs.module-catalog.readCatalog.map() callback` (L109-L117) - Function
  - `scripts.docs.module-catalog.readCatalog.map() callback.pages.stems.filter() callback` (L115-L115) - Function
  - `scripts.docs.module-catalog.readCatalog.map() callback.pages.map() callback` (L116-L116) - Function
  - `scripts.docs.module-catalog.inTier` (L121-L122) - Class
  - `scripts.docs.module-catalog.inTier.entries.filter() callback` (L122-L122) - Function
  - `scripts.docs.module-catalog.inTier.toSorted() callback` (L122-L122) - Function
  - `scripts.docs.module-catalog.renderModuleList` (L139-L146) - Class
  - `scripts.docs.module-catalog.renderModuleList.TIER_HEADINGS.flatMap() callback` (L140-L144) - Function
  - `scripts.docs.module-catalog.renderModuleList.TIER_HEADINGS.flatMap() callback.members.map() callback` (L143-L143) - Function
  - `scripts.docs.module-catalog.moduleSidebar` (L173-L197) - Class
  - `scripts.docs.module-catalog.moduleSidebar.TIER_HEADINGS.flatMap() callback` (L175-L196) - Function
  - `scripts.docs.module-catalog.moduleSidebar.TIER_HEADINGS.flatMap() callback.items.members.map() callback` (L182-L193) - Function
- `scripts/docs/module-descriptor.ts`
  - `scripts.docs.module-descriptor.readAllModuleDescriptors` (L103-L109) - Class
  - `scripts.docs.module-descriptor.readAllModuleDescriptors.map() callback` (L105-L108) - Function
- `scripts/docs/module-registry.ts`
  - `scripts.docs.module-registry.renderModuleRegistry` (L22-L46) - Class
  - `scripts.docs.module-registry.renderModuleRegistry.identifiers` (L23-L23) - Class
  - `scripts.docs.module-registry.renderModuleRegistry.identifiers.names.map() callback` (L23-L23) - Function
  - `scripts.docs.module-registry.renderModuleRegistry.identifiers.map() callback` (L37-L37) - Function
  - `scripts.docs.module-registry.renderModuleRegistry.names.map() callback` (L43-L43) - Function
- `scripts/eslint/barrel-allowed-sources.ts`
  - `scripts.eslint.barrel-allowed-sources.barrelAllowedSources` (L73-L273) - Class
  - `scripts.eslint.barrel-allowed-sources.barrelAllowedSources.create` (L115-L272) - Method
  - `scripts.eslint.barrel-allowed-sources.barrelAllowedSources.create.Program` (L162-L170) - Method
  - `scripts.eslint.barrel-allowed-sources.barrelAllowedSources.create.ExportAllDeclaration` (L172-L203) - Method
  - `scripts.eslint.barrel-allowed-sources.barrelAllowedSources.create.ExportNamedDeclaration` (L205-L270) - Method
- `src/modules/locales/services/entries.ts`
  - `src.modules.locales.services.entries.importEntries.inputs` (L301-L304) - Class
  - `src.modules.locales.services.entries.importEntries.inputs.map() callback` (L301-L304) - Function

### Documentation Reference & Dependency-Map Generation
The documentation-generation and reference-integrity half of the harness's tooling. It derives package-dependency tables from the source tree, classifies them against hand-kept dependency groups, and sweeps docs for dead path/anchor citations, missing front-matter, and uncited npm scripts. It keeps generated reference pages in sync with the modules the harness seeds and drives.

**Related Classes/Methods**:

- `scripts.docs.generate-dependency-map.walk`:92-99

**Source Files:**

- `scripts/docs/check-references.ts`
  - `scripts.docs.check-references.deadScriptFindings` (L244-L254) - Class
  - `scripts.docs.check-references.deadScriptFindings.read` (L249-L252) - Class
  - `scripts.docs.check-references.deadScriptFindings.read.pages.map() callback` (L249-L252) - Function
  - `scripts.docs.check-references.deadScriptFindings.map() callback` (L253-L253) - Function
  - `scripts.docs.check-references.run.sources` (L338-L341) - Class
  - `scripts.docs.check-references.run.sources.pages.map() callback` (L338-L341) - Function
- `scripts/docs/code-citations.ts`
  - `scripts.docs.code-citations.isCitingFile` (L68-L77) - Class
  - `scripts.docs.code-citations.isCitingFile.some() callback` (L69-L70) - Function
  - `scripts.docs.code-citations.anchorlessSeeTags` (L150-L158) - Class
  - `scripts.docs.code-citations.anchorlessSeeTags.files.filter() callback` (L152-L152) - Function
  - `scripts.docs.code-citations.anchorlessSeeTags.flatMap() callback` (L153-L157) - Function
  - `scripts.docs.code-citations.anchorlessSeeTags.flatMap() callback.flatMap() callback` (L154-L157) - Function
- `scripts/docs/dependency-groups.ts`
  - `scripts.docs.dependency-groups.DependencyGroup` (L18-L27) - Interface
  - `scripts.docs.dependency-groups.matchesGroup` (L234-L239) - Class
  - `scripts.docs.dependency-groups.matchesGroup.patterns.some() callback` (L235-L238) - Function
- `scripts/docs/document-facts.ts`
  - `scripts.docs.document-facts.npmScriptsCited` (L40-L46) - Class
  - `scripts.docs.document-facts.npmScriptsCited.map() callback` (L43-L43) - Function
  - `scripts.docs.document-facts.missingScripts` (L55-L60) - Class
  - `scripts.docs.document-facts.missingScripts.pages.flatMap() callback` (L56-L59) - Function
  - `scripts.docs.document-facts.missingScripts.pages.flatMap() callback.filter() callback` (L58-L58) - Function
  - `scripts.docs.document-facts.missingScripts.pages.flatMap() callback.map() callback` (L59-L59) - Function
- `scripts/docs/generate-audit-actions.ts`
  - `scripts.docs.generate-audit-actions.readModuleActions.entry` (L81-L86) - Class
  - `scripts.docs.generate-audit-actions.readModuleActions.entry.find() callback` (L82-L85) - Function
  - `scripts.docs.generate-audit-actions.readModuleActions.entry.find() callback.every() callback` (L85-L85) - Function
- `scripts/docs/generate-dependency-map.ts`
  - `scripts.docs.generate-dependency-map.walk` (L92-L99) - Class
  - `scripts.docs.generate-dependency-map.walk.flatMap() callback` (L93-L99) - Function
  - `scripts.docs.generate-dependency-map.packageFor` (L133-L134) - Class
  - `scripts.docs.generate-dependency-map.packageFor.packages.find() callback` (L134-L134) - Function
  - `scripts.docs.generate-dependency-map.readOwnership.files` (L167-L170) - Class
  - `scripts.docs.generate-dependency-map.readOwnership.files.SCAN_DIRECTORIES.flatMap() callback` (L168-L168) - Function
  - `scripts.docs.generate-dependency-map.readOwnership.files.SCAN_FILES.map() callback` (L169-L169) - Function
  - `scripts.docs.generate-dependency-map.groupRows` (L214-L225) - Class
  - `scripts.docs.generate-dependency-map.groupRows.groups.map() callback` (L216-L224) - Function
  - `scripts.docs.generate-dependency-map.groupRows.groups.map() callback.packages.packages.filter() callback` (L219-L219) - Function
  - `scripts.docs.generate-dependency-map.groupRows.groups.map() callback.packages.map() callback` (L220-L220) - Function
  - `scripts.docs.generate-dependency-map.groupRows.filter() callback` (L225-L225) - Function
  - `scripts.docs.generate-dependency-map.moduleOwnedRow.owned` (L233-L244) - Class
  - `scripts.docs.generate-dependency-map.moduleOwnedRow.owned.packages.filter() callback` (L234-L234) - Function
  - `scripts.docs.generate-dependency-map.moduleOwnedRow.owned.packages.filter() callback.groups.every() callback` (L234-L234) - Function
  - `scripts.docs.generate-dependency-map.moduleOwnedRow.owned.map() callback` (L235-L238) - Function
  - `scripts.docs.generate-dependency-map.moduleOwnedRow.owned.filter() callback` (L240-L240) - Function
  - `scripts.docs.generate-dependency-map.moduleOwnedRow.owned.toSorted() callback` (L243-L243) - Function
  - `scripts.docs.generate-dependency-map.ungroupedTable` (L262-L290) - Class
  - `scripts.docs.generate-dependency-map.ungroupedTable.leftover` (L267-L271) - Class
  - `scripts.docs.generate-dependency-map.ungroupedTable.leftover.packages.filter() callback` (L268-L270) - Function
  - `scripts.docs.generate-dependency-map.ungroupedTable.leftover.packages.filter() callback.groups.every() callback` (L269-L269) - Function
  - `scripts.docs.generate-dependency-map.ungroupedTable.map() callback` (L286-L287) - Function
  - `scripts.docs.generate-dependency-map.renderTable` (L293-L311) - Class
  - `scripts.docs.generate-dependency-map.renderTable.map() callback` (L305-L305) - Function
  - `scripts.docs.generate-dependency-map.renderTable.filter() callback` (L309-L309) - Function
- `scripts/docs/generate-module-graph.ts`
  - `scripts.docs.generate-module-graph.renderNeighbourhood.announces` (L209-L209) - Class
  - `scripts.docs.generate-module-graph.renderNeighbourhood.announces.events.filter() callback` (L209-L209) - Function
  - `scripts.docs.generate-module-graph.renderNeighbourhood.announces.map() callback` (L243-L243) - Function
  - `scripts.docs.generate-module-graph.render.declare` (L261-L261) - Class
  - `scripts.docs.generate-module-graph.render.declare.names.map() callback` (L261-L261) - Function
- `scripts/docs/generate-role-matrix.ts`
  - `scripts.docs.generate-role-matrix.legend.coded` (L180-L182) - Class
  - `scripts.docs.generate-role-matrix.legend.coded.filter() callback` (L181-L181) - Function
  - `scripts.docs.generate-role-matrix.legend.coded.map() callback` (L182-L182) - Function
- `scripts/docs/jobs-render.ts`
  - `scripts.docs.jobs-render.describeSchedule` (L38-L46) - Class
  - `scripts.docs.jobs-render.rest.every() callback` (L42-L42) - Function
  - `scripts.docs.jobs-render.describeSchedule.rest.every() callback` (L43-L43) - Function
  - `scripts.docs.jobs-render.renderCrontab` (L73-L76) - Class
  - `scripts.docs.jobs-render.renderCrontab.jobs.map() callback` (L75-L75) - Function
  - `scripts.docs.jobs-render.renderJobsTable` (L83-L91) - Class
  - `scripts.docs.jobs-render.renderJobsTable.jobs.map() callback` (L88-L89) - Function
- `scripts/docs/repo-references.ts`
  - `scripts.docs.repo-references.readAliases` (L236-L252) - Class
  - `scripts.docs.repo-references.readAliases.map() callback` (L248-L251) - Function
- `src/infrastructure/config/shared-rules/metrics.ts`
  - `src.infrastructure.config.shared-rules.metrics.metricsSchema.refine() callback.names` (L56-L56) - Class
  - `src.infrastructure.config.shared-rules.metrics.metricsSchema.refine() callback.names.map() callback` (L56-L56) - Function
- `src/infrastructure/config/shared-rules/rate-limits.ts`
  - `src.infrastructure.config.shared-rules.rate-limits.camelCaseOf` (L40-L41) - Class
  - `src.infrastructure.config.shared-rules.rate-limits.camelCaseOf.namespace.replaceAll() callback` (L41-L41) - Function
  - `src.infrastructure.config.shared-rules.rate-limits.rateLimitsBlockSchema` (L44-L49) - Class
  - `src.infrastructure.config.shared-rules.rate-limits.rateLimitsBlockSchema.refine() callback` (L45-L46) - Function
  - `src.infrastructure.config.shared-rules.rate-limits.rateLimitsBlockSchema.refine() callback.every() callback` (L46-L46) - Function
- `src/infrastructure/http/ids.ts`
  - `src.infrastructure.http.ids.carriedAt` (L216-L229) - Class
  - `src.infrastructure.http.ids.carriedAt.value.flatMap() callback` (L222-L223) - Function
  - `src.infrastructure.http.ids.malformedIdIssues` (L276-L287) - Class
  - `src.infrastructure.http.ids.malformedIdIssues.flatMap() callback` (L282-L282) - Function
  - `src.infrastructure.http.ids.malformedIdIssues.filter() callback` (L284-L285) - Function
  - `src.infrastructure.http.ids.malformedIdIssues.map() callback` (L287-L287) - Function
- `src/modules/locales/repository.ts`
  - `src.modules.locales.repository.importEntries.withTransaction() callback.created` (L372-L372) - Class
  - `src.modules.locales.repository.importEntries.withTransaction() callback.created.changedEntries.filter() callback` (L372-L372) - Function
- `src/modules/locales/services/entries.ts`
  - `src.modules.locales.services.entries.rejectBadBatch.keys` (L257-L257) - Class
  - `src.modules.locales.services.entries.rejectBadBatch.keys.inputs.map() callback` (L257-L257) - Function
- `src/modules/locales/services/messages.ts`
  - `src.modules.locales.services.messages.readApiOverrides` (L64-L92) - Class
  - `src.modules.locales.services.messages.readApiOverrides.then() callback` (L65-L92) - Function
  - `src.modules.locales.services.messages.readLocaleOverlay` (L99-L104) - Class
  - `src.modules.locales.services.messages.readLocaleOverlay.then() callback` (L104-L104) - Function

### Audit Integrity & Tier-Parity Tripwires
The guardrail cluster that protects the harness's outputs and the fork tiers it ships across. It snapshots the repo's git state and content hashes to detect out-of-folder writes, verifies that files outside src/modules/ stay byte-identical across fork tiers except for allow-listed differences, and enforces citation floors so an empty sweep cannot silently pass.

**Related Classes/Methods**:

- `scripts.audit.tier-parity.tier-parity.tierParity`:98-124

**Source Files:**

- `scripts/audit/check-clean.ts`
  - `scripts.audit.check-clean.git` (L41-L51) - Class
  - `scripts.audit.check-clean.git.filter() callback` (L51-L51) - Function
  - `scripts.audit.check-clean.hashContent` (L78-L100) - Class
  - `scripts.audit.check-clean.hashContent.map() callback` (L93-L99) - Function
  - `scripts.audit.check-clean.diffSnapshots` (L137-L150) - Class
  - `scripts.audit.check-clean.diffSnapshots.flatMap() callback` (L143-L150) - Function
  - `scripts.audit.check-clean.flatMap() callback.filter() callback` (L147-L147) - Function
  - `scripts.audit.check-clean.flatMap() callback.map() callback` (L147-L147) - Function
  - `scripts.audit.check-clean.diffSnapshots.flatMap() callback.map() callback` (L148-L148) - Function
  - `scripts.audit.check-clean.diffSnapshots.flatMap() callback.filter() callback` (L149-L149) - Function
  - `scripts.audit.check-clean.parseArguments.repos.repos.map() callback` (L187-L187) - Function
  - `scripts.audit.check-clean.main.changed` (L211-L217) - Class
  - `scripts.audit.check-clean.main.changed.roots.flatMap() callback` (L211-L217) - Function
  - `scripts.audit.check-clean.main.changed.roots.flatMap() callback.map() callback` (L216-L216) - Function
- `scripts/audit/code-shape/scripts/shallow-candidates.ts`
  - `scripts.audit.code-shape.scripts.shallow-candidates.FunctionFacts` (L45-L64) - Interface
  - `scripts.audit.code-shape.scripts.shallow-candidates.FileFacts` (L69-L78) - Interface
  - `scripts.audit.code-shape.scripts.shallow-candidates.ShallowReport` (L83-L92) - Interface
  - `scripts.audit.code-shape.scripts.shallow-candidates.Usage` (L97-L104) - Interface
  - `scripts.audit.code-shape.scripts.shallow-candidates.NamedFunction` (L109-L118) - Interface
  - `scripts.audit.code-shape.scripts.shallow-candidates.callArgumentsOf` (L213-L224) - Class
  - `scripts.audit.code-shape.scripts.shallow-candidates.callArgumentsOf.call.arguments.some() callback` (L221-L221) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.isSelfCall` (L312-L321) - Class
  - `scripts.audit.code-shape.scripts.shallow-candidates.isSelfCall.some() callback` (L313-L321) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.collectUsage.record` (L336-L358) - Class
  - `scripts.audit.code-shape.scripts.shallow-candidates.collectUsage.record.symbol.declarations.some() callback` (L343-L343) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.forwardTarget.passed` (L414-L419) - Class
  - `scripts.audit.code-shape.scripts.shallow-candidates.forwardTarget.passed.call.arguments.map() callback` (L414-L419) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.Published` (L545-L550) - Interface
  - `scripts.audit.code-shape.scripts.shallow-candidates.carriedFunctions.objects` (L668-L676) - Class
  - `scripts.audit.code-shape.scripts.shallow-candidates.carriedFunctions.objects.sourceFile.statements.filter() callback` (L669-L669) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.carriedFunctions.objects.flatMap() callback` (L670-L670) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.carriedFunctions.objects.filter() callback` (L672-L675) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.findShallowCandidates.smallAndRare.functions.filter() callback` (L786-L786) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.findShallowCandidates.passThroughs.functions.filter() callback` (L788-L788) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.findShallowCandidates.optionalNeverPassed.functions.filter() callback` (L790-L790) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.findShallowCandidates.lazyFiles.files.filter() callback` (L794-L797) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.findShallowCandidates.lazyFiles.toSorted() callback` (L800-L800) - Function
- `scripts/audit/tier-parity/tier-parity.ts`
  - `scripts.audit.tier-parity.tier-parity.differingFiles` (L69-L79) - Class
  - `scripts.audit.tier-parity.tier-parity.differingFiles.filter() callback` (L78-L78) - Function
  - `scripts.audit.tier-parity.tier-parity.tierParity` (L98-L124) - Class
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback` (L99-L124) - Function
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.entries` (L106-L108) - Class
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.entries.config.allowed.filter() callback` (L107-L107) - Function
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.allowed.inScope.flatMap() callback` (L109-L112) - Function
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.unexplained.inScope.filter() callback` (L119-L119) - Function
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.staleEntries.entries.filter() callback` (L121-L121) - Function
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.staleEntries.entries.filter() callback.inScope.every() callback` (L121-L121) - Function
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.staleEntries.map() callback` (L122-L122) - Function
- `scripts/docs/audit-citations.ts`
  - `scripts.docs.audit-citations.AuditFile` (L23-L28) - Interface
  - `scripts.docs.audit-citations.AuditCitations` (L31-L36) - Interface
  - `scripts.docs.audit-citations.AuditContext` (L39-L50) - Interface
  - `scripts.docs.audit-citations.spansOf` (L75-L78) - Class
  - `scripts.docs.audit-citations.spansOf.map() callback` (L77-L77) - Function
  - `scripts.docs.audit-citations.expandBraces` (L84-L93) - Class
  - `scripts.docs.audit-citations.expandBraces.flatMap() callback` (L90-L91) - Function
  - `scripts.docs.audit-citations.deadInFile` (L151-L180) - Class
  - `scripts.docs.audit-citations.deadInFile.flatMap() callback` (L169-L169) - Function
  - `scripts.docs.audit-citations.deadAuditCitations.parts` (L190-L192) - Class
  - `scripts.docs.audit-citations.deadAuditCitations.parts.files.filter() callback` (L191-L191) - Function
  - `scripts.docs.audit-citations.deadAuditCitations.parts.map() callback` (L192-L192) - Function
  - `scripts.docs.audit-citations.deadAuditCitations.citations.parts.reduce() callback` (L195-L195) - Function
  - `scripts.docs.audit-citations.deadAuditCitations.dead.parts.flatMap() callback` (L196-L196) - Function
- `scripts/docs/check-references.ts`
  - `scripts.docs.check-references.Finding` (L52-L57) - Interface
  - `scripts.docs.check-references.Scan` (L86-L91) - Interface
  - `scripts.docs.check-references.Claim` (L127-L132) - Interface
  - `scripts.docs.check-references.run.pages` (L268-L274) - Class
  - `scripts.docs.check-references.run.pages.filter() callback` (L274-L274) - Function
- `scripts/docs/code-citations.ts`
  - `scripts.docs.code-citations.deadCodeCitations.pages` (L102-L109) - Class
  - `scripts.docs.code-citations.deadCodeCitations.pages.files.filter() callback` (L104-L107) - Function
- `scripts/docs/document-facts.ts`
  - `scripts.docs.document-facts.missingFrontMatter` (L106-L131) - Class
  - `scripts.docs.document-facts.missingFrontMatter.pages.filter() callback` (L108-L108) - Function
  - `scripts.docs.document-facts.missingFrontMatter.flatMap() callback` (L109-L131) - Function
- `scripts/docs/generate-audit-actions.ts`
  - `scripts.docs.generate-audit-actions.DeclaredAction` (L45-L54) - Interface
  - `scripts.docs.generate-audit-actions.AuditActionRow` (L57-L60) - Interface
  - `scripts.docs.generate-audit-actions.walk` (L63-L68) - Class
  - `scripts.docs.generate-audit-actions.walk.flatMap() callback` (L64-L68) - Function
  - `scripts.docs.generate-audit-actions.main.sources` (L182-L182) - Class
  - `scripts.docs.generate-audit-actions.main.sources.map() callback` (L182-L182) - Function
- `scripts/docs/generate-jobs.ts`
  - `scripts.docs.generate-jobs.main.code` (L72-L72) - Class
  - `scripts.docs.generate-jobs.main.code.CRONTABS.reduce() callback` (L72-L72) - Function
- `scripts/docs/generate-module-graph.ts`
  - `scripts.docs.generate-module-graph.moduleSourceFiles.rest` (L144-L151) - Class
  - `scripts.docs.generate-module-graph.moduleSourceFiles.rest.map() callback` (L150-L150) - Function
  - `scripts.docs.generate-module-graph.moduleSourceFiles.rest.filter() callback` (L151-L151) - Function
  - `scripts.docs.generate-module-graph.renderNeighbourhood.byKind` (L225-L226) - Class
  - `scripts.docs.generate-module-graph.renderNeighbourhood.byKind.map() callback` (L226-L226) - Function
  - `scripts.docs.generate-module-graph.renderNeighbourhood.byKind.neighbours.filter() callback` (L226-L226) - Function
- `scripts/docs/generate-rate-limit-budgets.ts`
  - `scripts.docs.generate-rate-limit-budgets.budgetTable` (L53-L63) - Class
  - `scripts.docs.generate-rate-limit-budgets.budgetTable.rows.map() callback` (L58-L61) - Function
- `scripts/docs/generate-role-matrix.ts`
  - `scripts.docs.generate-role-matrix.moduleBody.rows.map() callback.sets.PERMISSION_SETS.filter() callback` (L282-L282) - Function
  - `scripts.docs.generate-role-matrix.moduleBody.rows.map() callback.sets` (L282-L284) - Class
  - `scripts.docs.generate-role-matrix.moduleBody.rows.map() callback.sets.map() callback` (L283-L283) - Function
- `scripts/docs/module-descriptor.ts`
  - `scripts.docs.module-descriptor.tierOfTags.claims` (L35-L35) - Class
  - `scripts.docs.module-descriptor.tierOfTags.claims.tags.filter() callback` (L35-L35) - Function
  - `scripts.docs.module-descriptor.moduleDescriptorSchema.tags.refine() callback` (L63-L63) - Function
- `scripts/docs/repo-references.ts`
  - `scripts.docs.repo-references.trackedTargets.files` (L152-L164) - Class
  - `scripts.docs.repo-references.files.filter() callback` (L162-L162) - Function
  - `scripts.docs.repo-references.trackedTargets.files.filter() callback` (L164-L164) - Function
  - `scripts.docs.repo-references.trackedTargets.roots.files.map() callback` (L170-L170) - Function
  - `scripts.docs.repo-references.resolves` (L210-L211) - Class
  - `scripts.docs.repo-references.resolves.SPELLINGS.some() callback` (L211-L211) - Function
- `scripts/git-base.ts`
  - `scripts.git-base.gitEnvironment` (L19-L20) - Class
  - `scripts.git-base.gitEnvironment.filter() callback` (L20-L20) - Function
- `src/infrastructure/http/ids.ts`
  - `src.infrastructure.http.ids.isIdString` (L154-L159) - Class
  - `src.infrastructure.http.ids.isIdString.some() callback` (L156-L158) - Function
  - `src.infrastructure.http.ids.collectIdPaths` (L167-L184) - Class
  - `src.infrastructure.http.ids.collectIdPaths.flatMap() callback` (L182-L182) - Function
- `src/modules/locales/repository.ts`
  - `src.modules.locales.repository.removeEntityLocale` (L658-L668) - Class
  - `src.modules.locales.repository.removeEntityLocale.then() callback` (L668-L668) - Function
- `src/modules/locales/services/entries.ts`
  - `src.modules.locales.services.entries.importEntries.written` (L310-L310) - Class
  - `src.modules.locales.services.entries.importEntries.written.inputs.filter() callback` (L310-L310) - Function
  - `src.modules.locales.services.entries.importEntries.written.map() callback` (L310-L310) - Function
