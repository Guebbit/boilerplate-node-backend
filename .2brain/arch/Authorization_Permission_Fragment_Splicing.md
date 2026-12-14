---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Authorization_Permission_Fragment_Splicing
---

```mermaid
graph LR
    Runtime_Permission_Credential_Enforcement_Kernel["Runtime Permission & Credential Enforcement Kernel"]
    Dependency_Wave_Sequencing_Process_Boot_Scaffolding["Dependency-Wave Sequencing & Process Boot Scaffolding"]
    Authorization_Fragment_Splicing_Contract_Generation_Pipeline["Authorization Fragment Splicing & Contract Generation Pipeline"]
    Dependency_Wave_Sequencing_Process_Boot_Scaffolding -- "Wires credential/auth resolvers via module onRegistered hooks at process boot" --> Runtime_Permission_Credential_Enforcement_Kernel
    Authorization_Fragment_Splicing_Contract_Generation_Pipeline -- "Emits the generated authorization artifacts the runtime guard reads at import" --> Runtime_Permission_Credential_Enforcement_Kernel
```

## Details

The authorization and permission assembly pipeline that text-splices per-module authorization fragments (actions, rules, sets) into shared/authorization-keys.generated.yaml with fail-closed misattribution checks, renders the permission vocabulary, derives the error-code catalogue, generates the request content-type table and operation-routes table, and resolves 403/401 codes each guarded operation must emit. Uses WaveEntry/waveOrder for generic dependency-wave sequencing and tier-parity checks to validate cross-tier file consistency.

### Runtime Permission & Credential Enforcement Kernel
The runtime consumer side of the subsystem. Reads the generated shared authorization documents once at import, builds the closed rule/set/role vocabulary, resolves bearer/cookie credentials into a typed AuthContext, and exposes the holds/requirePermission/callerInScope primitives that the authorization middleware and every guarded controller call. The same PERMISSION_ACTIONS, PERMISSION_SUBJECTS, STEP_UP_TIERS lists the generator validated are the ones the guard honours, so a rule nothing checks grants nothing.

**Related Classes/Methods**:

- `src.kernel.permissions.PERMISSION_RULES`:307-314
- `src.kernel.permissions.callerInScope`:619-636
- `src.kernel.authentication.AuthResolver`:38-61

**Source Files:**

- `src/kernel/access/query.ts`
  - `src.kernel.access.query.coerce` (L65-L72) - Class
  - `src.kernel.access.query.coerce.userId` (L71-L71) - Method
  - `src.kernel.access.query.toStorage` (L80-L105) - Class
  - `src.kernel.access.query.toStorage.query.map() callback` (L82-L82) - Function
- `src/kernel/authentication.ts`
  - `src.kernel.authentication.StreamWatch` (L23-L31) - Interface
  - `src.kernel.authentication.AuthResolver` (L38-L61) - Interface
  - `src.kernel.authentication.ResolvedCredential` (L83-L86) - Interface
  - `src.kernel.authentication.CredentialResolver` (L89-L91) - Interface
  - `src.kernel.authentication.resolveBearer` (L132-L136) - Class
  - `src.kernel.authentication.resolveBearer.then() callback` (L136-L136) - Function
  - `src.kernel.authentication.watchCookie` (L142-L143) - Class
  - `src.kernel.authentication.watchCookie.then() callback` (L143-L143) - Function
  - `src.kernel.authentication.resolveCookie` (L146-L150) - Class
  - `src.kernel.authentication.resolveCookie.then() callback` (L150-L150) - Function
  - `src.kernel.authentication.resolveCredential` (L171-L174) - Class
  - `src.kernel.authentication.resolveCredential.then() callback` (L173-L173) - Function
- `src/kernel/middlewares/authorizations.ts`
  - `src.kernel.middlewares.authorizations.continueWithSession` (L237-L259) - Class
  - `src.kernel.middlewares.authorizations.continueWithSession.resolution.then() callback` (L246-L257) - Function
  - `src.kernel.middlewares.authorizations.continueWithCookie.resolveFromCookie` (L330-L344) - Class
  - `src.kernel.middlewares.authorizations.continueWithCookie.resolveFromCookie.continueWithSession('cookie') callback` (L340-L342) - Function
  - `src.kernel.middlewares.authorizations.getAuth` (L393-L449) - Class
  - `src.kernel.middlewares.authorizations.getAuth.then() callback` (L427-L436) - Function
  - `src.kernel.middlewares.authorizations.getAuth.continueWithSession('bearer') callback` (L447-L447) - Function
  - `src.kernel.middlewares.authorizations.SessionCookieRefusedError` (L783-L783) - Class
  - `src.kernel.middlewares.authorizations.cookieGuard` (L853-L906) - Class
  - `src.kernel.middlewares.authorizations.cookieGuard.cookieSessionGuard` (L865-L903) - Function
  - `src.kernel.middlewares.authorizations.cookieGuard.cookieSessionGuard.then() callback` (L881-L894) - Function
  - `src.kernel.middlewares.authorizations.cookieGuard.cookieSessionGuard.catch() callback` (L895-L902) - Function
  - `src.kernel.middlewares.authorizations.requirePermissionViaCookie` (L922-L931) - Class
  - `src.kernel.middlewares.authorizations.requirePermissionViaCookie.cookieGuard('requirePermissionViaCookieGuard') callback` (L928-L929) - Function
  - `src.kernel.middlewares.authorizations.requireSessionViaCookie` (L942-L949) - Class
  - `src.kernel.middlewares.authorizations.requireSessionViaCookie.cookieGuard('requireSessionViaCookieGuard') callback` (L943-L949) - Function
  - `src.kernel.middlewares.authorizations.stillHoldsRuleViaCookie` (L981-L989) - Class
  - `src.kernel.middlewares.authorizations.stillHoldsRuleViaCookie.then() callback` (L988-L988) - Function
- `src/kernel/permissions.ts`
  - `src.kernel.permissions.keysDocumentSchema` (L231-L254) - Class
  - `src.kernel.permissions.keysDocumentSchema.superRefine() callback` (L243-L254) - Function
  - `src.kernel.permissions.PERMISSION_RULES` (L307-L314) - Class
  - `src.kernel.permissions.PERMISSION_RULES.keysDocument.rules.map() callback` (L307-L314) - Function
  - `src.kernel.permissions.callerInScope` (L619-L636) - Function
  - `src.kernel.permissions.scopeOfSubject` (L663-L665) - Class
  - `src.kernel.permissions.scopeOfSubject.PERMISSION_RULES.find() callback` (L665-L665) - Function
- `src/kernel/translation.ts`
  - `src.kernel.translation.applyTranslations.resolved` (L368-L373) - Class
  - `src.kernel.translation.applyTranslations.resolved.items.map() callback` (L370-L370) - Function
- `src/modules/admin-key/resolver.ts`
  - `src.modules.admin-key.resolver.adminKeyResolver` (L43-L58) - Class
  - `src.modules.admin-key.resolver.adminKeyResolver.fromBearer` (L44-L52) - Method
  - `src.modules.admin-key.resolver.adminKeyResolver.fromCookie` (L54-L54) - Method
  - `src.modules.admin-key.resolver.adminKeyResolver.watchCookie` (L55-L55) - Method
  - `src.modules.admin-key.resolver.adminKeyResolver.cookieAuthenticates` (L56-L56) - Method
  - `src.modules.admin-key.resolver.adminKeyResolver.clearDeadCookie` (L57-L57) - Method

### Dependency-Wave Sequencing & Process Boot Scaffolding
The generic sequencing and process-lifecycle scaffolding the pipeline runs on. WaveEntry/waveOrder/runInWaves provide dependency-wave ordering (concurrent within a wave, sequential across waves, dangling after inert, cycles refused) used to seed fixtures and order pipeline steps. The group also carries the two runtime entry points (HTTP server app and background worker), domain primitives (Lifecycle, Money), and the k8s drill that validate the booted process.

**Related Classes/Methods**:

- `src.app.worker-process.createWorkerApp`:48-74
- `src.app.security.RAW_BODY_PATHS`:38-42
- `src.domain-primitives.lifecycle.defineLifecycle`:65-114

**Source Files:**

- `k8s/drill.ts`
  - `k8s.drill.checkOldPods.late` (L273-L273) - Class
  - `k8s.drill.checkOldPods.late.gaps.filter() callback` (L273-L273) - Function
- `scenarios/waves.ts`
  - `scenarios.waves.WaveEntry` (L11-L16) - Interface
  - `scenarios.waves.waveOrder.ready.filter() callback` (L36-L37) - Function
  - `scenarios.waves.waveOrder.ready` (L36-L38) - Class
  - `scenarios.waves.waveOrder.ready.filter() callback.every() callback` (L37-L37) - Function
- `src/app/security.ts`
  - `src.app.security.RAW_BODY_PATHS.enabledModules.flatMap() callback` (L38-L41) - Function
  - `src.app.security.RAW_BODY_PATHS` (L38-L42) - Class
  - `src.app.security.RAW_BODY_PATHS.enabledModules.flatMap() callback.map() callback` (L39-L40) - Function
- `src/app/static-assets.ts`
  - `src.app.static-assets.installStatic` (L19-L52) - Class
  - `src.app.static-assets.installStatic.setHeaders` (L44-L49) - Method
- `src/app/telemetry.ts`
  - `src.app.telemetry.installTelemetry` (L22-L46) - Class
  - `src.app.telemetry.installTelemetry.app.use() callback` (L26-L45) - Function
  - `src.app.telemetry.installTelemetry.app.use() callback.response.once('finish') callback` (L34-L43) - Function
- `src/app/worker-process.ts`
  - `src.app.worker-process.createWorkerApp` (L48-L74) - Class
  - `src.app.worker-process.createWorkerApp.app.get('/livez') callback` (L61-L63) - Function
  - `src.app.worker-process.createWorkerApp.app.use() callback` (L69-L71) - Function
- `src/domain-primitives/lifecycle.ts`
  - `src.domain-primitives.lifecycle.LifecycleEvent` (L14-L21) - Interface
  - `src.domain-primitives.lifecycle.LifecycleTable` (L24-L33) - Interface
  - `src.domain-primitives.lifecycle.Lifecycle` (L36-L55) - Interface
  - `src.domain-primitives.lifecycle.defineLifecycle` (L65-L114) - Class
  - `src.domain-primitives.lifecycle.eventsFrom` (L99-L100) - Class
  - `src.domain-primitives.lifecycle.defineLifecycle.eventsFrom.names.filter() callback` (L100-L100) - Function
  - `src.domain-primitives.lifecycle.defineLifecycle.fromOf` (L105-L105) - Method
  - `src.domain-primitives.lifecycle.defineLifecycle.toOf` (L106-L106) - Method
  - `src.domain-primitives.lifecycle.defineLifecycle.reachableFrom` (L108-L110) - Method
  - `src.domain-primitives.lifecycle.defineLifecycle.reachableFrom.map() callback` (L109-L109) - Function
  - `src.domain-primitives.lifecycle.defineLifecycle.canTransition` (L111-L112) - Method
  - `src.domain-primitives.lifecycle.defineLifecycle.canTransition.some() callback` (L112-L112) - Function
- `src/domain-primitives/money.ts`
  - `src.domain-primitives.money.apportion.shares` (L272-L272) - Class
  - `src.domain-primitives.money.apportion.shares.weights.map() callback` (L272-L272) - Function
- `src/modules.ts`
  - `src.modules.servedModuleNames` (L24-L26) - Class
  - `src.modules.servedModuleNames.enabledModules.map() callback` (L25-L25) - Function
- `src/types/auth-context.ts`
  - `src.types.auth-context.AuthContext` (L22-L96) - Interface
  - `src.types.auth-context.SessionClock` (L101-L109) - Interface
  - `src.types.auth-context.TenantCaller` (L140-L163) - Interface
  - `src.types.auth-context.PlatformCaller` (L166-L178) - Interface
  - `src.types.auth-context.CallerContext` (L189-L244) - Interface
  - `src.types.auth-context.TenantCallerContext` (L255-L257) - Interface
  - `src.types.auth-context.ResolveOptions` (L270-L276) - Interface

### Authorization Fragment Splicing & Contract Generation Pipeline
The producer core of the subsystem. assembleAuthorizationKeys splices each module's actions/rules/sets fragment into the single shared/authorization-keys.generated.yaml with fail-closed misattribution and verb-conflict checks. permission-security derives the 403/401 codes each guarded operation must emit. permission-vocabulary-render reads the closed lists and renders TypeScript vocabulary. generate-error-codes renders the ERROR_CODES constants and ErrorCode union. generate-request-content-types renders the 415-guard content-type table and 405-guard operation-routes table. tier-parity validates cross-tier file consistency across the fork family.

**Related Classes/Methods**:

- `scripts.contracts.generate-error-codes.rows`

**Source Files:**

- `scripts/audit/tier-parity/tier-parity.ts`
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.explained` (L113-L113) - Class
  - `scripts.audit.tier-parity.tier-parity.tierParity.map() callback.explained.allowed.map() callback` (L113-L113) - Function
- `scripts/contracts/authorization-assembly.ts`
  - `scripts.contracts.authorization-assembly.AuthorizationSources` (L41-L50) - Interface
  - `scripts.contracts.authorization-assembly.FragmentBlocks` (L53-L60) - Interface
  - `scripts.contracts.authorization-assembly.fragmentBlocks.misattributed` (L107-L109) - Class
  - `scripts.contracts.authorization-assembly.fragmentBlocks.misattributed.filter() callback` (L108-L108) - Function
  - `scripts.contracts.authorization-assembly.fragmentBlocks.misattributed.map() callback` (L113-L113) - Function
  - `scripts.contracts.authorization-assembly.joinActions` (L130-L142) - Class
  - `scripts.contracts.authorization-assembly.joinActions.map() callback` (L141-L141) - Function
  - `scripts.contracts.authorization-assembly.assembleAuthorizationKeys.rules` (L174-L174) - Class
  - `scripts.contracts.authorization-assembly.assembleAuthorizationKeys.rules.blocks.map() callback` (L174-L174) - Function
- `scripts/contracts/authorization-roles-assembly.ts`
  - `scripts.contracts.authorization-roles-assembly.declareRoles.follows` (L79-L81) - Class
  - `scripts.contracts.authorization-roles-assembly.declareRoles.follows.roles.items.findIndex() callback` (L80-L80) - Function
- `scripts/contracts/generate-asyncapi-types.ts`
  - `scripts.contracts.generate-asyncapi-types.renderDomainEventSchemas.rows` (L294-L299) - Class
  - `scripts.contracts.generate-asyncapi-types.renderDomainEventSchemas.rows.entries.map() callback` (L296-L297) - Function
- `scripts/contracts/generate-error-codes.ts`
  - `scripts.contracts.generate-error-codes.ErrorCodeEntry` (L28-L33) - Interface
  - `scripts.contracts.generate-error-codes.OpenApiDocument` (L36-L39) - Interface
  - `scripts.contracts.generate-error-codes.rows` (L81-L81) - Class
  - `scripts.contracts.generate-error-codes.rows.codes.map() callback` (L81-L81) - Function
- `scripts/contracts/generate-request-content-types.ts`
  - `scripts.contracts.generate-request-content-types.renderRouteRows.map() callback.owner.HTTP_METHODS.map() callback` (L108-L108) - Function
  - `scripts.contracts.generate-request-content-types.renderRouteRows.map() callback.owner` (L108-L110) - Class
  - `scripts.contracts.generate-request-content-types.renderRouteRows.map() callback.owner.find() callback` (L109-L109) - Function
- `scripts/contracts/permission-security.ts`
  - `scripts.contracts.permission-security.sendsEnrollment` (L72-L108) - Class
  - `scripts.contracts.permission-security.sendsEnrollment.PRESET_ROLES.some() callback` (L77-L106) - Function
  - `scripts.contracts.permission-security.sendsEnrollment.PRESET_ROLES.some() callback.some() callback` (L78-L106) - Function
- `scripts/contracts/permission-vocabulary-render.ts`
  - `scripts.contracts.permission-vocabulary-render.stringList` (L43-L50) - Class
  - `scripts.contracts.permission-vocabulary-render.stringList.value.every() callback` (L47-L47) - Function
  - `scripts.contracts.permission-vocabulary-render.readPermissionVocabulary.carried` (L158-L158) - Class
  - `scripts.contracts.permission-vocabulary-render.readPermissionVocabulary.carried.actions.filter() callback` (L158-L158) - Function
- `scripts/contracts/personas-bundle.ts`
  - `scripts.contracts.personas-bundle.asList.oneLine` (L23-L23) - Class
  - `scripts.contracts.personas-bundle.asList.oneLine.entries.map() callback` (L23-L23) - Function
- `scripts/contracts/section-order.ts`
  - `scripts.contracts.section-order.orderSections.known` (L22-L22) - Class
  - `scripts.contracts.section-order.orderSections.known.preferred.filter() callback` (L22-L22) - Function
- `scripts/contracts/validate-asyncapi.ts`
  - `scripts.contracts.validate-asyncapi.isInvalid` (L38-L43) - Class
  - `scripts.contracts.validate-asyncapi.isInvalid.diagnostics.some() callback` (L40-L42) - Function
  - `scripts.contracts.validate-asyncapi.files.map() callback` (L50-L66) - Function
  - `scripts.contracts.validate-asyncapi.files.map() callback.then() callback` (L53-L66) - Function
  - `scripts.contracts.validate-asyncapi.then() callback` (L69-L73) - Function
  - `scripts.contracts.validate-asyncapi.catch() callback` (L74-L77) - Function
- `scripts/docs/generate-role-matrix.ts`
  - `scripts.docs.generate-role-matrix.cell` (L156-L168) - Class
  - `scripts.docs.generate-role-matrix.cell.map() callback` (L162-L166) - Function
  - `scripts.docs.generate-role-matrix.legend.shown` (L175-L179) - Class
  - `scripts.docs.generate-role-matrix.legend.shown.personas.flatMap() callback` (L176-L177) - Function
  - `scripts.docs.generate-role-matrix.legend.shown.personas.flatMap() callback.modules.flatMap() callback` (L177-L177) - Function
  - `scripts.docs.generate-role-matrix.effectiveTable` (L197-L208) - Class
  - `scripts.docs.generate-role-matrix.effectiveTable.personas.map() callback` (L201-L207) - Function
  - `scripts.docs.generate-role-matrix.effectiveTable.personas.map() callback.modules.map() callback` (L205-L205) - Function
  - `scripts.docs.generate-role-matrix.moduleBody` (L278-L306) - Class
  - `scripts.docs.generate-role-matrix.moduleBody.callers` (L279-L279) - Class
  - `scripts.docs.generate-role-matrix.moduleBody.callers.personas.map() callback` (L279-L279) - Function
  - `scripts.docs.generate-role-matrix.moduleBody.rows.PERMISSION_RULES.filter() callback` (L280-L280) - Function
  - `scripts.docs.generate-role-matrix.moduleBody.rows` (L280-L294) - Class
  - `scripts.docs.generate-role-matrix.moduleBody.rows.map() callback` (L281-L293) - Function
  - `scripts.docs.generate-role-matrix.moduleBody.rows.map() callback.callers.map() callback` (L291-L291) - Function
  - `scripts.docs.generate-role-matrix.moduleBody.personas.map() callback` (L297-L297) - Function
  - `scripts.docs.generate-role-matrix.pages` (L309-L316) - Class
  - `scripts.docs.generate-role-matrix.pages.map() callback` (L311-L315) - Function
- `scripts/mutation/ci/merge.ts`
  - `scripts.mutation.ci.merge.mergeReports.top` (L228-L230) - Class
  - `scripts.mutation.ci.merge.mergeReports.top.filter() callback` (L229-L229) - Function
- `scripts/mutation/ci/waves.ts`
  - `scripts.mutation.ci.waves.scheduleWave.named` (L148-L151) - Class
  - `scripts.mutation.ci.waves.scheduleWave.named.queue.map() callback` (L148-L151) - Function
- `scripts/tool.ts`
  - `scripts.tool.summary.lines` (L39-L39) - Class
  - `scripts.tool.summary.lines.map() callback` (L39-L39) - Function
  - `scripts.tool.summary.lines.find() callback` (L40-L40) - Function
- `src/kernel/ability.ts`
  - `src.kernel.ability.holds` (L170-L183) - Class
  - `src.kernel.ability.holds.some() callback` (L182-L182) - Function
  - `src.kernel.ability.holdsSet` (L192-L203) - Class
  - `src.kernel.ability.heldRules` (L209-L210) - Class
  - `src.kernel.ability.heldRules.map() callback` (L210-L210) - Function
- `src/kernel/access/query.ts`
  - `src.kernel.access.query.collapse` (L125-L138) - Class
  - `src.kernel.access.query.collapse.branches.some() callback` (L132-L132) - Function
- `src/kernel/middlewares/authorizations.ts`
  - `src.kernel.middlewares.authorizations.requirePermission` (L633-L776) - Class
  - `src.kernel.middlewares.authorizations.requirePermission.requirePermissionGuard` (L660-L768) - Function
  - `src.kernel.middlewares.authorizations.stillSignedInViaCookie` (L998-L1002) - Class
  - `src.kernel.middlewares.authorizations.stillSignedInViaCookie.then() callback` (L1001-L1001) - Function
  - `src.kernel.middlewares.authorizations.requireFreshAuth` (L1031-L1080) - Class
  - `src.kernel.middlewares.authorizations.requireFreshAuth.<function>` (L1033-L1080) - Function
  - `src.kernel.middlewares.authorizations.requireFreshAuth.<function>.hasRequiredMethods.every() callback` (L1062-L1063) - Function
  - `src.kernel.middlewares.authorizations.requireFreshAuth.<function>.hasRequiredMethods` (L1062-L1064) - Class
  - `src.kernel.middlewares.authorizations.requireFreshAuthWhen` (L1099-L1115) - Class
  - `src.kernel.middlewares.authorizations.requireFreshAuthWhen.<function>` (L1105-L1115) - Function
