---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: OpenAPI_Fragment_Assembly_Documentation_Render_Pipeline
---

```mermaid
graph LR
    Contract_Assembly_Security_Model_Derivation["Contract Assembly & Security Model Derivation"]
    Access_Control_Auth_Context_Resolution["Access Control & Auth Context Resolution"]
    Documentation_Artifact_Generation_Validation["Documentation Artifact Generation & Validation"]
    Contract_Assembly_Security_Model_Derivation -- "Build-time predicate reuse for security-model derivation" --> Access_Control_Auth_Context_Resolution
    Access_Control_Auth_Context_Resolution -- "Caller type and heldRules predicate as matrix-rendering substrate" --> Documentation_Artifact_Generation_Validation
```

## Details

The build-time contract assembly and documentation rendering pipeline. It assembles the root OpenAPI document from per-module fragments (paths, tags, section ordering), bundles the persona and permission vocabularies into a closed security model, derives the per-operation error-code surface from the kernel's rules, renders the permission vocabulary into TypeScript, and generates the derived documentation artifacts (role matrix, module dependency graph, document fact checks). Pure assembly functions take text and return text; the --check mode asserts generated files are not stale.

### Contract Assembly & Security Model Derivation
The core build-time assembly engine that composes the root OpenAPI document from per-module fragments (paths, tags, section ordering), derives the per-operation error-code surface (403/401) from the kernel's permission rules, bundles the persona vocabulary into a closed security model, and renders the permission vocabulary into TypeScript. The root never hard-codes module paths; it collects $ref entries from fragments on disk. The permission-security module reads rules through the kernel to compute which error codes each guarded operation must declare. The persona bundle merges root + module persona fragments and emits both a YAML file and a TypeScript as const list. The permission-vocabulary-render module reads the closed authorization lists and renders them as typed TypeScript exports.

**Related Classes/Methods**:

- `scripts.contracts.permission-security.sendsEnrollment`:72-108
- `scripts.contracts.personas-bundle.asList`:22-27
- `src.kernel.ability.holds`:170-183

**Source Files:**

- `scripts/contracts/permission-security.ts`
  - `scripts.contracts.permission-security.sendsEnrollment` (L72-L108) - Class
  - `scripts.contracts.permission-security.sendsEnrollment.PRESET_ROLES.some() callback` (L77-L106) - Function
  - `scripts.contracts.permission-security.sendsEnrollment.PRESET_ROLES.some() callback.some() callback` (L78-L106) - Function
- `scripts/contracts/permission-vocabulary-render.ts`
  - `scripts.contracts.permission-vocabulary-render.assertUnique.repeat` (L101-L101) - Class
  - `scripts.contracts.permission-vocabulary-render.assertUnique.repeat.list.find() callback` (L101-L101) - Function
  - `scripts.contracts.permission-vocabulary-render.renderList.rows` (L176-L176) - Class
  - `scripts.contracts.permission-vocabulary-render.renderList.rows.items.map() callback` (L176-L176) - Function
  - `scripts.contracts.permission-vocabulary-render.renderPermissionVocabulary.pairRows.map() callback.list` (L194-L194) - Class
  - `scripts.contracts.permission-vocabulary-render.renderPermissionVocabulary.pairRows.map() callback.list.actions.map() callback` (L194-L194) - Function
- `scripts/contracts/personas-bundle.ts`
  - `scripts.contracts.personas-bundle.asList` (L22-L27) - Class
  - `scripts.contracts.personas-bundle.asList.entries.map() callback` (L26-L26) - Function
- `scripts/contracts/root-assembly.ts`
  - `scripts.contracts.root-assembly.ModuleFragment` (L33-L44) - Interface
  - `scripts.contracts.root-assembly.appendMissingTags.used` (L100-L100) - Class
  - `scripts.contracts.root-assembly.appendMissingTags.used.fragments.flatMap() callback` (L100-L100) - Function
- `scripts/contracts/section-order.ts`
  - `scripts.contracts.section-order.orderSections.extra` (L23-L23) - Class
  - `scripts.contracts.section-order.orderSections.extra.present.filter() callback` (L23-L23) - Function
- `src/kernel/ability.ts`
  - `src.kernel.ability.holds` (L170-L183) - Class
  - `src.kernel.ability.holds.some() callback` (L182-L182) - Function
  - `src.kernel.ability.holdsSet` (L192-L203) - Class
  - `src.kernel.ability.heldRules` (L209-L210) - Class
  - `src.kernel.ability.heldRules.map() callback` (L210-L210) - Function
- `src/kernel/access/query.ts`
  - `src.kernel.access.query.coerce` (L65-L72) - Class
  - `src.kernel.access.query.coerce.userId` (L71-L71) - Method
- `src/kernel/middlewares/authorizations.ts`
  - `src.kernel.middlewares.authorizations.takesNoSignIn.operation` (L274-L276) - Class
  - `src.kernel.middlewares.authorizations.takesNoSignIn.operation.OPERATION_ROUTES.find() callback` (L275-L275) - Function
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
- `src/kernel/permissions.ts`
  - `src.kernel.permissions.PERMISSION_RULES` (L307-L314) - Class
  - `src.kernel.permissions.PERMISSION_RULES.keysDocument.rules.map() callback` (L307-L314) - Function
  - `src.kernel.permissions.undeclared` (L332-L332) - Class
  - `src.kernel.permissions.undeclared.set.rules.filter() callback` (L332-L332) - Function
  - `src.kernel.permissions.scopeOfSubject` (L663-L665) - Class
  - `src.kernel.permissions.scopeOfSubject.PERMISSION_RULES.find() callback` (L665-L665) - Function
- `src/kernel/registry.ts`
  - `src.kernel.registry.resolvePublicEvents` (L715-L725) - Class
  - `src.kernel.registry.resolvePublicEvents.appModules.flatMap() callback` (L723-L723) - Function
  - `src.kernel.registry.resolveSitemapSources` (L738-L758) - Class
  - `src.kernel.registry.resolveSitemapSources.appModules.flatMap() callback` (L746-L755) - Function
  - `src.kernel.registry.resolveSitemapSources.appModules.flatMap() callback.map() callback` (L748-L754) - Function
  - `src.kernel.registry.resolveStaffReadPurposes` (L767-L778) - Class
  - `src.kernel.registry.resolveStaffReadPurposes.appModules.flatMap() callback` (L771-L775) - Function
  - `src.kernel.registry.resolveStaffReadPurposes.appModules.flatMap() callback.map() callback` (L774-L774) - Function
  - `src.kernel.registry.resolveFigures` (L824-L834) - Class
  - `src.kernel.registry.resolveFigures.appModules.flatMap() callback` (L828-L831) - Function
  - `src.kernel.registry.resolveFigures.appModules.flatMap() callback.map() callback` (L830-L830) - Function
- `src/kernel/translation.ts`
  - `src.kernel.translation.applyTranslations.resolved` (L368-L373) - Class
  - `src.kernel.translation.applyTranslations.resolved.items.map() callback` (L370-L370) - Function
- `src/modules/access/services/protection.ts`
  - `src.modules.access.services.protection.holdsStaffRole` (L35-L36) - Class
  - `src.modules.access.services.protection.holdsStaffRole.then() callback` (L36-L36) - Function
  - `src.modules.access.services.protection.canChangeAccount` (L71-L80) - Class
  - `src.modules.access.services.protection.canChangeAccount.then() callback` (L77-L78) - Function
  - `src.modules.access.services.protection.roleProtectedRefusal` (L102-L116) - Class
  - `src.modules.access.services.protection.roleProtectedRefusal.then() callback` (L106-L116) - Function
- `src/modules/api-keys/repository.ts`
  - `src.modules.api-keys.repository.touchLastUsed` (L62-L66) - Class
  - `src.modules.api-keys.repository.touchLastUsed.then() callback` (L66-L66) - Function
  - `src.modules.api-keys.repository.deleteByUserId` (L73-L79) - Class
  - `src.modules.api-keys.repository.deleteByUserId.then() callback` (L77-L79) - Function
  - `src.modules.api-keys.repository.revokeMany` (L103-L107) - Class
  - `src.modules.api-keys.repository.revokeMany.then() callback` (L107-L107) - Function
  - `src.modules.api-keys.repository.mintersOf` (L116-L120) - Class
  - `src.modules.api-keys.repository.mintersOf.then() callback` (L120-L120) - Function
  - `src.modules.api-keys.repository.mintersOf.then() callback.rows.map() callback` (L120-L120) - Function
- `src/modules/api-keys/services/resolver.ts`
  - `src.modules.api-keys.services.resolver.CurrentMinter` (L31-L34) - Interface
  - `src.modules.api-keys.services.resolver.currentCallerOf` (L54-L78) - Class
  - `src.modules.api-keys.services.resolver.currentCallerOf.then() callback` (L55-L78) - Function
  - `src.modules.api-keys.services.resolver.currentCallerOf.then() callback.then() callback` (L58-L77) - Function
  - `src.modules.api-keys.services.resolver.missFor` (L86-L92) - Class
  - `src.modules.api-keys.services.resolver.missFor.then() callback` (L87-L92) - Function
  - `src.modules.api-keys.services.resolver.fromBearerToken` (L101-L185) - Class
  - `src.modules.api-keys.services.resolver.fromBearerToken.then() callback` (L105-L184) - Function
  - `src.modules.api-keys.services.resolver.fromBearerToken.then() callback.then() callback` (L109-L183) - Function
  - `src.modules.api-keys.services.resolver.then() callback.then() callback.catch() callback` (L133-L139) - Function
  - `src.modules.api-keys.services.resolver.fromBearerToken.then() callback.then() callback.catch() callback` (L149-L155) - Function
  - `src.modules.api-keys.services.resolver.fromBearerToken.then() callback.then() callback.held` (L162-L162) - Class
  - `src.modules.api-keys.services.resolver.fromBearerToken.then() callback.then() callback.held.apiKey.permissions.filter() callback` (L162-L162) - Function
- `src/modules/webhooks/metrics.ts`
  - `src.modules.webhooks.metrics._webhookDeliveriesOverdue` (L50-L62) - Class
  - `src.modules.webhooks.metrics._webhookDeliveriesOverdue.collect` (L54-L61) - Method
- `src/modules/webhooks/services/actions.ts`
  - `src.modules.webhooks.services.actions.Standing` (L23-L30) - Interface
  - `src.modules.webhooks.services.actions.standingOn` (L36-L40) - Class
  - `src.modules.webhooks.services.actions.standingOn.reads` (L39-L39) - Method
  - `src.modules.webhooks.services.actions.SubscriptionState` (L43-L50) - Interface
- `src/modules/webhooks/services/catalog.ts`
  - `src.modules.webhooks.services.catalog.AsyncApiChannelsDocument` (L27-L29) - Interface
  - `src.modules.webhooks.services.catalog.CatalogEvent` (L32-L37) - Interface
  - `src.modules.webhooks.services.catalog.listWebhookEventCatalog` (L105-L110) - Class
  - `src.modules.webhooks.services.catalog.listWebhookEventCatalog.catalogue.map() callback` (L106-L110) - Function
  - `src.modules.webhooks.services.catalog.unknownEventTypes.known` (L120-L120) - Class
  - `src.modules.webhooks.services.catalog.unknownEventTypes.known.catalogue.map() callback` (L120-L120) - Function
  - `src.modules.webhooks.services.catalog.unreadableEventTypes` (L134-L140) - Class
  - `src.modules.webhooks.services.catalog.unreadableEventTypes.catalogue.filter() callback` (L137-L137) - Function
  - `src.modules.webhooks.services.catalog.unreadableEventTypes.filter() callback` (L138-L138) - Function
  - `src.modules.webhooks.services.catalog.unreadableEventTypes.map() callback` (L139-L139) - Function
- `src/modules/webhooks/services/deliveries.ts`
  - `src.modules.webhooks.services.deliveries.list` (L53-L94) - Class
  - `src.modules.webhooks.services.deliveries.list.then() callback` (L68-L94) - Function
  - `src.modules.webhooks.services.deliveries.list.then() callback.items.map() callback` (L74-L74) - Function
  - `src.modules.webhooks.services.deliveries.list.then() callback.items.filter() callback` (L77-L77) - Function
  - `src.modules.webhooks.services.deliveries.list.then() callback.map() callback` (L77-L77) - Function
  - `src.modules.webhooks.services.deliveries.list.then() callback.then() callback` (L79-L93) - Function
  - `src.modules.webhooks.services.deliveries.list.then() callback.then() callback.items.items.map() callback` (L80-L91) - Function
  - `src.modules.webhooks.services.deliveries.get` (L103-L126) - Class
  - `src.modules.webhooks.services.deliveries.get.then() callback` (L107-L126) - Function
  - `src.modules.webhooks.services.deliveries.get.then() callback.then() callback` (L112-L125) - Function
- `src/modules/webhooks/services/publish.ts`
  - `src.modules.webhooks.services.publish.fanOut.then() callback.then() callback.failures` (L112-L112) - Class
  - `src.modules.webhooks.services.publish.fanOut.then() callback.then() callback.failures.outcomes.filter() callback` (L112-L112) - Function
- `src/modules/webhooks/services/subscriptions.ts`
  - `src.modules.webhooks.services.subscriptions.list` (L131-L155) - Class
  - `src.modules.webhooks.services.subscriptions.list.then() callback` (L151-L154) - Function
  - `src.modules.webhooks.services.subscriptions.list.then() callback.items.items.map() callback` (L152-L152) - Function
  - `src.modules.webhooks.services.subscriptions.getById` (L163-L171) - Class
  - `src.modules.webhooks.services.subscriptions.getById.then() callback` (L169-L170) - Function

### Access Control & Auth Context Resolution
The runtime identity and authorization resolution layer that the contract assembly pipeline depends on for its permission semantics. It defines the AuthContext / CallerContext / TenantCaller / PlatformCaller type hierarchy representing a resolved caller at any point in the request lifecycle, the ResolveOptions and SessionClock interfaces that parameterize resolution, and the access module's repositories (membership, tenant) that back the grant/membership lookups. The HTTP error interpreter maps infrastructure failures to the contract's error-code vocabulary. The protection and anti-bot challenge modules provide the step-up enforcement surface that the permission-security derivation references when computing REAUTH_REQUIRED codes. This group is the semantic substrate that makes the contract's security model meaningful.

**Related Classes/Methods**:

- `src.types.auth-context.CallerContext`:189-244
- `src.modules.access.repository.membershipRepository`:41-112

**Source Files:**

- `src/infrastructure/http/errors.ts`
  - `src.infrastructure.http.errors.ConflictError` (L42-L45) - Class
  - `src.infrastructure.http.errors.databaseErrorInterpreter` (L71-L134) - Function
- `src/modules/access/repository.ts`
  - `src.modules.access.repository.tenantRepository` (L15-L38) - Class
  - `src.modules.access.repository.tenantRepository.upsertBySlug` (L20-L37) - Method
  - `src.modules.access.repository.membershipRepository` (L41-L112) - Class
  - `src.modules.access.repository.membershipRepository.findByUserId` (L43-L44) - Method
  - `src.modules.access.repository.membershipRepository.findOne` (L47-L52) - Method
  - `src.modules.access.repository.membershipRepository.upsertRole` (L59-L76) - Method
  - `src.modules.access.repository.membershipRepository.deleteById` (L83-L87) - Method
  - `src.modules.access.repository.membershipRepository.deleteByUserId` (L94-L96) - Method
  - `src.modules.access.repository.membershipRepository.findByUserIds` (L99-L104) - Method
  - `src.modules.access.repository.membershipRepository.findUserIdsByRoles` (L107-L111) - Method
- `src/modules/access/services/grants.ts`
  - `src.modules.access.services.grants.AccessInvariantError` (L31-L37) - Class
  - `src.modules.access.services.grants.AccessInvariantError.constructor` (L33-L36) - Constructor
  - `src.modules.access.services.grants.GrantRefusal` (L44-L49) - Interface
- `src/modules/access/services/memberships.ts`
  - `src.modules.access.services.memberships.assignRole.attempt` (L69-L73) - Class
  - `src.modules.access.services.memberships.attempt.then() callback` (L70-L70) - Function
  - `src.modules.access.services.memberships.assignRole.attempt.then() callback` (L82-L93) - Function
  - `src.modules.access.services.memberships.revokeRole.attempt` (L126-L138) - Class
  - `src.modules.access.services.memberships.revokeRole.attempt.then() callback.then() callback` (L137-L137) - Function
  - `src.modules.access.services.memberships.revokeRole.attempt.then() callback` (L150-L161) - Function
  - `src.modules.access.services.memberships.eraseMemberships` (L176-L177) - Class
  - `src.modules.access.services.memberships.eraseMemberships.then() callback` (L177-L177) - Function
  - `src.modules.access.services.memberships.rolesOf` (L190-L199) - Class
  - `src.modules.access.services.memberships.rolesOf.then() callback` (L194-L199) - Function
  - `src.modules.access.services.memberships.rolesOf.then() callback.tenant.memberships.find() callback` (L196-L196) - Function
  - `src.modules.access.services.memberships.rolesOf.then() callback.platform.memberships.find() callback` (L198-L198) - Function
  - `src.modules.access.services.memberships.rolesOfMany` (L207-L219) - Class
  - `src.modules.access.services.memberships.rolesOfMany.then() callback` (L217-L218) - Function
  - `src.modules.access.services.memberships.rolesOfMany.then() callback.memberships.map() callback` (L218-L218) - Function
- `src/modules/access/services/protection.ts`
  - `src.modules.access.services.protection.staffHoldersAmong` (L45-L49) - Class
  - `src.modules.access.services.protection.staffHoldersAmong.then() callback` (L49-L49) - Function
- `src/modules/antibot/controllers/get-antibot-challenge.ts`
  - `src.modules.antibot.controllers.get-antibot-challenge.getAntibotChallenge` (L20-L38) - Class
  - `src.modules.antibot.controllers.get-antibot-challenge.then() callback` (L22-L22) - Function
  - `src.modules.antibot.controllers.get-antibot-challenge.getAntibotChallenge.then() callback` (L23-L37) - Function
  - `src.modules.antibot.controllers.get-antibot-challenge.getAntibotChallenge.then() callback.then() callback` (L36-L36) - Function
- `src/types/auth-context.ts`
  - `src.types.auth-context.AuthContext` (L22-L96) - Interface
  - `src.types.auth-context.SessionClock` (L101-L109) - Interface
  - `src.types.auth-context.TenantCaller` (L140-L163) - Interface
  - `src.types.auth-context.PlatformCaller` (L166-L178) - Interface
  - `src.types.auth-context.CallerContext` (L189-L244) - Interface
  - `src.types.auth-context.TenantCallerContext` (L255-L257) - Interface
  - `src.types.auth-context.ResolveOptions` (L270-L276) - Interface

### Documentation Artifact Generation & Validation
The derived-documentation pipeline that renders the permission vocabulary and module topology into human-readable artifacts and validates their factual accuracy. It generates the role matrix (a per-module table showing which persona holds which action), the module dependency graph (a subdomain-organized visualization of inter-module references), and the module catalog (sidebar navigation with tier-grouped entries). The document-facts module performs pure text checks: every npm run script cited in a docs page must exist in package.json, and every page must carry valid front-matter. The check-references and repo-references modules sweep cross-references between docs pages and the paired frontend repo. All functions are pure (text in to findings/text out), enabling --check mode to assert no artifact is stale without writing to disk.

**Related Classes/Methods**:

- `scripts.docs.generate-role-matrix.effectiveTable`:197-208
- `scripts.docs.generate-role-matrix.cell`:156-168
- `scripts.docs.generate-module-graph.SUBDOMAIN`:83-85

**Source Files:**

- `scripts/docs/check-references.ts`
  - `scripts.docs.check-references.run.roots` (L261-L261) - Class
  - `scripts.docs.check-references.run.roots.ALLOWED.map() callback` (L261-L261) - Function
- `scripts/docs/document-facts.ts`
  - `scripts.docs.document-facts.DocumentPage` (L16-L21) - Interface
  - `scripts.docs.document-facts.FactFinding` (L26-L31) - Interface
  - `scripts.docs.document-facts.missingFrontMatter.flatMap() callback.valid` (L121-L124) - Class
  - `scripts.docs.document-facts.missingFrontMatter.flatMap() callback.valid.audience.every() callback` (L124-L124) - Function
- `scripts/docs/generate-module-graph.ts`
  - `scripts.docs.generate-module-graph.SUBDOMAIN` (L83-L85) - Class
  - `scripts.docs.generate-module-graph.SUBDOMAIN.map() callback` (L84-L84) - Function
- `scripts/docs/generate-role-matrix.ts`
  - `scripts.docs.generate-role-matrix.modules` (L87-L87) - Class
  - `scripts.docs.generate-role-matrix.modules.PERMISSION_RULES.map() callback` (L87-L87) - Function
  - `scripts.docs.generate-role-matrix.cell` (L156-L168) - Class
  - `scripts.docs.generate-role-matrix.cell.map() callback` (L162-L166) - Function
  - `scripts.docs.generate-role-matrix.legend` (L174-L194) - Class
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
- `scripts/docs/module-catalog.ts`
  - `scripts.docs.module-catalog.CatalogPage` (L27-L32) - Interface
  - `scripts.docs.module-catalog.CatalogEntry` (L35-L46) - Interface
  - `scripts.docs.module-catalog.bullet.deeper` (L126-L129) - Class
  - `scripts.docs.module-catalog.bullet.deeper.entry.pages.map() callback` (L128-L128) - Function
  - `scripts.docs.module-catalog.SidebarItem` (L149-L156) - Interface
  - `scripts.docs.module-catalog.SidebarSection` (L159-L166) - Interface
- `scripts/docs/repo-references.ts`
  - `scripts.docs.repo-references.throughAliases.alias.aliases.find() callback` (L268-L269) - Function
  - `scripts.docs.repo-references.throughAliases.alias` (L268-L270) - Class
