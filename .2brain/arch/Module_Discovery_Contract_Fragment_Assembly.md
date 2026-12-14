---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Module_Discovery_Contract_Fragment_Assembly
---

```mermaid
graph LR
    Module_Tree_Enumeration_Contract_Fragment_Normalisation["Module Tree Enumeration & Contract Fragment Normalisation"]
    Scaffold_CLI_Front_End_Scenario_Registry_Rendering["Scaffold CLI Front-End & Scenario Registry Rendering"]
    Scaffold_Plan_Code_Template_Emission["Scaffold Plan & Code Template Emission"]
    Scaffold_CLI_Front_End_Scenario_Registry_Rendering -- "Typed options and name derivation feed plan construction" --> Scaffold_Plan_Code_Template_Emission
    Scaffold_Plan_Code_Template_Emission -- "Pre-write collision detection reads existing module contract fragments" --> Module_Tree_Enumeration_Contract_Fragment_Normalisation
```

## Details

The 'what exists' layer. It walks the module tree on disk (modules-on-disk) to discover every enabled module and its descriptor, then extracts each module's contract fragments — OpenAPI path sections, AsyncAPI channel/event sections, authorization role grant sets, and cookie definitions — into a normalised in-memory representation. The extends-map and fill-enum helpers resolve cross-fragment $ref chains and populate enum values so that downstream bundle builders receive self-contained, reference-localised fragments. This group is the input producer for the bundle-building stage and the module registry that the scenario seeder's compile-time assertion validates against.

### Module Tree Enumeration & Contract Fragment Normalisation
The 'what exists' discovery layer. It is the single place a build step asks 'which modules ship X' — walking src/modules to find every enabled module and its descriptor — and then extracts each module's contract fragments (OpenAPI path sections, AsyncAPI channel/event sections, authorization role grant sets, cookie definitions) into a normalised in-memory representation. The extends-map and fill-enum helpers resolve cross-fragment $ref chains and populate enum values so downstream bundle builders receive self-contained, reference-localised fragments. This group is the input producer for the bundle-building stage and the module registry the scenario seeder's compile-time assertion validates against.

**Related Classes/Methods**:

- `scripts.modules-on-disk.modulesWith`:26-31
- `scripts.contracts.asyncapi-section-fragments.sectionFragments`:47-51
- `scripts.contracts.authorization-roles-assembly.grantSets`:107-145
- `scripts.contracts.asyncapi-bundles.fragmentsFor`:146-147

**Source Files:**

- `scenarios/personas-schema.ts`
  - `scenarios.personas-schema.personasSchema.accounts.PERSONA_NAMES.map() callback` (L50-L50) - Function
- `scripts/contracts/asyncapi-bundles.ts`
  - `scripts.contracts.asyncapi-bundles.internalSections` (L65-L68) - Class
  - `scripts.contracts.asyncapi-bundles.internalSections.map() callback` (L67-L67) - Function
  - `scripts.contracts.asyncapi-bundles.fragmentsFor` (L146-L147) - Class
  - `scripts.contracts.asyncapi-bundles.fragmentsFor.sections.flatMap() callback` (L147-L147) - Function
  - `scripts.contracts.asyncapi-bundles.marker` (L150-L155) - Class
  - `scripts.contracts.asyncapi-bundles.marker.sections.map() callback` (L153-L153) - Function
  - `scripts.contracts.asyncapi-bundles.marker.map() callback` (L154-L154) - Function
- `scripts/contracts/asyncapi-section-fragments.ts`
  - `scripts.contracts.asyncapi-section-fragments.sectionFragments` (L47-L51) - Class
  - `scripts.contracts.asyncapi-section-fragments.sectionFragments.map() callback` (L50-L50) - Function
  - `scripts.contracts.asyncapi-section-fragments.RestReference` (L66-L71) - Interface
  - `scripts.contracts.asyncapi-section-fragments.localiseReferencesIn` (L80-L95) - Class
  - `scripts.contracts.asyncapi-section-fragments.localiseReferencesIn.Pair` (L84-L92) - Method
  - `scripts.contracts.asyncapi-section-fragments.localiseOpenApiReferences.users` (L133-L137) - Class
  - `scripts.contracts.asyncapi-section-fragments.localiseOpenApiReferences.users.schemas.items.flatMap() callback` (L134-L135) - Function
  - `scripts.contracts.asyncapi-section-fragments.localiseOpenApiReferences.users.filter() callback` (L137-L137) - Function
- `scripts/contracts/authorization-roles-assembly.ts`
  - `scripts.contracts.authorization-roles-assembly.AuthorizationRolesSources` (L34-L39) - Interface
  - `scripts.contracts.authorization-roles-assembly.holds` (L52-L53) - Class
  - `scripts.contracts.authorization-roles-assembly.holds.sets.items.some() callback` (L53-L53) - Function
  - `scripts.contracts.authorization-roles-assembly.Holders` (L61-L66) - Interface
  - `scripts.contracts.authorization-roles-assembly.grantSets` (L107-L145) - Class
  - `scripts.contracts.authorization-roles-assembly.grantSets.filter() callback` (L129-L129) - Function
  - `scripts.contracts.authorization-roles-assembly.assembleAuthorizationRoles.find.role` (L197-L197) - Class
  - `scripts.contracts.authorization-roles-assembly.assembleAuthorizationRoles.find.role.roles.items.find() callback` (L197-L197) - Function
  - `scripts.contracts.authorization-roles-assembly.assembleAuthorizationRoles.fragments` (L202-L205) - Class
  - `scripts.contracts.authorization-roles-assembly.assembleAuthorizationRoles.fragments.map() callback` (L202-L205) - Function
- `scripts/contracts/build-bundles.ts`
  - `scripts.contracts.build-bundles.named` (L39-L39) - Class
  - `scripts.contracts.build-bundles.named.arguments_.filter() callback` (L39-L39) - Function
  - `scripts.contracts.build-bundles.run.generated` (L119-L119) - Class
  - `scripts.contracts.build-bundles.run.generated.selected.filter() callback` (L119-L119) - Function
  - `scripts.contracts.build-bundles.run.generated.map() callback` (L127-L127) - Function
- `scripts/contracts/cookies-assembly.ts`
  - `scripts.contracts.cookies-assembly.CookiesSources` (L23-L28) - Interface
  - `scripts.contracts.cookies-assembly.assembleCookies` (L44-L68) - Class
  - `scripts.contracts.cookies-assembly.assembleCookies.filter() callback` (L58-L58) - Function
- `scripts/contracts/extends-map.ts`
  - `scripts.contracts.extends-map.isStringList` (L15-L16) - Class
  - `scripts.contracts.extends-map.isStringList.value.every() callback` (L16-L16) - Function
- `scripts/contracts/fill-enum.ts`
  - `scripts.contracts.fill-enum.isStringList` (L49-L50) - Class
  - `scripts.contracts.fill-enum.isStringList.value.every() callback` (L50-L50) - Function
- `scripts/contracts/fragments.ts`
  - `scripts.contracts.fragments.DeclaredTag` (L19-L26) - Interface
  - `scripts.contracts.fragments.DeclaredSection` (L38-L43) - Interface
  - `scripts.contracts.fragments.OpenApiFragment` (L49-L60) - Interface
  - `scripts.contracts.fragments.AuthorizationRule` (L82-L89) - Interface
  - `scripts.contracts.fragments.AuthorizationSet` (L92-L99) - Interface
  - `scripts.contracts.fragments.AuthorizationFragment` (L102-L109) - Interface
- `scripts/contracts/frontend-links-assembly.ts`
  - `scripts.contracts.frontend-links-assembly.assembleFrontendLinks.addRows` (L61-L77) - Class
  - `scripts.contracts.frontend-links-assembly.assembleFrontendLinks.addRows.filter() callback` (L69-L69) - Function
- `scripts/contracts/generate-asyncapi-types.ts`
  - `scripts.contracts.generate-asyncapi-types.collectChannelMessageEntries` (L187-L205) - Class
  - `scripts.contracts.generate-asyncapi-types.collectChannelMessageEntries.filter() callback` (L193-L193) - Function
  - `scripts.contracts.generate-asyncapi-types.collectChannelMessageEntries.map() callback` (L194-L204) - Function
  - `scripts.contracts.generate-asyncapi-types.collectChannelMessageEntries.toSorted() callback` (L205-L205) - Function
  - `scripts.contracts.generate-asyncapi-types.renderLiteralArray.lines` (L260-L260) - Class
  - `scripts.contracts.generate-asyncapi-types.renderLiteralArray.lines.values.map() callback` (L260-L260) - Function
  - `scripts.contracts.generate-asyncapi-types.sseEntries` (L443-L447) - Class
  - `scripts.contracts.generate-asyncapi-types.sseEntries.collectChannelMessageEntries() callback` (L446-L446) - Function
  - `scripts.contracts.generate-asyncapi-types.domainEventEntries.collectChannelMessageEntries() callback` (L453-L454) - Function
  - `scripts.contracts.generate-asyncapi-types.domainEventEntries` (L453-L455) - Class
  - `scripts.contracts.generate-asyncapi-types.channelNamespaceBlocks` (L476-L483) - Class
  - `scripts.contracts.generate-asyncapi-types.channelNamespaceBlocks.filter() callback` (L480-L480) - Function
  - `scripts.contracts.generate-asyncapi-types.channelNamespaceBlocks.map() callback` (L483-L483) - Function
- `scripts/contracts/generate-request-content-types.ts`
  - `scripts.contracts.generate-request-content-types.compileTemplate.source` (L51-L53) - Class
  - `scripts.contracts.generate-request-content-types.compileTemplate.source.parts.map() callback` (L52-L52) - Function
  - `scripts.contracts.generate-request-content-types.renderRouteRows` (L102-L122) - Class
  - `scripts.contracts.generate-request-content-types.map() callback` (L104-L117) - Function
  - `scripts.contracts.generate-request-content-types.renderRouteRows.map() callback.methods.HTTP_METHODS.filter() callback` (L105-L105) - Function
  - `scripts.contracts.generate-request-content-types.renderRouteRows.map() callback.methods.map() callback` (L105-L106) - Function
  - `scripts.contracts.generate-request-content-types.renderRouteRows.map() callback.methods` (L105-L107) - Class
  - `scripts.contracts.generate-request-content-types.renderRouteRows.toSorted() callback` (L119-L120) - Function
  - `scripts.contracts.generate-request-content-types.renderRouteRows.map() callback` (L122-L122) - Function
- `scripts/contracts/generate-shared-rule-schemas.ts`
  - `scripts.contracts.generate-shared-rule-schemas.GeneratedSource` (L38-L45) - Interface
  - `scripts.contracts.generate-shared-rule-schemas.loadModuleSource` (L79-L86) - Class
  - `scripts.contracts.generate-shared-rule-schemas.loadModuleSource.then() callback` (L81-L85) - Function
  - `scripts.contracts.generate-shared-rule-schemas.camelCaseOf` (L89-L90) - Class
  - `scripts.contracts.generate-shared-rule-schemas.camelCaseOf.name.replaceAll() callback` (L90-L90) - Function
  - `scripts.contracts.generate-shared-rule-schemas.ModuleBlock` (L93-L104) - Interface
  - `scripts.contracts.generate-shared-rule-schemas.MODULE_BLOCKS` (L110-L127) - Class
  - `scripts.contracts.generate-shared-rule-schemas.MODULE_BLOCKS.exportName` (L123-L123) - Method
  - `scripts.contracts.generate-shared-rule-schemas.MODULE_BLOCKS.description` (L124-L125) - Method
  - `scripts.contracts.generate-shared-rule-schemas.collectBlockSources` (L135-L159) - Class
  - `scripts.contracts.generate-shared-rule-schemas.collectBlockSources.flatMap() callback` (L136-L159) - Function
  - `scripts.contracts.generate-shared-rule-schemas.collectSources` (L183-L201) - Class
  - `scripts.contracts.generate-shared-rule-schemas.collectSources.map() callback` (L185-L185) - Function
  - `scripts.contracts.generate-shared-rule-schemas.collectSources.then() callback` (L186-L201) - Function
  - `scripts.contracts.generate-shared-rule-schemas.collectSources.then() callback.flatMap() callback` (L187-L196) - Function
  - `scripts.contracts.generate-shared-rule-schemas.collectSources.then() callback.MODULE_BLOCKS.flatMap() callback` (L200-L200) - Function
  - `scripts.contracts.generate-shared-rule-schemas.writeGenerated` (L209-L222) - Class
  - `scripts.contracts.generate-shared-rule-schemas.writeGenerated.then() callback` (L219-L221) - Function
  - `scripts.contracts.generate-shared-rule-schemas.then() callback` (L226-L226) - Function
  - `scripts.contracts.generate-shared-rule-schemas.then() callback.sources.map() callback` (L226-L226) - Function
- `scripts/contracts/image-upload-encoding.ts`
  - `scripts.contracts.image-upload-encoding.isTypeList` (L22-L25) - Class
  - `scripts.contracts.image-upload-encoding.isTypeList.value.every() callback` (L25-L25) - Function
- `scripts/contracts/openapi-document.ts`
  - `scripts.contracts.openapi-document.securityOpenMethods` (L146-L152) - Class
  - `scripts.contracts.openapi-document.securityOpenMethods.HTTP_METHODS.filter() callback` (L149-L152) - Function
  - `scripts.contracts.openapi-document.securityOpenMethods.map() callback` (L152-L152) - Function
- `scripts/contracts/openapi-extensions.ts`
  - `scripts.contracts.openapi-extensions.isNameList` (L354-L355) - Class
  - `scripts.contracts.openapi-extensions.isNameList.value.every() callback` (L355-L355) - Function
- `scripts/contracts/permission-vocabulary-render.ts`
  - `scripts.contracts.permission-vocabulary-render.fieldOfEach` (L75-L91) - Class
  - `scripts.contracts.permission-vocabulary-render.fieldOfEach.entries.map() callback` (L79-L90) - Function
  - `scripts.contracts.permission-vocabulary-render.renderPermissionVocabulary.pairRows.map() callback.list` (L194-L194) - Class
  - `scripts.contracts.permission-vocabulary-render.renderPermissionVocabulary.pairRows.map() callback.list.actions.map() callback` (L194-L194) - Function
- `scripts/contracts/personas-assembly.ts`
  - `scripts.contracts.personas-assembly.PersonaSources` (L22-L27) - Interface
  - `scripts.contracts.personas-assembly.AssembledPersonas` (L30-L37) - Interface
  - `scripts.contracts.personas-assembly.accountBlocks` (L56-L67) - Class
  - `scripts.contracts.personas-assembly.accountBlocks.starts` (L57-L60) - Class
  - `scripts.contracts.personas-assembly.accountBlocks.starts.lines.flatMap() callback` (L57-L60) - Function
  - `scripts.contracts.personas-assembly.accountBlocks.starts.map() callback` (L63-L66) - Function
  - `scripts.contracts.personas-assembly.assemblePersonas` (L76-L110) - Class
  - `scripts.contracts.personas-assembly.assemblePersonas.anchor` (L85-L85) - Class
  - `scripts.contracts.personas-assembly.assemblePersonas.anchor.find() callback` (L85-L85) - Function
  - `scripts.contracts.personas-assembly.assemblePersonas.some() callback` (L90-L90) - Function
  - `scripts.contracts.personas-assembly.assemblePersonas.filter() callback` (L99-L99) - Function
  - `scripts.contracts.personas-assembly.assemblePersonas.moduleNames.names.filter() callback` (L109-L109) - Function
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
  - `scripts.contracts.response-headers.declares` (L39-L40) - Class
  - `scripts.contracts.response-headers.declares.some() callback` (L40-L40) - Function
  - `scripts.contracts.response-headers.takesIdempotencyKey` (L97-L100) - Class
  - `scripts.contracts.response-headers.takesIdempotencyKey.some() callback` (L99-L99) - Function
- `scripts/contracts/root-assembly.ts`
  - `scripts.contracts.root-assembly.ModuleFragment` (L33-L44) - Interface
  - `scripts.contracts.root-assembly.appendMissingTags.used` (L100-L100) - Class
  - `scripts.contracts.root-assembly.appendMissingTags.used.fragments.flatMap() callback` (L100-L100) - Function
  - `scripts.contracts.root-assembly.tierOfModule` (L199-L208) - Class
  - `scripts.contracts.root-assembly.tierOfModule.tags.filter() callback` (L206-L206) - Function
  - `scripts.contracts.root-assembly.readModuleFragments` (L218-L230) - Class
  - `scripts.contracts.root-assembly.readModuleFragments.map() callback` (L219-L230) - Function
  - `scripts.contracts.root-assembly.readModuleFragments.map() callback.operations` (L221-L221) - Class
  - `scripts.contracts.root-assembly.readModuleFragments.map() callback.operations.flatMap() callback` (L221-L221) - Function
  - `scripts.contracts.root-assembly.readModuleFragments.map() callback.tags.operations.flatMap() callback` (L226-L226) - Function
- `scripts/contracts/shared-rules-render.ts`
  - `scripts.contracts.shared-rules-render.docblock` (L30-L38) - Class
  - `scripts.contracts.shared-rules-render.docblock.lines.map() callback` (L35-L35) - Function
  - `scripts.contracts.shared-rules-render.renderKeyed.keys` (L64-L64) - Class
  - `scripts.contracts.shared-rules-render.renderKeyed.keys.entries.map() callback` (L64-L64) - Function
  - `scripts.contracts.shared-rules-render.renderKeyed.rows` (L66-L69) - Class
  - `scripts.contracts.shared-rules-render.renderKeyed.rows.entries.map() callback` (L67-L68) - Function
  - `scripts.contracts.shared-rules-render.renderGenerated` (L112-L116) - Class
  - `scripts.contracts.shared-rules-render.renderGenerated.spec.exports.map() callback` (L115-L115) - Function
- `scripts/docs/generate-audit-actions.ts`
  - `scripts.docs.generate-audit-actions.collectDeclaredActions.moduleActions` (L103-L114) - Class
  - `scripts.docs.generate-audit-actions.collectDeclaredActions.moduleActions.map() callback` (L104-L113) - Function
  - `scripts.docs.generate-audit-actions.collectDeclaredActions.moduleActions.map() callback.map() callback` (L107-L112) - Function
- `scripts/docs/generate-scenario-registries.ts`
  - `scripts.docs.generate-scenario-registries.then() callback` (L29-L31) - Function
  - `scripts.docs.generate-scenario-registries.catch() callback` (L32-L35) - Function
- `scripts/docs/marker-block.ts`
  - `scripts.docs.marker-block.MarkerBlock` (L19-L26) - Interface
  - `scripts.docs.marker-block.MarkerPageOptions` (L29-L42) - Interface
- `scripts/modules-on-disk.ts`
  - `scripts.modules-on-disk.modulesWith` (L26-L31) - Class
  - `scripts.modules-on-disk.filter() callback` (L28-L28) - Function
  - `scripts.modules-on-disk.modulesWith.map() callback` (L29-L29) - Function
  - `scripts.modules-on-disk.modulesWith.filter() callback` (L30-L30) - Function
- `scripts/scaffold/apply.ts`
  - `scripts.scaffold.apply.takenSchemaNames.names.flatMap() callback` (L24-L25) - Function
  - `scripts.scaffold.apply.takenSchemaNames.names` (L24-L26) - Class
  - `scripts.scaffold.apply.labelledFields` (L35-L52) - Class
  - `scripts.scaffold.apply.labelledFields.dictionaries` (L37-L42) - Class
  - `scripts.scaffold.apply.labelledFields.dictionaries.map() callback` (L39-L40) - Function
  - `scripts.scaffold.apply.labelledFields.dictionaries.flatMap() callback` (L44-L50) - Function

### Scaffold CLI Front-End & Scenario Registry Rendering
The command-line and naming front end of the module scaffolder, plus the read-side rendering of the scenario/doubles/levers registries. It parses the scaffold:module argv into a typed ScaffoldOptions (or a printable refusal), derives every spelling of a new module's name from the folder name so no template re-derives its own casing, and renders the generated scenario registries (module-fixtures, scenarios, persona-ids, and the doubles/development/levers registries) from the file tree — reading only file names and one export const line per file, never the body, so deleting a module is just deleting files. This group is the pure, I/O-free decision layer that the CLI shell and the plan builder both consume.

**Related Classes/Methods**:

- `scripts.scaffold.scenario-registry.renderDoublesRegistry`:201-227
- `scripts.scaffold.scenario-registry.foldersDeclaring`:81-95

**Source Files:**

- `scripts/scaffold/names.ts`
  - `scripts.scaffold.names.pascal` (L58-L62) - Class
  - `scripts.scaffold.names.pascal.map() callback` (L61-L61) - Function
- `scripts/scaffold/options.ts`
  - `scripts.scaffold.options.ScaffoldOptions` (L11-L24) - Interface
  - `scripts.scaffold.options.ParseRefusal` (L39-L42) - Interface
  - `scripts.scaffold.options.parseArguments.positional` (L61-L67) - Class
  - `scripts.scaffold.options.parseArguments.positional.argv.filter() callback` (L61-L67) - Function
- `scripts/scaffold/scaffold-module.ts`
  - `scripts.scaffold.scaffold-module.main.plan` (L39-L44) - Class
  - `scripts.scaffold.scaffold-module.main.plan.catch() callback` (L40-L43) - Function
  - `scripts.scaffold.scaffold-module.then() callback` (L68-L71) - Function
- `scripts/scaffold/scenario-registry.ts`
  - `scripts.scaffold.scenario-registry.GeneratedFile` (L32-L37) - Interface
  - `scripts.scaffold.scenario-registry.foldersDeclaring` (L81-L95) - Class
  - `scripts.scaffold.scenario-registry.filter() callback` (L88-L88) - Function
  - `scripts.scaffold.scenario-registry.foldersDeclaring.map() callback` (L89-L89) - Function
  - `scripts.scaffold.scenario-registry.foldersDeclaring.filter() callback` (L90-L93) - Function
  - `scripts.scaffold.scenario-registry.identifier` (L101-L102) - Class
  - `scripts.scaffold.scenario-registry.identifier.name.replaceAll() callback` (L102-L102) - Function
  - `scripts.scaffold.scenario-registry.namesIn` (L109-L114) - Class
  - `scripts.scaffold.scenario-registry.namesIn.flatMap() callback` (L112-L112) - Function
  - `scripts.scaffold.scenario-registry.renderCollection.imports.entries.map() callback` (L128-L129) - Function
  - `scripts.scaffold.scenario-registry.renderCollection.declaration.entries.map() callback` (L132-L132) - Function
  - `scripts.scaffold.scenario-registry.renderFixtureRegistry.modules` (L142-L144) - Class
  - `scripts.scaffold.scenario-registry.renderFixtureRegistry.modules.filter() callback` (L143-L143) - Function
  - `scripts.scaffold.scenario-registry.renderFixtureRegistry.modules.map() callback` (L144-L144) - Function
  - `scripts.scaffold.scenario-registry.renderScenarioRegistry.named` (L160-L164) - Class
  - `scripts.scaffold.scenario-registry.renderScenarioRegistry.named.map() callback` (L160-L164) - Function
  - `scripts.scaffold.scenario-registry.renderPersonaIdRegistry` (L182-L195) - Class
  - `scripts.scaffold.scenario-registry.renderDoublesRegistry` (L201-L227) - Class
  - `scripts.scaffold.scenario-registry.renderDoublesRegistry.folders.map() callback` (L216-L216) - Function
  - `scripts.scaffold.scenario-registry.renderDevelopmentDoublesRegistry` (L234-L261) - Class
  - `scripts.scaffold.scenario-registry.folders.map() callback` (L244-L245) - Function
  - `scripts.scaffold.scenario-registry.renderDevelopmentDoublesRegistry.folders.map() callback` (L249-L249) - Function
  - `scripts.scaffold.scenario-registry.renderLeversRegistry` (L267-L294) - Class
  - `scripts.scaffold.scenario-registry.renderLeversRegistry.folders.map() callback` (L282-L282) - Function

### Scaffold Plan & Code Template Emission
The pure planning and template-emission core of the scaffolder. Given validated options and derived names, it produces a ScaffoldPlan — a disk-free, unit-testable list of PlannedFile entries (repo-relative path + unformatted content) covering the module's runtime files, audit vocabulary, contract fragment, and documentation — by rendering the notes-module core as plain template literals. It also owns the write-side of the scenario registries (writeScenarioRegistries, staleScenarioRegistries) so that generation is idempotent and only rewrites files whose content changed. This group is the 'what to write' producer that the CLI front end (Group 2) drives and that Prettier then formats before the files touch disk.

**Related Classes/Methods**:

- `scripts.scaffold.plan.collidingSchemas`:183-192
- `scripts.scaffold.templates-code.auditEntries`:96-105
- `scripts.scaffold.scenario-registry.writeScenarioRegistries`:348-357

**Source Files:**

- `scripts/scaffold/names.ts`
  - `scripts.scaffold.names.snake` (L76-L77) - Class
  - `scripts.scaffold.names.snake.replaceAll() callback` (L77-L77) - Function
- `scripts/scaffold/plan.ts`
  - `scripts.scaffold.plan.PlannedFile` (L16-L21) - Interface
  - `scripts.scaffold.plan.ScaffoldPlan` (L24-L29) - Interface
  - `scripts.scaffold.plan.collidingSchemas` (L183-L192) - Class
  - `scripts.scaffold.plan.collidingSchemas.filter() callback` (L192-L192) - Function
- `scripts/scaffold/scenario-registry.ts`
  - `scripts.scaffold.scenario-registry.renderPersonaIdRegistry.modules.filter() callback` (L184-L185) - Function
  - `scripts.scaffold.scenario-registry.renderPersonaIdRegistry.modules` (L184-L186) - Class
  - `scripts.scaffold.scenario-registry.renderPersonaIdRegistry.modules.map() callback` (L192-L192) - Function
  - `scripts.scaffold.scenario-registry.renderScenarioRegistries` (L323-L340) - Class
  - `scripts.scaffold.scenario-registry.renderScenarioRegistries.then() callback` (L328-L339) - Function
  - `scripts.scaffold.scenario-registry.renderScenarioRegistries.then() callback.SCENARIO_REGISTRY_FILES.map() callback` (L330-L333) - Function
  - `scripts.scaffold.scenario-registry.renderScenarioRegistries.then() callback.map() callback` (L333-L337) - Function
  - `scripts.scaffold.scenario-registry.renderScenarioRegistries.then() callback.map() callback.then() callback` (L334-L337) - Function
  - `scripts.scaffold.scenario-registry.writeScenarioRegistries` (L348-L357) - Class
  - `scripts.scaffold.scenario-registry.writeScenarioRegistries.then() callback` (L349-L356) - Function
  - `scripts.scaffold.scenario-registry.writeScenarioRegistries.then() callback.files.flatMap() callback` (L350-L356) - Function
  - `scripts.scaffold.scenario-registry.staleScenarioRegistries` (L365-L373) - Class
  - `scripts.scaffold.scenario-registry.staleScenarioRegistries.then() callback` (L366-L372) - Function
  - `scripts.scaffold.scenario-registry.staleScenarioRegistries.then() callback.files.filter() callback` (L368-L371) - Function
  - `scripts.scaffold.scenario-registry.staleScenarioRegistries.then() callback.map() callback` (L372-L372) - Function
- `scripts/scaffold/templates-code.ts`
  - `scripts.scaffold.templates-code.localeFile.validation.attributes.filter() callback` (L70-L70) - Function
  - `scripts.scaffold.templates-code.localeFile.validation.attributes.map() callback` (L71-L71) - Function
  - `scripts.scaffold.templates-code.auditEntries` (L96-L105) - Class
  - `scripts.scaffold.templates-code.auditEntries.map() callback` (L102-L105) - Function
  - `scripts.scaffold.templates-code.rulesYaml` (L108-L121) - Class
  - `scripts.scaffold.templates-code.rulesYaml.flatMap() callback` (L116-L119) - Function
  - `scripts.scaffold.templates-code.authorizationYaml` (L186-L204) - Class
  - `scripts.scaffold.templates-code.authorizationYaml.RULE_ACTIONS.flatMap() callback` (L189-L195) - Function
  - `scripts.scaffold.templates-code.authorizationYaml.RULE_ACTIONS.map() callback` (L202-L202) - Function
