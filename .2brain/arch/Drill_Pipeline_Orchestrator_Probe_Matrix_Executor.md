---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Drill_Pipeline_Orchestrator_Probe_Matrix_Executor
---

```mermaid
graph LR
    Live_Rig_Drill_Orchestrator["Live Rig Drill Orchestrator"]
    Contract_Bundle_Assembly_Artifact_Regeneration["Contract Bundle Assembly & Artifact Regeneration"]
    Contract_Fragment_Processing_Type_Generation_Engine["Contract Fragment Processing & Type Generation Engine"]
    Contract_Bundle_Assembly_Artifact_Regeneration -- "Invokes fragment-processing transforms during bundle compilation" --> Contract_Fragment_Processing_Type_Generation_Engine
    Contract_Fragment_Processing_Type_Generation_Engine -- "Consumes the merged AsyncAPI artifact as type-generation input (data dependency, not a call)" --> Contract_Bundle_Assembly_Artifact_Regeneration
```

## Details

The drill's execution engine. It orchestrates the full verification pipeline against a live Kubernetes rig: shells out to kubectl (both one-shot and streaming forms) for pod/endpoint readiness, port-forwards service endpoints to a specific pod, generates steady edge traffic, watches old-pod lifecycle (exit codes, logs, endpoint drain), and runs the NetworkPolicy matrix via throwaway probe pods. It is the subsystem's central flow and the source of the PASS/FAIL verdicts.

### Live Rig Drill Orchestrator
The drill's execution engine and verdict producer. It orchestrates the full verification pipeline against a live Kubernetes rig: signs up a test account through the edge, grants operator role via a port-forwarded Mongo connection, captures the pre-restart pod set, starts steady edge traffic from multiple concurrent loaders, triggers kubectl rollout restart, watches old-pod lifecycle (exit codes, logs, endpoint drain), verifies a held SSE stream receives the drain retry frame, and finally runs the NetworkPolicy probe matrix. It resolves a list of Check verdicts (PASS/FAIL with numeric detail) and sets the process exit code.

**Related Classes/Methods**:

- `k8s.drill.drill`:379-479
- `k8s.drill.kubectl`:89-103
- `k8s.drill.watchOldPods`:232-288
- `k8s.drill.checkNetworkPolicy`:334-369
- `k8s.probe.probeFrom`:54-126

**Source Files:**

- `k8s/drill.ts`
  - `k8s.drill.kubectl` (L89-L103) - Class
  - `k8s.drill.kubectl.<function>` (L90-L103) - Function
  - `k8s.drill.kubectl.<function>.execFile('kubectl') callback` (L95-L101) - Function
  - `k8s.drill.kubectlStream` (L112-L125) - Class
  - `k8s.drill.kubectlStream.child.stdout.on('data') callback` (L119-L123) - Function
  - `k8s.drill.readyPods` (L132-L141) - Class
  - `k8s.drill.readyPods.then() callback` (L141-L141) - Function
  - `k8s.drill.readyPods.then() callback.filter() callback` (L141-L141) - Function
  - `k8s.drill.readyEndpoints` (L148-L156) - Class
  - `k8s.drill.readyEndpoints.then() callback` (L156-L156) - Function
  - `k8s.drill.readyEndpoints.then() callback.filter() callback` (L156-L156) - Function
  - `k8s.drill.portForward` (L165-L182) - Class
  - `k8s.drill.portForward.<function>` (L169-L182) - Function
  - `k8s.drill.portForward.<function>.child` (L170-L177) - Class
  - `k8s.drill.portForward.<function>.child.kubectlStream() callback` (L172-L176) - Function
  - `k8s.drill.portForward.<function>.child.on('exit') callback` (L179-L180) - Function
  - `k8s.drill.Traffic` (L185-L192) - Interface
  - `k8s.drill.startTraffic` (L199-L222) - Class
  - `k8s.drill.startTraffic.stop` (L217-L220) - Method
  - `k8s.drill.startTraffic.stop.then() callback` (L219-L219) - Function
  - `k8s.drill.watchOldPods` (L232-L288) - Class
  - `k8s.drill.watchOldPods.children.oldPods.map() callback` (L237-L241) - Function
  - `k8s.drill.watchOldPods.children.oldPods.map() callback.kubectlStream() callback` (L238-L241) - Function
  - `k8s.drill.watchOldPods.kubectlStream() callback` (L255-L261) - Function
  - `k8s.drill.watchOldPods.sample` (L266-L280) - Class
  - `k8s.drill.watchOldPods.sample.catch() callback` (L277-L277) - Function
  - `k8s.drill.watchOldPods.sample.then() callback` (L278-L278) - Function
  - `k8s.drill.watchOldPods.catch() callback` (L281-L281) - Function
  - `k8s.drill.watchOldPods.stopSampling` (L284-L286) - Method
  - `k8s.drill.checkNetworkPolicy` (L334-L369) - Class
  - `k8s.drill.checkNetworkPolicy.cases.map() callback` (L354-L366) - Function
  - `k8s.drill.checkNetworkPolicy.cases.map() callback.then() callback` (L361-L365) - Function
  - `k8s.drill.report` (L372-L376) - Class
  - `k8s.drill.report.checks.every() callback` (L375-L375) - Function
  - `k8s.drill.drill` (L379-L479) - Class
  - `k8s.drill.drill.cleanups.push() callback` (L416-L416) - Function
  - `k8s.drill.drill.finally() callback` (L422-L422) - Function
  - `k8s.drill.drill.retryUntil() callback.every() callback` (L426-L426) - Function
  - `k8s.drill.drill.retryUntil() callback.map() callback` (L430-L430) - Function
  - `k8s.drill.drill.checks.ok.traffic.statuses.every() callback` (L444-L444) - Function
  - `k8s.drill.drill.checks.detail.traffic.statuses.filter() callback` (L446-L446) - Function
  - `k8s.drill.drill.retryUntil() callback` (L453-L456) - Function
  - `k8s.drill.drill.then() callback` (L466-L471) - Function
  - `k8s.drill.drill.cleanups.map() callback` (L477-L477) - Function
  - `k8s.drill.then() callback` (L482-L484) - Function
- `k8s/probe.ts`
  - `k8s.probe.probeFrom` (L54-L126) - Class
  - `k8s.probe.probeFrom.then() callback` (L112-L118) - Function
  - `k8s.probe.probeFrom.then() callback.then() callback` (L114-L118) - Function
  - `k8s.probe.probeFrom.finally() callback` (L120-L124) - Function
  - `k8s.probe.probeFrom.finally() callback.then() callback` (L123-L123) - Function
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
- `src/modules/locales/repository.ts`
  - `src.modules.locales.repository.listKeys` (L163-L169) - Class
  - `src.modules.locales.repository.listKeys.then() callback` (L169-L169) - Function
  - `src.modules.locales.repository.listKeys.then() callback.rows.map() callback` (L169-L169) - Function
  - `src.modules.locales.repository.importEntries.withTransaction() callback.changedEntries` (L349-L349) - Class
  - `src.modules.locales.repository.importEntries.withTransaction() callback.changedEntries.filter() callback` (L349-L349) - Function
  - `src.modules.locales.repository.importEntries.withTransaction() callback.changedEntries.map() callback` (L357-L363) - Function
  - `src.modules.locales.repository.forgetTranslator` (L647-L655) - Class
  - `src.modules.locales.repository.forgetTranslator.then() callback` (L655-L655) - Function
  - `src.modules.locales.repository.removeEntityTranslations` (L678-L687) - Class
  - `src.modules.locales.repository.removeEntityTranslations.then() callback` (L687-L687) - Function

### Contract Bundle Assembly & Artifact Regeneration
The build-time pipeline that assembles the seven committed contract documents from their authored fragments and regenerates downstream artifacts. It defines the CompiledBundle/GeneratedBundle discriminated union, orders a full run so compiled bundles are written before generated ones, and provides the CLI entry point with --check staleness detection. It also assembles the specific bundle contents: the AsyncAPI pair merged through the YAML AST, the authorization-roles grant-set assembly, the alert-rules join, and the client-collections probe aggregation.

**Related Classes/Methods**:

- `scripts.contracts.bundle-kinds.CompiledBundle`:55-60
- `scripts.contracts.asyncapi-bundles.asyncapiBundle`:261-268
- `scripts.contracts.authorization-roles-assembly.grantSets`:107-145
- `scripts.contracts.bundle-registry.collectionBundle`:41-48

**Source Files:**

- `scripts/audit/code-shape/scripts/shallow-candidates.ts`
  - `scripts.audit.code-shape.scripts.shallow-candidates.forwardTarget.own.declared.parameters.map() callback` (L409-L412) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.forwardTarget.own` (L409-L413) - Class
- `scripts/audit/tier-parity/tier-parity.ts`
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.inScope.files.filter() callback` (L103-L104) - Function
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.inScope` (L103-L105) - Class
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.inScope.files.filter() callback.config.counted.every() callback` (L104-L104) - Function
- `scripts/contracts/alert-rules-assembly.ts`
  - `scripts.contracts.alert-rules-assembly.join` (L88-L89) - Class
  - `scripts.contracts.alert-rules-assembly.join.map() callback` (L89-L89) - Function
- `scripts/contracts/asyncapi-bundles.ts`
  - `scripts.contracts.asyncapi-bundles.asyncapiBundle` (L261-L268) - Class
  - `scripts.contracts.asyncapi-bundles.asyncapiBundle.content` (L266-L266) - Method
  - `scripts.contracts.asyncapi-bundles.asyncapiPublicBundle` (L276-L282) - Class
  - `scripts.contracts.asyncapi-bundles.asyncapiPublicBundle.content` (L280-L280) - Method
- `scripts/contracts/asyncapi-section-fragments.ts`
  - `scripts.contracts.asyncapi-section-fragments.orderByReference.byName` (L234-L236) - Class
  - `scripts.contracts.asyncapi-section-fragments.orderByReference.byName.schemas.items.map() callback` (L235-L235) - Function
- `scripts/contracts/authorization-roles-assembly.ts`
  - `scripts.contracts.authorization-roles-assembly.holds` (L52-L53) - Class
  - `scripts.contracts.authorization-roles-assembly.holds.sets.items.some() callback` (L53-L53) - Function
  - `scripts.contracts.authorization-roles-assembly.grantSets` (L107-L145) - Class
  - `scripts.contracts.authorization-roles-assembly.grantSets.filter() callback` (L129-L129) - Function
  - `scripts.contracts.authorization-roles-assembly.assembleAuthorizationRoles.own` (L209-L211) - Class
  - `scripts.contracts.authorization-roles-assembly.assembleAuthorizationRoles.own.sets.map() callback` (L211-L211) - Function
- `scripts/contracts/build-bundles.ts`
  - `scripts.contracts.build-bundles.CONTRACT_BUNDLES.map() callback` (L48-L48) - Function
  - `scripts.contracts.build-bundles.bundle.then() callback.stale` (L61-L63) - Class
  - `scripts.contracts.build-bundles.bundle.then() callback.stale.assembled.filter() callback` (L62-L62) - Function
  - `scripts.contracts.build-bundles.bundle.then() callback.stale.map() callback` (L65-L65) - Function
  - `scripts.contracts.build-bundles.generated.map() callback` (L123-L123) - Function
  - `scripts.contracts.build-bundles.catch() callback` (L158-L161) - Function
- `scripts/contracts/bundle-kinds.ts`
  - `scripts.contracts.bundle-kinds.BundleIdentity` (L24-L45) - Interface
  - `scripts.contracts.bundle-kinds.CompiledBundle` (L55-L60) - Interface
  - `scripts.contracts.bundle-kinds.GeneratedBundle` (L70-L75) - Interface
- `scripts/contracts/bundle-registry.ts`
  - `scripts.contracts.bundle-registry.collectionBundle` (L41-L48) - Class
  - `scripts.contracts.bundle-registry.collectionBundle.content` (L47-L47) - Method
  - `scripts.contracts.bundle-registry.collectionBundle.content.then() callback` (L47-L47) - Function
- `scripts/contracts/client-collections-bundle.ts`
  - `scripts.contracts.client-collections-bundle.sections` (L69-L72) - Class
  - `scripts.contracts.client-collections-bundle.sections.SECTION_ORDER.map() callback` (L70-L70) - Function
  - `scripts.contracts.client-collections-bundle.sections.filter() callback` (L71-L71) - Function
  - `scripts.contracts.client-collections-bundle.baseValues` (L86-L152) - Class
  - `scripts.contracts.client-collections-bundle.baseValues.pathParam` (L131-L137) - Method
  - `scripts.contracts.client-collections-bundle.loadModuleValues` (L172-L186) - Class
  - `scripts.contracts.client-collections-bundle.loadModuleValues.<function>` (L172-L186) - Function
  - `scripts.contracts.client-collections-bundle.loadModuleValues.<function>.<function>` (L175-L185) - Function
  - `scripts.contracts.client-collections-bundle.loadModuleValues.<function>.<function>.filter() callback` (L179-L179) - Function
  - `scripts.contracts.client-collections-bundle.loadModuleValues.<function>.<function>.map() callback` (L182-L182) - Function
  - `scripts.contracts.client-collections-bundle.loadValues` (L192-L212) - Class
  - `scripts.contracts.client-collections-bundle.loadValues.then() callback` (L193-L212) - Function
  - `scripts.contracts.client-collections-bundle.loadValues.then() callback.pathParam` (L205-L211) - Method
  - `scripts.contracts.client-collections-bundle.loadProbes` (L243-L266) - Class
  - `scripts.contracts.client-collections-bundle.loadProbes.<function>` (L243-L266) - Function
  - `scripts.contracts.client-collections-bundle.loadProbes.<function>.<function>` (L246-L265) - Function
  - `scripts.contracts.client-collections-bundle.loadProbes.<function>.<function>.map() callback` (L248-L261) - Function
  - `scripts.contracts.client-collections-bundle.loadProbes.<function>.<function>.map() callback.then() callback` (L254-L260) - Function
  - `scripts.contracts.client-collections-bundle.loadProbes.<function>.<function>.then() callback` (L263-L263) - Function
  - `scripts.contracts.client-collections-bundle.generate` (L281-L291) - Class
  - `scripts.contracts.client-collections-bundle.generate.then() callback` (L282-L290) - Function
  - `scripts.contracts.client-collections-bundle.allProbes` (L294-L295) - Class
  - `scripts.contracts.client-collections-bundle.allProbes.then() callback` (L295-L295) - Function
  - `scripts.contracts.client-collections-bundle.allProbes.then() callback.result.requests.filter() callback` (L295-L295) - Function
  - `scripts.contracts.client-collections-bundle.collectionContent` (L306-L312) - Class
  - `scripts.contracts.client-collections-bundle.collectionContent.then() callback` (L307-L312) - Function
- `scripts/contracts/frontend-links-assembly.ts`
  - `scripts.contracts.frontend-links-assembly.FrontendLinksSources` (L22-L27) - Interface
  - `scripts.contracts.frontend-links-assembly.assembleFrontendLinks.addPages` (L86-L98) - Class
  - `scripts.contracts.frontend-links-assembly.assembleFrontendLinks.addPages.target.items.some() callback` (L92-L92) - Function
- `scripts/contracts/generate-asyncapi-types.ts`
  - `scripts.contracts.generate-asyncapi-types.renderLiteralArray.lines` (L260-L260) - Class
  - `scripts.contracts.generate-asyncapi-types.renderLiteralArray.lines.values.map() callback` (L260-L260) - Function
  - `scripts.contracts.generate-asyncapi-types.then() callback.modelBlocks` (L686-L697) - Class
  - `scripts.contracts.generate-asyncapi-types.then() callback.modelBlocks.models.filter() callback` (L687-L687) - Function
  - `scripts.contracts.generate-asyncapi-types.then() callback.modelBlocks.map() callback` (L688-L696) - Function
- `scripts/contracts/generate-request-content-types.ts`
  - `scripts.contracts.generate-request-content-types.compileTemplate.source` (L51-L53) - Class
  - `scripts.contracts.generate-request-content-types.compileTemplate.source.parts.map() callback` (L52-L52) - Function
  - `scripts.contracts.generate-request-content-types.renderRows` (L67-L94) - Class
  - `scripts.contracts.generate-request-content-types.renderRows.flatMap() callback` (L69-L88) - Function
  - `scripts.contracts.generate-request-content-types.renderRows.flatMap() callback.WRITE_METHODS.flatMap() callback` (L70-L88) - Function
  - `scripts.contracts.generate-request-content-types.renderRows.toSorted() callback` (L91-L92) - Function
  - `scripts.contracts.generate-request-content-types.renderRows.map() callback` (L94-L94) - Function
  - `scripts.contracts.generate-request-content-types.renderRouteRows` (L102-L122) - Class
  - `scripts.contracts.generate-request-content-types.renderRouteRows.toSorted() callback` (L119-L120) - Function
  - `scripts.contracts.generate-request-content-types.renderRouteRows.map() callback` (L122-L122) - Function
- `scripts/contracts/openapi-bundle.ts`
  - `scripts.contracts.openapi-bundle.sectionPaths` (L102-L107) - Class
  - `scripts.contracts.openapi-bundle.sectionPaths.map() callback` (L106-L106) - Function
  - `scripts.contracts.openapi-bundle.VersionedPathItem` (L186-L189) - Interface
  - `scripts.contracts.openapi-bundle.withAnswerHeaders.answered.filter() callback` (L213-L214) - Function
  - `scripts.contracts.openapi-bundle.withAnswerHeaders.answered` (L213-L215) - Class
- `scripts/contracts/openapi-document.ts`
  - `scripts.contracts.openapi-document.OperationExtensions` (L22-L29) - Interface
  - `scripts.contracts.openapi-document.AppLevelResponse` (L32-L37) - Interface
  - `scripts.contracts.openapi-document.ErrorCodeEntry` (L40-L50) - Interface
  - `scripts.contracts.openapi-document.RootExtensions` (L56-L67) - Interface
  - `scripts.contracts.openapi-document.OperationEntry` (L82-L89) - Interface
  - `scripts.contracts.openapi-document.securityOpenMethods` (L146-L152) - Class
  - `scripts.contracts.openapi-document.securityOpenMethods.HTTP_METHODS.filter() callback` (L149-L152) - Function
  - `scripts.contracts.openapi-document.securityOpenMethods.map() callback` (L152-L152) - Function
- `scripts/contracts/permission-vocabulary-render.ts`
  - `scripts.contracts.permission-vocabulary-render.renderPermissionVocabulary.pairRows` (L192-L197) - Class
  - `scripts.contracts.permission-vocabulary-render.renderPermissionVocabulary.pairRows.map() callback` (L193-L196) - Function
- `scripts/contracts/personas-assembly.ts`
  - `scripts.contracts.personas-assembly.PersonaSources` (L22-L27) - Interface
  - `scripts.contracts.personas-assembly.AssembledPersonas` (L30-L37) - Interface
  - `scripts.contracts.personas-assembly.accountBlocks.starts` (L57-L60) - Class
  - `scripts.contracts.personas-assembly.accountBlocks.starts.lines.flatMap() callback` (L57-L60) - Function
  - `scripts.contracts.personas-assembly.accountBlocks.starts.map() callback` (L63-L66) - Function
- `scripts/contracts/response-headers.ts`
  - `scripts.contracts.response-headers.declares` (L39-L40) - Class
  - `scripts.contracts.response-headers.declares.some() callback` (L40-L40) - Function
- `scripts/contracts/root-assembly.ts`
  - `scripts.contracts.root-assembly.appendMissingTags.wanted` (L101-L103) - Class
  - `scripts.contracts.root-assembly.appendMissingTags.wanted.filter() callback` (L102-L102) - Function
- `scripts/eslint/controller-chain-must-catch.ts`
  - `scripts.eslint.controller-chain-must-catch.controllerChainMustCatch` (L125-L168) - Class
  - `scripts.eslint.controller-chain-must-catch.controllerChainMustCatch.create` (L137-L167) - Method
  - `scripts.eslint.controller-chain-must-catch.controllerChainMustCatch.create.CallExpression` (L139-L165) - Method
- `scripts/regenerate-artifacts.ts`
  - `scripts.regenerate-artifacts.steps` (L225-L229) - Class
  - `scripts.regenerate-artifacts.steps.STEPS.filter() callback` (L228-L228) - Function
- `src/modules/locales/repository.ts`
  - `src.modules.locales.repository.importEntries.withTransaction() callback.removedKeys` (L341-L344) - Class
  - `src.modules.locales.repository.importEntries.withTransaction() callback.removedKeys.filter() callback` (L342-L342) - Function
  - `src.modules.locales.repository.importEntries.withTransaction() callback.removedKeys.nulled.filter() callback` (L343-L343) - Function
- `src/modules/locales/services/entries.ts`
  - `src.modules.locales.services.entries.rejectBadBatch.badKey` (L259-L259) - Class
  - `src.modules.locales.services.entries.rejectBadBatch.badKey.keys.find() callback` (L259-L259) - Function

### Contract Fragment Processing & Type Generation Engine
The internal processing layer that transforms raw contract fragments into their final assembled form. It localises cross-references between OpenAPI and AsyncAPI sections, assembles authorization action joins and cookie-auth bearer/cookie wrappers, fills enum placeholders, and generates the typed payload schemas consumed by the paired frontend and the SSE dashboard. The generate-asyncapi-types module walks the merged AsyncAPI document's channel/queue/SSE entries, collects payload schema names, resolves channel protocols, and emits the Zod/TypeScript type declarations.

**Related Classes/Methods**:

- `scripts.contracts.generate-asyncapi-types.channelPayloadSchemaNames`:242-250
- `scripts.contracts.asyncapi-section-fragments.localiseOpenApiReferences`:127-161
- `scripts.contracts.authorization-assembly.joinActions`:130-142
- `scripts.contracts.cookie-auth.takesBearer`:23-26

**Source Files:**

- `scripts/audit/code-shape/scripts/generate-shallow-candidates.ts`
  - `scripts.audit.code-shape.scripts.generate-shallow-candidates.rawConfig.ts.readConfigFile() callback` (L43-L44) - Function
  - `scripts.audit.code-shape.scripts.generate-shallow-candidates.rawConfig` (L43-L45) - Class
- `scripts/audit/tier-parity/tier-parity.ts`
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.allowed.inScope.flatMap() callback.entry` (L110-L110) - Class
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.allowed.inScope.flatMap() callback.entry.entries.find() callback` (L110-L110) - Function
- `scripts/contracts/asyncapi-section-fragments.ts`
  - `scripts.contracts.asyncapi-section-fragments.localiseReferencesIn` (L80-L95) - Class
  - `scripts.contracts.asyncapi-section-fragments.localiseReferencesIn.Pair` (L84-L92) - Method
  - `scripts.contracts.asyncapi-section-fragments.localiseOpenApiReferences` (L127-L161) - Class
  - `scripts.contracts.asyncapi-section-fragments.localiseOpenApiReferences.users` (L133-L137) - Class
  - `scripts.contracts.asyncapi-section-fragments.localiseOpenApiReferences.users.schemas.items.flatMap() callback` (L134-L135) - Function
  - `scripts.contracts.asyncapi-section-fragments.localiseOpenApiReferences.users.filter() callback` (L137-L137) - Function
  - `scripts.contracts.asyncapi-section-fragments.localiseOpenApiReferences.references.filter() callback` (L142-L142) - Function
- `scripts/contracts/authorization-assembly.ts`
  - `scripts.contracts.authorization-assembly.joinActions` (L130-L142) - Class
  - `scripts.contracts.authorization-assembly.joinActions.map() callback` (L141-L141) - Function
  - `scripts.contracts.authorization-assembly.assembleAuthorizationKeys.sets` (L175-L178) - Class
  - `scripts.contracts.authorization-assembly.assembleAuthorizationKeys.sets.blocks.map() callback` (L176-L176) - Function
  - `scripts.contracts.authorization-assembly.assembleAuthorizationKeys.sets.filter() callback` (L177-L177) - Function
- `scripts/contracts/build-bundles.ts`
  - `scripts.contracts.build-bundles.named` (L39-L39) - Class
  - `scripts.contracts.build-bundles.named.arguments_.filter() callback` (L39-L39) - Function
- `scripts/contracts/cookie-auth.ts`
  - `scripts.contracts.cookie-auth.takesBearer` (L23-L26) - Class
  - `scripts.contracts.cookie-auth.takesBearer.security.some() callback` (L26-L26) - Function
  - `scripts.contracts.cookie-auth.withCookieAuth` (L34-L45) - Class
  - `scripts.contracts.cookie-auth.withCookieAuth.operation.security.every() callback` (L37-L37) - Function
- `scripts/contracts/fill-enum.ts`
  - `scripts.contracts.fill-enum.dropEmptied.holders` (L150-L150) - Class
  - `scripts.contracts.fill-enum.dropEmptied.holders.HTTP_METHODS.map() callback` (L150-L150) - Function
- `scripts/contracts/generate-asyncapi-types.ts`
  - `scripts.contracts.generate-asyncapi-types.collectChannelMessageEntries` (L187-L205) - Class
  - `scripts.contracts.generate-asyncapi-types.collectChannelMessageEntries.filter() callback` (L193-L193) - Function
  - `scripts.contracts.generate-asyncapi-types.collectChannelMessageEntries.map() callback` (L194-L204) - Function
  - `scripts.contracts.generate-asyncapi-types.collectChannelMessageEntries.toSorted() callback` (L205-L205) - Function
  - `scripts.contracts.generate-asyncapi-types.channelProtocols` (L217-L233) - Class
  - `scripts.contracts.generate-asyncapi-types.channelProtocols.map() callback` (L222-L232) - Function
  - `scripts.contracts.generate-asyncapi-types.channelProtocols.filter() callback` (L233-L233) - Function
  - `scripts.contracts.generate-asyncapi-types.channelPayloadSchemaNames` (L242-L250) - Class
  - `scripts.contracts.generate-asyncapi-types.channelPayloadSchemaNames.map() callback` (L249-L249) - Function
  - `scripts.contracts.generate-asyncapi-types.channelPayloadSchemaNames.filter() callback` (L250-L250) - Function
  - `scripts.contracts.generate-asyncapi-types.renderChannelNamespace.entries` (L334-L336) - Class
  - `scripts.contracts.generate-asyncapi-types.renderChannelNamespace.entries.channelNames.map() callback` (L335-L335) - Function
  - `scripts.contracts.generate-asyncapi-types.sseEntries` (L443-L447) - Class
  - `scripts.contracts.generate-asyncapi-types.sseEntries.collectChannelMessageEntries() callback` (L446-L446) - Function
  - `scripts.contracts.generate-asyncapi-types.domainEventEntries.collectChannelMessageEntries() callback` (L453-L454) - Function
  - `scripts.contracts.generate-asyncapi-types.domainEventEntries` (L453-L455) - Class
  - `scripts.contracts.generate-asyncapi-types.queuePayloadSchemaNames` (L465-L473) - Class
  - `scripts.contracts.generate-asyncapi-types.queuePayloadSchemaNames.filter() callback` (L468-L470) - Function
  - `scripts.contracts.generate-asyncapi-types.queuePayloadSchemaNames.flatMap() callback` (L472-L472) - Function
  - `scripts.contracts.generate-asyncapi-types.buildOutput.sections` (L634-L674) - Class
  - `scripts.contracts.generate-asyncapi-types.buildOutput.sections.sseEntries.map() callback` (L660-L660) - Function
  - `scripts.contracts.generate-asyncapi-types.buildOutput.sections.domainEventEntries.map() callback` (L668-L668) - Function
  - `scripts.contracts.generate-asyncapi-types.then() callback.restModels` (L685-L685) - Class
  - `scripts.contracts.generate-asyncapi-types.then() callback.restModels.models.flatMap() callback` (L685-L685) - Function
- `scripts/contracts/generate-request-content-types.ts`
  - `scripts.contracts.generate-request-content-types.renderRouteRows.map() callback.owner.HTTP_METHODS.map() callback` (L108-L108) - Function
  - `scripts.contracts.generate-request-content-types.renderRouteRows.map() callback.owner` (L108-L110) - Class
  - `scripts.contracts.generate-request-content-types.renderRouteRows.map() callback.owner.find() callback` (L109-L109) - Function
- `scripts/contracts/generate-upload-types.ts`
  - `scripts.contracts.generate-upload-types.MediaType` (L27-L30) - Interface
  - `scripts.contracts.generate-upload-types.OpenApiDocument` (L36-L42) - Interface
  - `scripts.contracts.generate-upload-types.map() callback` (L88-L88) - Function
  - `scripts.contracts.generate-upload-types.types` (L101-L101) - Class
  - `scripts.contracts.generate-upload-types.types.map() callback` (L101-L101) - Function
- `scripts/contracts/openapi-document.ts`
  - `scripts.contracts.openapi-document.operationsOf` (L130-L136) - Class
  - `scripts.contracts.openapi-document.operationsOf.flatMap() callback` (L131-L135) - Function
  - `scripts.contracts.openapi-document.operationsOf.flatMap() callback.HTTP_METHODS.flatMap() callback` (L132-L135) - Function
- `scripts/contracts/permission-vocabulary-render.ts`
  - `scripts.contracts.permission-vocabulary-render.PermissionVocabulary` (L15-L30) - Interface
  - `scripts.contracts.permission-vocabulary-render.fieldOfEach` (L75-L91) - Class
  - `scripts.contracts.permission-vocabulary-render.fieldOfEach.entries.map() callback` (L79-L90) - Function
  - `scripts.contracts.permission-vocabulary-render.readPermissionVocabulary.ruleIds.ruleActions.map() callback` (L147-L147) - Function
  - `scripts.contracts.permission-vocabulary-render.readPermissionVocabulary.pairs.subjects.map() callback` (L153-L153) - Function
- `scripts/contracts/personas-assembly.ts`
  - `scripts.contracts.personas-assembly.accountBlocks.lastLine` (L62-L62) - Class
  - `scripts.contracts.personas-assembly.accountBlocks.lastLine.lines.findLastIndex() callback` (L62-L62) - Function
- `scripts/contracts/prune-unused.ts`
  - `scripts.contracts.prune-unused.Findings` (L30-L37) - Interface
  - `scripts.contracts.prune-unused.reachable` (L73-L86) - Class
  - `scripts.contracts.prune-unused.reachable.filter() callback` (L84-L84) - Function
  - `scripts.contracts.prune-unused.pruneUnused` (L91-L112) - Class
  - `scripts.contracts.prune-unused.pruneUnused.document.tags.filter() callback` (L105-L105) - Function
  - `scripts.contracts.prune-unused.pruneUnused.map() callback` (L110-L110) - Function
  - `scripts.contracts.prune-unused.pruneUnused.map() callback.tags.group.tags.filter() callback` (L110-L110) - Function
  - `scripts.contracts.prune-unused.pruneUnused.filter() callback` (L111-L111) - Function
- `scripts/contracts/response-headers.ts`
  - `scripts.contracts.response-headers.inlineResponsesOf` (L46-L52) - Class
  - `scripts.contracts.response-headers.inlineResponsesOf.flatMap() callback` (L48-L49) - Function
  - `scripts.contracts.response-headers.inlineResponsesOf.filter() callback` (L52-L52) - Function
  - `scripts.contracts.response-headers.writeResponsesOf` (L60-L68) - Class
  - `scripts.contracts.response-headers.writeResponsesOf.filter() callback` (L64-L65) - Function
  - `scripts.contracts.response-headers.writeResponsesOf.flatMap() callback` (L67-L67) - Function
  - `scripts.contracts.response-headers.takesIdempotencyKey` (L97-L100) - Class
  - `scripts.contracts.response-headers.takesIdempotencyKey.some() callback` (L99-L99) - Function
- `scripts/contracts/root-assembly.ts`
  - `scripts.contracts.root-assembly.tierOfModule` (L199-L208) - Class
  - `scripts.contracts.root-assembly.tierOfModule.tags.filter() callback` (L206-L206) - Function
  - `scripts.contracts.root-assembly.readModuleFragments` (L218-L230) - Class
  - `scripts.contracts.root-assembly.readModuleFragments.map() callback` (L219-L230) - Function
  - `scripts.contracts.root-assembly.readModuleFragments.map() callback.tags.operations.flatMap() callback` (L226-L226) - Function
- `scripts/contracts/shared-rules-render.ts`
  - `scripts.contracts.shared-rules-render.renderKeyed.keys` (L64-L64) - Class
  - `scripts.contracts.shared-rules-render.renderKeyed.keys.entries.map() callback` (L64-L64) - Function
- `scripts/eslint/comment-links.ts`
  - `scripts.eslint.comment-links.commentLinks` (L81-L114) - Class
  - `scripts.eslint.comment-links.commentLinks.create` (L96-L113) - Method
  - `scripts.eslint.comment-links.commentLinks.create.Program` (L98-L111) - Method
- `src/modules/locales/repository.ts`
  - `src.modules.locales.repository.importEntries.withTransaction() callback.incoming` (L334-L338) - Class
  - `src.modules.locales.repository.importEntries.withTransaction() callback.incoming.inputs.flatMap() callback` (L335-L336) - Function
  - `src.modules.locales.repository.importEntries.withTransaction() callback.nulled` (L339-L339) - Class
  - `src.modules.locales.repository.importEntries.withTransaction() callback.nulled.inputs.filter() callback` (L339-L339) - Function
  - `src.modules.locales.repository.importEntries.withTransaction() callback.nulled.map() callback` (L339-L339) - Function
  - `src.modules.locales.repository.deleteLocaleCascade` (L407-L413) - Class
  - `src.modules.locales.repository.deleteLocaleCascade.then() callback` (L411-L412) - Function
  - `src.modules.locales.repository.deleteLocaleCascade.then() callback.then() callback` (L412-L412) - Function
- `src/modules/locales/services/entries.ts`
  - `src.modules.locales.services.entries.importEntries.deleted` (L311-L311) - Class
  - `src.modules.locales.services.entries.importEntries.deleted.inputs.filter() callback` (L311-L311) - Function
  - `src.modules.locales.services.entries.importEntries.deleted.map() callback` (L311-L311) - Function
- `src/modules/locales/services/translations.ts`
  - `src.modules.locales.services.translations.writePlannedTranslations.textUnchanged` (L283-L287) - Class
  - `src.modules.locales.services.translations.writePlannedTranslations.textUnchanged.every() callback` (L285-L286) - Function
