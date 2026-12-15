---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Drill_Traffic_Engine_Quality_Gate_Scripts
---

```mermaid
graph LR
    Kernel_Infrastructure_Foundation["Kernel & Infrastructure Foundation"]
    App_Composition_Kernel_Policy_Layer["App Composition & Kernel Policy Layer"]
    K8s_Drill_Executor_Static_Invariant_Checkers["K8s Drill Executor & Static Invariant Checkers"]
    App_Composition_Kernel_Policy_Layer -- "Policy layer resolves rate-limit budgets and permission rules via the kernel registry and outbox contracts" --> Kernel_Infrastructure_Foundation
    K8s_Drill_Executor_Static_Invariant_Checkers -- "Drill reads audit log lines from the observability layer; ESLint rules enforce the no-persistence-imports boundary against the infrastructure tier" --> Kernel_Infrastructure_Foundation
    K8s_Drill_Executor_Static_Invariant_Checkers -- "Drill verifies the graceful-shutdown log contract and drain-gap timing that the worker-process stop hook implements" --> App_Composition_Kernel_Policy_Layer
```

## Details

Contains the drill's execution logic: startTraffic (concurrent request loaders that keep the edge busy during the rolling restart), checkOldPods (verifying forced-exit log lines, drain-gap timing, and late exits), and the retryUntil polling loop that waits for pods to reach terminal states. Alongside the drill execution, this group hosts the project's quality-gate and audit scripts: ESLint custom rules (no-hardcoded-user-text, controller-chain-must-catch, no-persistence-imports), the rate-limit budget generator, tier-parity checks, shallow-candidate detection, environment-file placeholder filling, and stray-generated-file pruning. These scripts enforce the architectural invariants (layering, contract-first, no hardcoded user text) that the drill itself verifies at the infrastructure level.

### Kernel & Infrastructure Foundation
The shared vocabulary and persistence/observability substrate that every domain module and the quality-gate scripts depend on. Includes the kernel's outbox counting, the observability audit trail (AuditEntry, AuditEvent, audit-changes), the persistence layer (job-store, money-field, revision-plugin, serialize), and the runtime primitives (ServiceBusyError, database URI handling). Also encompasses the analytics adapters (PostHog, Umami) and the module registry's create-repository factory. This is the stable base layer that defines the data shapes, event contracts, and persistence guarantees that the drill's checks and the quality-gate scripts both validate against.

**Related Classes/Methods**:

- `src.kernel.outbox.outboxCounts`:547-551
- `src.infrastructure.observability.audit.AuditEntry`:134-139
- `src.infrastructure.persistence.revision-plugin.revisionPlugin`:109-126
- `src.infrastructure.runtime.busy.ServiceBusyError`:13-19
- `src.infrastructure.persistence.serialize.SerializableSchema`:54-56

**Source Files:**

- `src/infrastructure/observability/analytics/index.ts`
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
- `src/infrastructure/observability/audit-changes.ts`
  - `src.infrastructure.observability.audit-changes.auditChanges.changes` (L80-L84) - Class
  - `src.infrastructure.observability.audit-changes.auditChanges.changes.fields.valued.filter() callback` (L82-L82) - Function
  - `src.infrastructure.observability.audit-changes.auditChanges.changes.map() callback` (L83-L83) - Function
  - `src.infrastructure.observability.audit-changes.auditChanges.changedFields` (L85-L85) - Class
  - `src.infrastructure.observability.audit-changes.auditChanges.changedFields.fields.named.filter() callback` (L85-L85) - Function
- `src/infrastructure/observability/audit.ts`
  - `src.infrastructure.observability.audit.AuditEvent` (L74-L128) - Interface
  - `src.infrastructure.observability.audit.AuditEntry` (L134-L139) - Interface
- `src/infrastructure/persistence/changes.ts`
  - `src.infrastructure.persistence.changes.setAndUnset.$set` (L36-L36) - Class
  - `src.infrastructure.persistence.changes.setAndUnset.$set.entries.filter() callback` (L36-L36) - Function
  - `src.infrastructure.persistence.changes.setAndUnset.$unset` (L37-L39) - Class
  - `src.infrastructure.persistence.changes.setAndUnset.$unset.entries.filter() callback` (L38-L38) - Function
  - `src.infrastructure.persistence.changes.setAndUnset.$unset.map() callback` (L38-L38) - Function
- `src/infrastructure/persistence/create-repository.ts`
  - `src.infrastructure.persistence.create-repository.createRepository.normalize.transformed.items.map() callback` (L421-L422) - Function
  - `src.infrastructure.persistence.create-repository.createRepository.normalize.transformed` (L421-L423) - Class
- `src/infrastructure/persistence/job-store.ts`
  - `src.infrastructure.persistence.job-store.JobDocument` (L39-L57) - Interface
  - `src.infrastructure.persistence.job-store.heldJobsSummary` (L300-L318) - Class
  - `src.infrastructure.persistence.job-store.heldJobsSummary.then() callback` (L312-L317) - Function
  - `src.infrastructure.persistence.job-store.heldJobsSummary.then() callback.groups.map() callback` (L313-L317) - Function
- `src/infrastructure/persistence/money-field.ts`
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
- `src/infrastructure/runtime/busy.ts`
  - `src.infrastructure.runtime.busy.ServiceBusyError` (L13-L19) - Class
  - `src.infrastructure.runtime.busy.ServiceBusyError.constructor` (L15-L18) - Constructor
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
- `src/infrastructure/runtime/span-scrub.ts`
  - `src.infrastructure.runtime.span-scrub.scrubSpan.events` (L30-L36) - Class
  - `src.infrastructure.runtime.span-scrub.scrubSpan.events.span.events.map() callback` (L30-L36) - Function
  - `src.infrastructure.runtime.span-scrub.scrubSpan.type` (L37-L39) - Class
  - `src.infrastructure.runtime.span-scrub.scrubSpan.type.events.find() callback` (L39-L39) - Function
- `src/infrastructure/security/reencrypt.ts`
  - `src.infrastructure.security.reencrypt.EncryptedField` (L32-L41) - Interface
  - `src.infrastructure.security.reencrypt.ReencryptReport` (L47-L54) - Interface
  - `src.infrastructure.security.reencrypt.tally.version` (L108-L108) - Class
  - `src.infrastructure.security.reencrypt.tally.version.ring.some() callback` (L108-L108) - Function
- `src/infrastructure/security/versioned-secret.ts`
  - `src.infrastructure.security.versioned-secret.VersionedKey` (L20-L25) - Interface
  - `src.infrastructure.security.versioned-secret.SecretBinding` (L67-L70) - Interface
  - `src.infrastructure.security.versioned-secret.decryptVersionedSecret.configured` (L129-L129) - Class
  - `src.infrastructure.security.versioned-secret.decryptVersionedSecret.configured.ring.find() callback` (L129-L129) - Function
- `src/kernel/outbox.ts`
  - `src.kernel.outbox.outboxCounts` (L547-L551) - Class
  - `src.kernel.outbox.outboxCounts.then() callback` (L551-L551) - Function
- `src/modules/access/services/grants.ts`
  - `src.modules.access.services.grants.grantableRoles` (L150-L153) - Class
  - `src.modules.access.services.grants.grantableRoles.PRESET_ROLES.filter() callback` (L152-L152) - Function
  - `src.modules.access.services.grants.grantableRoles.map() callback` (L153-L153) - Function
- `src/modules/audit-logs/service.ts`
  - `src.modules.audit-logs.service.Consultation` (L154-L159) - Interface
  - `src.modules.audit-logs.service.Consultations` (L162-L165) - Interface
  - `src.modules.audit-logs.service.listConsultationsOf` (L233-L246) - Class
  - `src.modules.audit-logs.service.listConsultationsOf.then() callback` (L241-L245) - Function
  - `src.modules.audit-logs.service.listConsultationsOf.then() callback.items.rows.map() callback` (L243-L243) - Function
- `src/modules/observability/controllers/get-observability-metrics.ts`
  - `src.modules.observability.controllers.get-observability-metrics.getObservabilityMetrics` (L20-L34) - Class
  - `src.modules.observability.controllers.get-observability-metrics.getObservabilityMetrics.then() callback` (L25-L27) - Function
  - `src.modules.observability.controllers.get-observability-metrics.getObservabilityMetrics.catch() callback` (L28-L33) - Function
- `src/modules/observability/metrics.ts`
  - `src.modules.observability.metrics._dependencyUp` (L23-L33) - Class
  - `src.modules.observability.metrics._dependencyUp.collect` (L28-L32) - Method
- `src/modules/observability/services/dependency-health.ts`
  - `src.modules.observability.services.dependency-health.overallStatus` (L52-L55) - Class
  - `src.modules.observability.services.dependency-health.overallStatus.every() callback` (L53-L53) - Function
- `src/modules/observability/services/health.ts`
  - `src.modules.observability.services.health.buildObservabilityHealth` (L29-L102) - Class
  - `src.modules.observability.services.health.buildObservabilityHealth.then() callback` (L30-L102) - Function
- `src/modules/observability/services/stream.ts`
  - `src.modules.observability.services.stream.<function>.then() callback` (L109-L112) - Function
  - `src.modules.observability.services.stream.streamObservabilityMetrics.updatesInterval` (L159-L161) - Class
  - `src.modules.observability.services.stream.streamObservabilityMetrics.updatesInterval.setInterval() callback` (L159-L161) - Function
  - `src.modules.observability.services.stream.streamObservabilityMetrics.heartbeatInterval` (L167-L169) - Class
  - `src.modules.observability.services.stream.streamObservabilityMetrics.heartbeatInterval.setInterval() callback` (L167-L169) - Function
- `src/modules/site/services/operator-identity.ts`
  - `src.modules.site.services.operator-identity.requireOperator` (L79-L88) - Class
  - `src.modules.site.services.operator-identity.requireOperator.<function>` (L81-L88) - Function
  - `src.modules.site.services.operator-identity.requireOperator.<function>.REQUIRED.filter() callback` (L85-L85) - Function
  - `src.modules.site.services.operator-identity.requireOperator.<function>.map() callback` (L86-L86) - Function
- `src/modules/users/services/export-profile.ts`
  - `src.modules.users.services.export-profile.exportProfile` (L21-L34) - Class
  - `src.modules.users.services.export-profile.exportProfile.then() callback` (L22-L34) - Function
- `src/modules/users/services/sign-in-methods.ts`
  - `src.modules.users.services.sign-in-methods.exportSignInMethods` (L26-L44) - Class
  - `src.modules.users.services.sign-in-methods.exportSignInMethods.then() callback` (L27-L43) - Function
  - `src.modules.users.services.sign-in-methods.exportSignInMethods.then() callback.providers.user.oauthAccounts.map() callback` (L30-L34) - Function
  - `src.modules.users.services.sign-in-methods.exportSignInMethods.then() callback.twoFactor.user.twoFactorMethods.flatMap() callback` (L39-L40) - Function

### App Composition & Kernel Policy Layer
The application-level composition and policy enforcement layer: the kernel's permission/ability system (PRESET_ROLES, PermissionRule, DeclaredRule, expandSets, byId, byRoleName), module configuration slices, the app's security configuration (RAW_BODY_PATHS), the worker-process lifecycle (stop), and the domain-primitive time utilities (zonedStartOfDay). Also hosts the rate-limit budget documentation generator which reads RateLimitBudget data from every module's manifest plus INFRASTRUCTURE_RATE_LIMITS and renders the budget table into docs/understand/security.md. This is the policy definition tier that declares what the invariants are (permissions, rate limits, module config) that the quality-gate scripts then enforce.

**Related Classes/Methods**:

- `src.kernel.permissions.PRESET_ROLES`:396-399
- `src.kernel.permissions.expandSets`:357-371
- `scripts.docs.generate-rate-limit-budgets.rows`:37-42
- `src.app.security.RAW_BODY_PATHS`:38-42

**Source Files:**

- `scripts/docs/generate-rate-limit-budgets.ts`
  - `scripts.docs.generate-rate-limit-budgets.rows` (L37-L42) - Class
  - `scripts.docs.generate-rate-limit-budgets.rows.enabledModules.flatMap() callback` (L38-L39) - Function
  - `scripts.docs.generate-rate-limit-budgets.rows.enabledModules.flatMap() callback.map() callback` (L39-L39) - Function
  - `scripts.docs.generate-rate-limit-budgets.rows.INFRASTRUCTURE_RATE_LIMITS.map() callback` (L41-L41) - Function
- `scripts/eslint/no-persistence-imports.ts`
  - `scripts.eslint.no-persistence-imports.noPersistenceImports.create.ImportDeclaration.name.find() callback` (L113-L114) - Function
  - `scripts.eslint.no-persistence-imports.noPersistenceImports.create.ImportDeclaration.name` (L113-L115) - Class
  - `scripts.eslint.no-persistence-imports.noPersistenceImports.create.ImportDeclaration.name.find() callback.bindings.some() callback` (L114-L114) - Function
- `src/app/security.ts`
  - `src.app.security.RAW_BODY_PATHS.enabledModules.flatMap() callback` (L38-L41) - Function
  - `src.app.security.RAW_BODY_PATHS` (L38-L42) - Class
  - `src.app.security.RAW_BODY_PATHS.enabledModules.flatMap() callback.map() callback` (L39-L40) - Function
  - `src.app.security.app.use() callback` (L307-L310) - Function
- `src/app/worker-process.ts`
  - `src.app.worker-process.stop` (L104-L110) - Class
  - `src.app.worker-process.stop.createStop() callback` (L105-L105) - Function
- `src/domain-primitives/time.ts`
  - `src.domain-primitives.time.wallClockAsUtc.field` (L117-L118) - Class
  - `src.domain-primitives.time.wallClockAsUtc.field.parts.find() callback` (L118-L118) - Function
  - `src.domain-primitives.time.zonedStartOfDay` (L144-L166) - Class
  - `src.domain-primitives.time.zonedStartOfDay.toSorted() callback` (L163-L163) - Function
  - `src.domain-primitives.time.zonedStartOfDay.find() callback` (L164-L164) - Function
- `src/kernel/ability.ts`
  - `src.kernel.ability.holdsSet.set` (L193-L193) - Class
  - `src.kernel.ability.holdsSet.set.PERMISSION_SETS.find() callback` (L193-L193) - Function
  - `src.kernel.ability.holdsSet.set.rules.every() callback` (L198-L201) - Function
- `src/kernel/module-config.ts`
  - `src.kernel.module-config.moduleConfigSlices` (L37-L38) - Class
  - `src.kernel.module-config.moduleConfigSlices.appModules.flatMap() callback` (L38-L38) - Function
- `src/kernel/permissions.ts`
  - `src.kernel.permissions.PermissionRule` (L90-L133) - Interface
  - `src.kernel.permissions.keysDocumentSchema` (L231-L254) - Class
  - `src.kernel.permissions.keysDocumentSchema.superRefine() callback` (L243-L254) - Function
  - `src.kernel.permissions.DeclaredRule` (L301-L304) - Interface
  - `src.kernel.permissions.byId` (L317-L317) - Class
  - `src.kernel.permissions.byId.PERMISSION_RULES.map() callback` (L317-L317) - Function
  - `src.kernel.permissions.setsByName` (L329-L329) - Class
  - `src.kernel.permissions.setsByName.PERMISSION_SETS.map() callback` (L329-L329) - Function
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
  - `src.kernel.registry.resolveRateLimits` (L885-L886) - Class
  - `src.kernel.registry.resolveRateLimits.appModules.flatMap() callback` (L886-L886) - Function

### K8s Drill Executor & Static Invariant Checkers
The execution and enforcement tier. Contains the Kubernetes rolling-restart drill (k8s/drill.ts) with its three core operations: startTraffic (4 concurrent request loaders keeping the edge busy during the restart), checkOldPods (verifying forced-exit log lines, drain-gap timing >= 1000 ms, and late exits within the 30 s grace period), and the retryUntil polling loop that waits for pods to reach terminal states. Alongside the drill, this group hosts the project's quality-gate and audit scripts: custom ESLint rules (no-hardcoded-user-text, controller-chain-must-catch, no-persistence-imports), the tier-parity checker, the shallow-candidate detector, the environment-file placeholder filler, the required-keys registry, and the stray-generated-file pruner. These scripts enforce the architectural invariants (layering, contract-first, no hardcoded user text, tier parity) that the drill itself verifies at the infrastructure level.

**Related Classes/Methods**:

- `k8s.drill.startTraffic.loop`:203-212
- `k8s.drill.checkOldPods.forced`:298-300
- `scripts.eslint.no-hardcoded-user-text.noHardcodedUserText`:32-84
- `scripts.setup.environment-file.fillPlaceholders`:31-48
- `scripts.prune-stray-generated.pruneStrayGenerated.candidates`:26-44

**Source Files:**

- `k8s/drill.ts`
  - `k8s.drill.startTraffic.loop` (L203-L212) - Class
  - `k8s.drill.startTraffic.loop.then() callback` (L210-L210) - Function
  - `k8s.drill.checkOldPods.forced` (L298-L300) - Class
  - `k8s.drill.checkOldPods.forced.rows.filter() callback` (L299-L299) - Function
  - `k8s.drill.checkOldPods.forced.map() callback` (L300-L300) - Function
  - `k8s.drill.checkOldPods.gaps` (L301-L304) - Class
  - `k8s.drill.checkOldPods.gaps.rows.map() callback` (L301-L304) - Function
- `scripts/audit/code-shape/scripts/shallow-candidates.ts`
  - `scripts.audit.code-shape.scripts.shallow-candidates.projectFiles` (L231-L238) - Class
  - `scripts.audit.code-shape.scripts.shallow-candidates.projectFiles.filter() callback` (L235-L237) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.reExportedBy` (L478-L489) - Class
  - `scripts.audit.code-shape.scripts.shallow-candidates.reExportedBy.clause.elements.filter() callback` (L485-L485) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.reExportedBy.map() callback` (L487-L487) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.findShallowCandidates.inScope` (L742-L744) - Class
  - `scripts.audit.code-shape.scripts.shallow-candidates.findShallowCandidates.inScope.scope.some() callback` (L744-L744) - Function
- `scripts/audit/tier-parity/tier-parity.ts`
  - `scripts.audit.tier-parity.tier-parity.PairReport` (L35-L48) - Interface
  - `scripts.audit.tier-parity.tier-parity.map() callback.allowed` (L109-L112) - Class
  - `scripts.audit.tier-parity.tier-parity.formatReport` (L132-L144) - Class
  - `scripts.audit.tier-parity.tier-parity.formatReport.reports.map() callback` (L134-L142) - Function
  - `scripts.audit.tier-parity.tier-parity.formatReport.reports.map() callback.report.unexplained.map() callback` (L138-L138) - Function
  - `scripts.audit.tier-parity.tier-parity.formatReport.reports.map() callback.report.staleEntries.map() callback` (L141-L141) - Function
- `scripts/eslint/controller-chain-must-catch.ts`
  - `scripts.eslint.controller-chain-must-catch.controllerChainMustCatch.create.CallExpression.parents` (L146-L148) - Class
  - `scripts.eslint.controller-chain-must-catch.controllerChainMustCatch.create.CallExpression.parents.map() callback` (L147-L147) - Function
- `scripts/eslint/no-hardcoded-user-text.ts`
  - `scripts.eslint.no-hardcoded-user-text.noHardcodedUserText` (L32-L84) - Class
  - `scripts.eslint.no-hardcoded-user-text.noHardcodedUserText.create` (L44-L83) - Method
  - `scripts.eslint.no-hardcoded-user-text.noHardcodedUserText.create.CallExpression` (L46-L81) - Method
  - `scripts.eslint.no-hardcoded-user-text.noHardcodedUserText.create.CallExpression.errors` (L51-L54) - Class
  - `scripts.eslint.no-hardcoded-user-text.noHardcodedUserText.create.CallExpression.errors.node.arguments.find() callback` (L52-L53) - Function
- `scripts/prune-stray-generated.ts`
  - `scripts.prune-stray-generated.pruneStrayGenerated.candidates` (L26-L44) - Class
  - `scripts.prune-stray-generated.pruneStrayGenerated.candidates.flatMap() callback` (L30-L36) - Function
  - `scripts.prune-stray-generated.pruneStrayGenerated.candidates.flatMap() callback.filter() callback` (L35-L35) - Function
  - `scripts.prune-stray-generated.pruneStrayGenerated.candidates.flatMap() callback.map() callback` (L36-L36) - Function
  - `scripts.prune-stray-generated.pruneStrayGenerated.candidates.map() callback` (L41-L41) - Function
  - `scripts.prune-stray-generated.pruneStrayGenerated.candidates.filter() callback` (L42-L42) - Function
- `scripts/setup/environment-file.ts`
  - `scripts.setup.environment-file.FillResult` (L16-L21) - Interface
  - `scripts.setup.environment-file.fillPlaceholders` (L31-L48) - Class
  - `scripts.setup.environment-file.fillPlaceholders.lines.map() callback` (L43-L43) - Function
- `scripts/setup/required-keys.ts`
  - `scripts.setup.required-keys.FillableKey` (L12-L17) - Interface
  - `scripts.setup.required-keys.fillableKeys` (L24-L31) - Class
  - `scripts.setup.required-keys.fillableKeys.map() callback` (L30-L30) - Function
- `scripts/tool.ts`
  - `scripts.tool.summary` (L40-L44) - Class
  - `scripts.tool.summary.lines` (L42-L42) - Class
  - `scripts.tool.summary.lines.map() callback` (L42-L42) - Function
  - `scripts.tool.summary.lines.find() callback` (L43-L43) - Function
  - `scripts.tool.listing` (L47-L51) - Class
  - `scripts.tool.listing.filter() callback` (L49-L49) - Function
  - `scripts.tool.listing.map() callback` (L50-L50) - Function
  - `scripts.tool.catch() callback` (L74-L77) - Function
