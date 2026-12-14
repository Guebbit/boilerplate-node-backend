---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Application_Process_Boot_Worker_Runtime
---

```mermaid
graph LR
    Process_Boot_Worker_Lifecycle["Process Boot & Worker Lifecycle"]
    Kernel_Boot_Contracts_Registry_Config_Gate_Permissions_Outbox_["Kernel Boot Contracts (Registry, Config Gate, Permissions, Outbox)"]
    Infrastructure_Boot_Primitives_Typed_Config_Durable_Job_Store_Object_Guards_["Infrastructure Boot Primitives (Typed Config, Durable Job Store, Object Guards)"]
    Process_Boot_Worker_Lifecycle -- "Boot-time manifest resolution and module registration" --> Kernel_Boot_Contracts_Registry_Config_Gate_Permissions_Outbox_
    Process_Boot_Worker_Lifecycle -- "Runtime adapter lifecycle wiring and graceful teardown" --> Infrastructure_Boot_Primitives_Typed_Config_Durable_Job_Store_Object_Guards_
    Kernel_Boot_Contracts_Registry_Config_Gate_Permissions_Outbox_ -- "Config gate delegation and outbox observability emission" --> Infrastructure_Boot_Primitives_Typed_Config_Durable_Job_Store_Object_Guards_
```

## Details

The shared boot sequence and worker-process runtime that the drill exercises. process-boot.ts defines the ordered startup (database, cache, queue, image writeback, job thresholds, rendering, i18n refresh, validation messages) and the graceful-stop handler shared by web and worker processes. worker-process.ts builds the worker's Express app, registers queue consumers, and exposes boot/start/stop. boot-rendering.ts loads translation files and registers mail template directories. This sub-component is the target of the drill: the drill's checks verify this boot/teardown path under real conditions.

### Process Boot & Worker Lifecycle
The shared boot sequence and worker-process runtime that the drill exercises. process-boot.ts defines the ordered startup (database, cache, queue, image writeback, job thresholds, rendering, i18n refresh, validation messages) and the graceful-stop handler shared by web and worker processes. worker-process.ts builds the worker's Express app, registers queue consumers, and exposes boot/start/stop. boot-rendering.ts loads translation files and registers mail template directories. This sub-component is the target of the drill: the drill's checks verify this boot/teardown path under real conditions.

**Related Classes/Methods**:

- `src.app.process-boot.bootProcess`:37-69
- `src.app.boot-rendering.bootRendering`:23-32
- `src.app.workers.registerImageWriteback`:42-45

**Source Files:**

- `src/app/boot-rendering.ts`
  - `src.app.boot-rendering.bootRendering` (L23-L32) - Class
  - `src.app.boot-rendering.then() callback` (L29-L31) - Function
  - `src.app.boot-rendering.bootRendering.then() callback` (L32-L32) - Function
- `src/app/process-boot.ts`
  - `src.app.process-boot.bootProcess` (L37-L69) - Class
  - `src.app.process-boot.bootProcess.then() callback` (L69-L69) - Function
- `src/app/security-txt.ts`
  - `src.app.security-txt.SecurityTxtSettings` (L13-L22) - Interface
  - `src.app.security-txt.buildSecurityTxt` (L47-L73) - Class
  - `src.app.security-txt.buildSecurityTxt.filter() callback` (L70-L70) - Function
- `src/app/system-routes.ts`
  - `src.app.system-routes.router.get('/.well-known/security.txt') callback` (L51-L59) - Function
- `src/app/worker-process.ts`
  - `src.app.worker-process.bootWorker` (L77-L77) - Class
  - `src.app.worker-process.bootWorker.then() callback` (L77-L77) - Function
  - `src.app.worker-process.start` (L91-L102) - Class
  - `src.app.worker-process.start.then() callback` (L97-L97) - Function
- `src/app/workers.ts`
  - `src.app.workers.registerImageWriteback` (L42-L45) - Class
  - `src.app.workers.registerImageWriteback.registerImageWritebackResolver() callback` (L44-L44) - Function
- `src/infrastructure/adapters/cache.ts`
  - `src.infrastructure.adapters.cache.startCache` (L97-L97) - Class
  - `src.infrastructure.adapters.cache.startCache.then() callback` (L97-L97) - Function
- `src/infrastructure/adapters/image-signatures.ts`
  - `src.infrastructure.adapters.image-signatures.ACCEPTED_UPLOAD_MIMETYPES` (L57-L60) - Class
  - `src.infrastructure.adapters.image-signatures.ACCEPTED_UPLOAD_MIMETYPES.SUPPORTED_IMAGE_FORMATS.flatMap() callback` (L59-L59) - Function
  - `src.infrastructure.adapters.image-signatures.HEADER_LENGTH` (L70-L76) - Class
  - `src.infrastructure.adapters.image-signatures.HEADER_LENGTH.SUPPORTED_IMAGE_FORMATS.flatMap() callback` (L71-L74) - Function
  - `src.infrastructure.adapters.image-signatures.HEADER_LENGTH.SUPPORTED_IMAGE_FORMATS.flatMap() callback.map() callback` (L73-L73) - Function
- `src/infrastructure/adapters/image-store.ts`
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep.then() callback.objects` (L412-L414) - Class
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep.then() callback.objects.filter() callback` (L413-L413) - Function
- `src/infrastructure/adapters/job-drain.ts`
  - `src.infrastructure.adapters.job-drain.startJobDrain.byChannel` (L221-L221) - Class
  - `src.infrastructure.adapters.job-drain.startJobDrain.byChannel.served.map() callback` (L221-L221) - Function
- `src/infrastructure/adapters/log-scrub.ts`
  - `src.infrastructure.adapters.log-scrub.SENSITIVE_FIELDS` (L41-L47) - Class
  - `src.infrastructure.adapters.log-scrub.SENSITIVE_FIELDS.filter() callback` (L45-L45) - Function
  - `src.infrastructure.adapters.log-scrub.SENSITIVE_FIELDS.map() callback` (L46-L46) - Function
- `src/infrastructure/adapters/ssrf-guard.ts`
  - `src.infrastructure.adapters.ssrf-guard.SafeOutboundTarget` (L49-L62) - Interface
  - `src.infrastructure.adapters.ssrf-guard.resolveAllAddresses.lookup.then() callback.addresses.results.flatMap() callback` (L173-L174) - Function
  - `src.infrastructure.adapters.ssrf-guard.resolveAllAddresses.lookup.then() callback.addresses` (L173-L175) - Class
- `src/infrastructure/http/frontend-link.ts`
  - `src.infrastructure.http.frontend-link.fillPath` (L61-L67) - Class
  - `src.infrastructure.http.frontend-link.fillPath.path.replaceAll(`{${name}}`) callback` (L65-L65) - Function
- `src/infrastructure/http/middlewares/method-not-allowed.ts`
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.counted` (L49-L51) - Class
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.counted.matching.filter() callback` (L50-L50) - Function
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.methods` (L52-L52) - Class
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.methods.counted.flatMap() callback` (L52-L52) - Function
- `src/infrastructure/http/request.ts`
  - `src.infrastructure.http.request.parseFormCsvList` (L76-L84) - Class
  - `src.infrastructure.http.request.parseFormCsvList.entries.every() callback` (L78-L78) - Function
  - `src.infrastructure.http.request.RequestInputDeclaration` (L129-L162) - Interface
- `src/infrastructure/http/response.ts`
  - `src.infrastructure.http.response.ResponseNeutral` (L22-L27) - Interface
  - `src.infrastructure.http.response.ResponseSuccess` (L33-L40) - Interface
  - `src.infrastructure.http.response.ResponseReject` (L61-L74) - Interface
- `src/infrastructure/http/schemas.ts`
  - `src.infrastructure.http.schemas.wellFormedLocale` (L77-L81) - Class
  - `src.infrastructure.http.schemas.wellFormedLocale.field.refine() callback` (L81-L81) - Function
  - `src.infrastructure.http.schemas.optionalBooleanSchema` (L136-L139) - Class
  - `src.infrastructure.http.schemas.optionalBooleanSchema.z.preprocess() callback` (L137-L137) - Function
- `src/infrastructure/http/validation-messages.ts`
  - `src.infrastructure.http.validation-messages.registerValidationMessages` (L157-L160) - Class
  - `src.infrastructure.http.validation-messages.registerValidationMessages.customError` (L159-L159) - Method
- `src/infrastructure/i18n/catalog.ts`
  - `src.infrastructure.i18n.catalog.dictionaryFilesIn` (L35-L50) - Class
  - `src.infrastructure.i18n.catalog.dictionaryFilesIn.filter() callback` (L39-L39) - Function
  - `src.infrastructure.i18n.catalog.localeCandidatesFor` (L79-L84) - Class
  - `src.infrastructure.i18n.catalog.localeCandidatesFor.filter() callback` (L82-L82) - Function
  - `src.infrastructure.i18n.catalog.loadLocaleResources` (L224-L230) - Class
  - `src.infrastructure.i18n.catalog.loadLocaleResources.map() callback` (L226-L229) - Function
- `src/infrastructure/i18n/overrides.ts`
  - `src.infrastructure.i18n.overrides.LocaleOverlay` (L19-L31) - Interface
  - `src.infrastructure.i18n.overrides.refreshLocaleOverrides` (L136-L151) - Class
  - `src.infrastructure.i18n.overrides.refreshLocaleOverrides.then() callback` (L140-L140) - Function
  - `src.infrastructure.i18n.overrides.refreshLocaleOverrides.catch() callback` (L141-L150) - Function
  - `src.infrastructure.i18n.overrides.startLocaleOverrideRefresh` (L176-L181) - Class
  - `src.infrastructure.i18n.overrides.startLocaleOverrideRefresh.setInterval() callback` (L179-L179) - Function
- `src/infrastructure/i18n/served.ts`
  - `src.infrastructure.i18n.served.ServedLanguages` (L18-L23) - Interface
  - `src.infrastructure.i18n.served.listServedLocales.fromFiles` (L56-L56) - Class
  - `src.infrastructure.i18n.served.listServedLocales.fromFiles.filter() callback` (L56-L56) - Function
  - `src.infrastructure.i18n.served.draftLocaleFor` (L68-L71) - Class
  - `src.infrastructure.i18n.served.draftLocaleFor.find() callback` (L70-L70) - Function
- `src/kernel/registry.ts`
  - `src.kernel.registry.resolveImageTargets` (L653-L663) - Class
  - `src.kernel.registry.resolveImageTargets.appModules.flatMap() callback` (L661-L661) - Function
  - `src.kernel.registry.resolveJobs` (L872-L873) - Class
  - `src.kernel.registry.resolveJobs.appModules.flatMap() callback` (L873-L873) - Function
- `src/modules.ts`
  - `src.modules.enabledModuleDirectories` (L36-L39) - Class
  - `src.modules.enabledModuleDirectories.enabledModules.map() callback` (L38-L38) - Function
  - `src.modules.enabledModuleDirectories.filter() callback` (L39-L39) - Function

### Kernel Boot Contracts (Registry, Config Gate, Permissions, Outbox)
The kernel-level contracts the boot sequence consumes. registry.ts turns the generated module list into a running application—declaring AppModule, ImageTarget, ModuleConsumer, TranslatableTarget, and the resolveJobs/resolveImageTargets lookups that bootProcess calls. module-config.ts is the boot-time configuration gate (assertModuleConfig) that refuses to start on any wrongly-shaped value, missing secret, or failed cross-field check. permissions.ts reads the two shared YAML artefacts into the declared rules, sets, and preset roles that ability.ts compiles into a per-request CASL Ability. outbox.ts is the transactional outbox whose settleOutboxNudges is awaited by createStop.

**Related Classes/Methods**:

- `src.kernel.permissions.PRESET_ROLES`:396-399

**Source Files:**

- `src/kernel/ability.ts`
  - `src.kernel.ability.holdsSet.set` (L193-L193) - Class
  - `src.kernel.ability.holdsSet.set.PERMISSION_SETS.find() callback` (L193-L193) - Function
  - `src.kernel.ability.holdsSet.set.rules.every() callback` (L198-L201) - Function
- `src/kernel/middlewares/authorizations.ts`
  - `src.kernel.middlewares.authorizations.takesNoSignIn.operation` (L274-L276) - Class
  - `src.kernel.middlewares.authorizations.takesNoSignIn.operation.OPERATION_ROUTES.find() callback` (L275-L275) - Function
- `src/kernel/module-config.ts`
  - `src.kernel.module-config.moduleConfigSlices` (L37-L38) - Class
  - `src.kernel.module-config.moduleConfigSlices.appModules.flatMap() callback` (L38-L38) - Function
- `src/kernel/outbox.ts`
  - `src.kernel.outbox.outboxCounts` (L547-L551) - Class
  - `src.kernel.outbox.outboxCounts.then() callback` (L551-L551) - Function
- `src/kernel/permissions.ts`
  - `src.kernel.permissions.PermissionRule` (L90-L133) - Interface
  - `src.kernel.permissions.PermissionSet` (L154-L160) - Interface
  - `src.kernel.permissions.PresetRole` (L172-L186) - Interface
  - `src.kernel.permissions.AudienceRole` (L210-L216) - Interface
  - `src.kernel.permissions.rolesDocumentSchema.audience.AUDIENCE_NAMES.map() callback` (L262-L262) - Function
  - `src.kernel.permissions.DeclaredRule` (L301-L304) - Interface
  - `src.kernel.permissions.byId` (L317-L317) - Class
  - `src.kernel.permissions.byId.PERMISSION_RULES.map() callback` (L317-L317) - Function
  - `src.kernel.permissions.undeclared` (L332-L332) - Class
  - `src.kernel.permissions.undeclared.set.rules.filter() callback` (L332-L332) - Function
  - `src.kernel.permissions.expandSets` (L357-L371) - Class
  - `src.kernel.permissions.expandSets.names.flatMap() callback` (L359-L369) - Function
  - `src.kernel.permissions.PRESET_ROLES` (L396-L399) - Class
  - `src.kernel.permissions.PRESET_ROLES.rolesDocument.roles.map() callback` (L396-L399) - Function
  - `src.kernel.permissions.byRoleName` (L448-L448) - Class
  - `src.kernel.permissions.byRoleName.PRESET_ROLES.map() callback` (L448-L448) - Function
  - `src.kernel.permissions.declaredRulesOfScope` (L678-L686) - Class
  - `src.kernel.permissions.declaredRulesOfScope.AUTHORIZATION_SCOPES.map() callback` (L679-L685) - Function
  - `src.kernel.permissions.declaredRulesOfScope.AUTHORIZATION_SCOPES.map() callback.PERMISSION_RULES.filter() callback` (L682-L683) - Function
  - `src.kernel.permissions.declaredRulesOfScope.AUTHORIZATION_SCOPES.map() callback.map() callback` (L684-L684) - Function
- `src/kernel/registry.ts`
  - `src.kernel.registry.resolveTranslatables` (L690-L700) - Class
  - `src.kernel.registry.resolveTranslatables.appModules.flatMap() callback` (L698-L698) - Function
  - `src.kernel.registry.resolvePublicEvents` (L715-L725) - Class
  - `src.kernel.registry.resolvePublicEvents.appModules.flatMap() callback` (L723-L723) - Function
  - `src.kernel.registry.resolveSitemapSources` (L738-L758) - Class
  - `src.kernel.registry.resolveSitemapSources.appModules.flatMap() callback` (L746-L755) - Function
  - `src.kernel.registry.resolveSitemapSources.appModules.flatMap() callback.map() callback` (L748-L754) - Function
  - `src.kernel.registry.resolveStaffReadPurposes` (L767-L778) - Class
  - `src.kernel.registry.resolveStaffReadPurposes.appModules.flatMap() callback` (L771-L775) - Function
  - `src.kernel.registry.resolveStaffReadPurposes.appModules.flatMap() callback.map() callback` (L774-L774) - Function
  - `src.kernel.registry.resolveLanguageNeutralReads` (L787-L795) - Class
  - `src.kernel.registry.resolveLanguageNeutralReads.appModules.flatMap() callback` (L790-L791) - Function
  - `src.kernel.registry.resolveLanguageNeutralReads.appModules.flatMap() callback.map() callback` (L791-L791) - Function
  - `src.kernel.registry.resolvePersonalDataSections` (L807-L812) - Class
  - `src.kernel.registry.resolvePersonalDataSections.appModules.flatMap() callback` (L810-L811) - Function
  - `src.kernel.registry.resolveFigures` (L824-L834) - Class
  - `src.kernel.registry.resolveFigures.appModules.flatMap() callback` (L828-L831) - Function
  - `src.kernel.registry.resolveFigures.appModules.flatMap() callback.map() callback` (L830-L830) - Function
  - `src.kernel.registry.resolvePersonalDataErasers` (L846-L851) - Class
  - `src.kernel.registry.resolvePersonalDataErasers.flatMap() callback` (L849-L850) - Function
  - `src.kernel.registry.resolvePersonalDataMinimisers` (L860-L865) - Class
  - `src.kernel.registry.resolvePersonalDataMinimisers.flatMap() callback` (L863-L864) - Function

### Infrastructure Boot Primitives (Typed Config, Durable Job Store, Object Guards)
The infrastructure primitives the boot sequence wires up. define.ts is the typed configuration layer—defineConfig turns one owner's slice of the environment into a typed, memoised accessor, and assertConfig validates every slice at once. fields.ts defines the field vocabulary every slice's shape is built from. job-store.ts is the durable fallback queue with the same lease-token claim pattern as the outbox. object-guards.ts provides stripUndefined, the fail-closed guard that drops undefined values from Mongo filters. audit-changes.ts and personal-data.ts are the audit and personal-data helpers the boot sequence's validation-message registration and the worker's job handlers depend on.

**Related Classes/Methods**:

- `src.infrastructure.config.define.ConfigError`:77-83
- `src.infrastructure.config.fields.BuildOptions`:121-126
- `src.infrastructure.object-guards.stripUndefined`:29-34
- `src.infrastructure.config.define.presenceBroken`:145-157

**Source Files:**

- `src/infrastructure/config/define.ts`
  - `src.infrastructure.config.define.ConfigError` (L77-L83) - Class
  - `src.infrastructure.config.define.ConfigError.constructor` (L79-L82) - Constructor
  - `src.infrastructure.config.define.presenceBroken` (L145-L157) - Class
  - `src.infrastructure.config.define.presenceBroken.members` (L147-L147) - Class
  - `src.infrastructure.config.define.presenceBroken.members.filter() callback` (L147-L147) - Function
  - `src.infrastructure.config.define.presenceBroken.members.some() callback` (L151-L154) - Function
  - `src.infrastructure.config.define.presenceProblems.presence.info.filter() callback` (L219-L223) - Function
  - `src.infrastructure.config.define.configProblems.merged` (L300-L302) - Class
  - `src.infrastructure.config.define.configProblems.merged.all.flatMap() callback` (L301-L301) - Function
- `src/infrastructure/config/fields.ts`
  - `src.infrastructure.config.fields.CommonOptions` (L95-L100) - Interface
  - `src.infrastructure.config.fields.BuildOptions` (L121-L126) - Interface
  - `src.infrastructure.config.fields.RangeOptions` (L154-L161) - Interface
  - `src.infrastructure.config.fields.TextOptions` (L315-L320) - Interface
  - `src.infrastructure.config.fields.locale` (L454-L465) - Function
  - `src.infrastructure.config.fields.CsvOptions` (L504-L509) - Interface
- `src/infrastructure/object-guards.ts`
  - `src.infrastructure.object-guards.stripUndefined` (L29-L34) - Class
  - `src.infrastructure.object-guards.stripUndefined.filter() callback` (L34-L34) - Function
- `src/infrastructure/observability/audit-changes.ts`
  - `src.infrastructure.observability.audit-changes.auditChanges.changes` (L80-L84) - Class
  - `src.infrastructure.observability.audit-changes.auditChanges.changes.fields.valued.filter() callback` (L82-L82) - Function
  - `src.infrastructure.observability.audit-changes.auditChanges.changes.map() callback` (L83-L83) - Function
  - `src.infrastructure.observability.audit-changes.auditChanges.changedFields` (L85-L85) - Class
  - `src.infrastructure.observability.audit-changes.auditChanges.changedFields.fields.named.filter() callback` (L85-L85) - Function
- `src/infrastructure/persistence/job-store.ts`
  - `src.infrastructure.persistence.job-store.deleteJobsMentioning.addresses` (L267-L267) - Class
  - `src.infrastructure.persistence.job-store.deleteJobsMentioning.addresses.emails.map() callback` (L267-L267) - Function
- `src/modules/notes/services/personal-data.ts`
  - `src.modules.notes.services.personal-data.titlesInOtherLanguages.tags` (L36-L38) - Class
  - `src.modules.notes.services.personal-data.titlesInOtherLanguages.tags.filter() callback` (L37-L37) - Function
  - `src.modules.notes.services.personal-data.titlesInOtherLanguages.tags.map() callback` (L39-L39) - Function
