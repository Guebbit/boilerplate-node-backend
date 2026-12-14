---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Root_Document_Client_Artifact_Assembly
---

```mermaid
graph LR
    Cross_Module_Contract_Extension_Resolver["Cross-Module Contract Extension Resolver"]
    Persona_Fragment_Splicing_Engine["Persona Fragment Splicing Engine"]
    Root_Document_Client_Artifact_Generator["Root Document & Client Artifact Generator"]
    Cross_Module_Contract_Extension_Resolver -- "calls" --> Persona_Fragment_Splicing_Engine
    Cross_Module_Contract_Extension_Resolver -- "Provides Step-typed extension resolution functions composed into the ordered bundle pipeline" --> Root_Document_Client_Artifact_Generator
```

## Details

The top-level splicing engine that collects per-module OpenAPI fragments and merges them into the root openapi.yaml document (paths, tags, tag families), resolves cross-module contract extensions (x-extends for enums, unions, and property parts), assembles the persona YAML from root + module fragments, and generates the Bruno API client collection with realistic seed values. Enforces the one-owner-per-path invariant at bundle time and provides the extension mechanism for appending values to another module's published enums or oneOf variants.

### Cross-Module Contract Extension Resolver
Resolves the x-extends mechanism that allows one module to append values to another module's published enums, oneOf union variants, or object property parts. It discovers openapi.<owner>.yaml fragment files on disk, parses their x-extends maps and component schemas, validates that the owner module exists and declares the extended schema, and stages the fragment's schemas as $refs into the bundled document so that redocly resolves them like any other module reference.

**Related Classes/Methods**: _None_

**Source Files:**

- `k8s/drill.ts`
  - `k8s.drill.Check` (L57-L64) - Interface
  - `k8s.drill.PodRecord` (L67-L76) - Interface
  - `k8s.drill.loop.then() callback` (L175-L175) - Function
  - `k8s.drill.sample.then() callback` (L237-L244) - Function
  - `k8s.drill.checkOldPods.detail.gaps.map() callback` (L291-L291) - Function
  - `k8s.drill.checkNetworkPolicy.image` (L303-L308) - Class
  - `k8s.drill.checkNetworkPolicy.image.then() callback` (L308-L308) - Function
  - `k8s.drill.cases.map() callback.then() callback` (L324-L328) - Function
  - `k8s.drill.catch() callback` (L404-L409) - Function
- `scripts/contracts/openapi-extensions.ts`
  - `scripts.contracts.openapi-extensions.ExtensionFragment` (L65-L76) - Interface
  - `scripts.contracts.openapi-extensions.PropertyPart` (L346-L351) - Interface
- `scripts/contracts/run-with-timeout.ts`
  - `scripts.contracts.run-with-timeout.CommandTimeoutError` (L10-L10) - Class
- `scripts/docs/generate-role-matrix.ts`
  - `scripts.docs.generate-role-matrix.Persona` (L50-L59) - Interface
  - `scripts.docs.generate-role-matrix.heldActions.held` (L134-L136) - Class
  - `scripts.docs.generate-role-matrix.heldActions.held.PERMISSION_RULES.filter() callback` (L135-L135) - Function
  - `scripts.docs.generate-role-matrix.legend` (L174-L194) - Class
  - `scripts.docs.generate-role-matrix.then() callback` (L340-L342) - Function
- `src/app/config-routes.ts`
  - `src.app.config-routes.router.get('/config') callback` (L33-L53) - Function
  - `src.app.config-routes.router.get('/config') callback.enabledModules.map() callback` (L35-L35) - Function
- `src/app/system-routes.ts`
  - `src.app.system-routes.router.get('/') callback` (L21-L23) - Function
  - `src.app.system-routes.router.get('/livez') callback` (L32-L34) - Function
  - `src.app.system-routes.router.get('/readyz') callback` (L41-L43) - Function
- `src/domain-primitives/time.ts`
  - `src.domain-primitives.time.wallClockAsUtc.field` (L117-L118) - Class
  - `src.domain-primitives.time.wallClockAsUtc.field.parts.find() callback` (L118-L118) - Function
- `src/infrastructure/adapters/log-scrub.ts`
  - `src.infrastructure.adapters.log-scrub.ADDRESS` (L155-L164) - Class
  - `src.infrastructure.adapters.log-scrub.ADDRESS.<function>` (L155-L164) - Function
- `src/infrastructure/adapters/ssrf-guard.ts`
  - `src.infrastructure.adapters.ssrf-guard.resolveSafeOutboundTarget.then() callback.then() callback.unsafe` (L298-L300) - Class
  - `src.infrastructure.adapters.ssrf-guard.resolveSafeOutboundTarget.then() callback.then() callback.unsafe.addresses.find() callback` (L300-L300) - Function
- `src/infrastructure/http/errors.ts`
  - `src.infrastructure.http.errors.ConflictError` (L42-L45) - Class
  - `src.infrastructure.http.errors.databaseErrorInterpreter` (L71-L134) - Function
- `src/infrastructure/i18n/context.ts`
  - `src.infrastructure.i18n.context.LocaleContext` (L22-L32) - Interface
- `src/infrastructure/persistence/conditional-status.ts`
  - `src.infrastructure.persistence.conditional-status.ConditionalStatusOptions` (L14-L19) - Interface
- `src/infrastructure/persistence/factories.ts`
  - `src.infrastructure.persistence.factories.FactoryIdentity` (L16-L23) - Interface
- `src/infrastructure/persistence/image-writeback.ts`
  - `src.infrastructure.persistence.image-writeback.imageWritebackFor` (L26-L49) - Class
  - `src.infrastructure.persistence.image-writeback.imageWritebackFor.<function>` (L28-L49) - Function
  - `src.infrastructure.persistence.image-writeback.imageWritebackFor.<function>.then() callback` (L39-L48) - Function
  - `src.infrastructure.persistence.image-writeback.imageWritebackFor.<function>.then() callback.then() callback` (L48-L48) - Function
- `src/infrastructure/persistence/money-field.ts`
  - `src.infrastructure.persistence.money-field.isWritableAmount` (L95-L101) - Class
  - `src.infrastructure.persistence.money-field.isWritableAmount.<function>` (L97-L101) - Function
- `src/infrastructure/persistence/search.ts`
  - `src.infrastructure.persistence.search.addTextFilter` (L156-L166) - Class
  - `src.infrastructure.persistence.search.addTextFilter.fields.map() callback` (L163-L165) - Function
- `src/infrastructure/runtime/busy.ts`
  - `src.infrastructure.runtime.busy.ServiceBusyError` (L13-L19) - Class
  - `src.infrastructure.runtime.busy.ServiceBusyError.constructor` (L15-L18) - Constructor
- `src/infrastructure/security/reencrypt.ts`
  - `src.infrastructure.security.reencrypt.tally.version` (L108-L108) - Class
  - `src.infrastructure.security.reencrypt.tally.version.ring.some() callback` (L108-L108) - Function
- `src/kernel/registry.ts`
  - `src.kernel.registry.SitemapSource` (L232-L242) - Interface
- `src/kernel/staff-read.ts`
  - `src.kernel.staff-read.StaffReadTarget` (L20-L35) - Interface
- `src/modules/admin-key/routes.ts`
  - `src.modules.admin-key.routes.router.get('/') callback` (L20-L20) - Function
- `src/modules/notes/repository.ts`
  - `src.modules.notes.repository.noteRepository` (L31-L140) - Class
  - `src.modules.notes.repository.noteRepository.findScoped` (L69-L69) - Method
  - `src.modules.notes.repository.noteRepository.deleteAllOf` (L80-L94) - Method
  - `src.modules.notes.repository.noteRepository.deleteAllOf.then() callback` (L86-L93) - Function
  - `src.modules.notes.repository.noteRepository.deleteAllOf.then() callback.then() callback` (L90-L93) - Function
  - `src.modules.notes.repository.noteRepository.deleteAllOf.then() callback.then() callback.ids.rows.map() callback` (L91-L91) - Function
  - `src.modules.notes.repository.noteRepository.deleteAllOf.then() callback.then() callback.imageUrls.rows.flatMap() callback` (L92-L92) - Function
  - `src.modules.notes.repository.noteRepository.moveFrom` (L107-L111) - Method
  - `src.modules.notes.repository.noteRepository.countPublished` (L122-L122) - Method
  - `src.modules.notes.repository.noteRepository.publishedPage` (L130-L139) - Method
  - `src.modules.notes.repository.noteRepository.publishedPage.then() callback` (L139-L139) - Function
  - `src.modules.notes.repository.noteRepository.publishedPage.then() callback.rows.map() callback` (L139-L139) - Function
- `src/modules/notes/services/cover.ts`
  - `src.modules.notes.services.cover.then() callback` (L58-L70) - Function
  - `src.modules.notes.services.cover.setCover` (L93-L104) - Class
  - `src.modules.notes.services.cover.setCover.then() callback` (L100-L104) - Function
- `src/modules/notes/services/crud.ts`
  - `src.modules.notes.services.crud.publishedById` (L116-L119) - Class
  - `src.modules.notes.services.crud.publishedById.then() callback` (L119-L119) - Function
  - `src.modules.notes.services.crud.getById` (L142-L146) - Class
  - `src.modules.notes.services.crud.getById.then() callback` (L145-L145) - Function
  - `src.modules.notes.services.crud.updateById` (L251-L264) - Class
  - `src.modules.notes.services.crud.updateById.then() callback` (L259-L263) - Function
  - `src.modules.notes.services.crud.removeById` (L302-L310) - Class
  - `src.modules.notes.services.crud.removeById.then() callback` (L306-L310) - Function
- `src/modules/notes/services/transition.ts`
  - `src.modules.notes.services.transition.announceInTransaction() callback` (L105-L105) - Function
  - `src.modules.notes.services.transition.applyEvent` (L134-L158) - Class
  - `src.modules.notes.services.transition.applyEvent.then() callback` (L141-L158) - Function
  - `src.modules.notes.services.transition.applyEvent.then() callback.then() callback` (L147-L157) - Function
- `src/modules/notes/sitemap.ts`
  - `src.modules.notes.sitemap.notesSitemapSource` (L17-L26) - Class
  - `src.modules.notes.sitemap.notesSitemapSource.page` (L19-L25) - Method
  - `src.modules.notes.sitemap.notesSitemapSource.page.then() callback` (L20-L24) - Function
  - `src.modules.notes.sitemap.notesSitemapSource.page.then() callback.rows.map() callback` (L21-L24) - Function

### Persona Fragment Splicing Engine
Assembles shared/scenarios/personas.generated.yaml by splicing per-module personas.yaml fragments into the root persona file as raw text, preserving comments, Prettier layout, and authored bytes. Each module fragment declares accounts with an after: anchor that positions the block relative to an existing account; the engine validates that no account is declared twice, that every anchor resolves, and that each block opens with its after: line.

**Related Classes/Methods**:

- `scripts.docs.module-catalog.bullet.deeper`:126-129
- `src.domain-primitives.money.ISO_4217_EXPONENTS`:45-63

**Source Files:**

- `scripts/contracts/personas-assembly.ts`
  - `scripts.contracts.personas-assembly.accountBlocks.lastLine` (L62-L62) - Class
  - `scripts.contracts.personas-assembly.accountBlocks.lastLine.lines.findLastIndex() callback` (L62-L62) - Function
- `scripts/docs/module-catalog.ts`
  - `scripts.docs.module-catalog.bullet.deeper` (L126-L129) - Class
  - `scripts.docs.module-catalog.bullet.deeper.entry.pages.map() callback` (L128-L128) - Function
- `src/domain-primitives/money.ts`
  - `src.domain-primitives.money.ISO_4217_EXPONENTS` (L45-L63) - Class
  - `src.domain-primitives.money.ISO_4217_EXPONENTS.flatMap() callback` (L62-L62) - Function
  - `src.domain-primitives.money.ISO_4217_EXPONENTS.flatMap() callback.map() callback` (L62-L62) - Function
- `src/infrastructure/adapters/image-store.ts`
  - `src.infrastructure.adapters.image-store.EXTENSION_OF` (L178-L180) - Class
  - `src.infrastructure.adapters.image-store.EXTENSION_OF.imageRuleData.formats.map() callback` (L179-L179) - Function
- `src/infrastructure/adapters/image.worker.ts`
  - `src.infrastructure.adapters.image.worker.REENCODABLE_MIMES` (L29-L34) - Class
  - `src.infrastructure.adapters.image.worker.REENCODABLE_MIMES.filter() callback` (L32-L32) - Function
  - `src.infrastructure.adapters.image.worker.REENCODABLE_MIMES.map() callback` (L33-L33) - Function
  - `src.infrastructure.adapters.image.worker.DigestedImageUrls` (L89-L94) - Interface
  - `src.infrastructure.adapters.image.worker.then() callback.then() callback` (L172-L173) - Function
  - `src.infrastructure.adapters.image.worker.then() callback.clearQuarantine.then() callback` (L243-L243) - Function
- `src/infrastructure/adapters/redis.ts`
  - `src.infrastructure.adapters.redis.isRedisConnectionError` (L153-L154) - Class
  - `src.infrastructure.adapters.redis.isRedisConnectionError.REDIS_CONNECTION_ERRORS.some() callback` (L154-L154) - Function
- `src/infrastructure/persistence/changes.ts`
  - `src.infrastructure.persistence.changes.setAndUnset.$set` (L36-L36) - Class
  - `src.infrastructure.persistence.changes.setAndUnset.$set.entries.filter() callback` (L36-L36) - Function
- `src/infrastructure/persistence/create-repository.ts`
  - `src.infrastructure.persistence.create-repository.buildWhere.ids` (L189-L191) - Class
  - `src.infrastructure.persistence.create-repository.buildWhere.ids.value.filter() callback` (L190-L190) - Function
  - `src.infrastructure.persistence.create-repository.buildWhere.ids.map() callback` (L191-L191) - Function
  - `src.infrastructure.persistence.create-repository.createRepository` (L405-L587) - Function
- `src/infrastructure/persistence/job-store.ts`
  - `src.infrastructure.persistence.job-store.heldJobsSummary` (L300-L318) - Class
  - `src.infrastructure.persistence.job-store.heldJobsSummary.then() callback` (L312-L317) - Function
  - `src.infrastructure.persistence.job-store.heldJobsSummary.then() callback.groups.map() callback` (L313-L317) - Function
- `src/infrastructure/persistence/money-field.ts`
  - `src.infrastructure.persistence.money-field.moneyPlugin` (L139-L151) - Class
  - `src.infrastructure.persistence.money-field.moneyPlugin.reviveLean` (L147-L149) - Function
- `src/infrastructure/persistence/search.ts`
  - `src.infrastructure.persistence.search.readAll.collectFrom` (L104-L108) - Class
  - `src.infrastructure.persistence.search.readAll.collectFrom.then() callback` (L105-L108) - Function
  - `src.infrastructure.persistence.search.sortCollation` (L236-L248) - Class
  - `src.infrastructure.persistence.search.sortCollation.some() callback` (L247-L247) - Function
- `src/infrastructure/persistence/translatable-columns.ts`
  - `src.infrastructure.persistence.translatable-columns.TranslatableColumns` (L16-L39) - Interface
  - `src.infrastructure.persistence.translatable-columns.translatableColumnsOf` (L46-L100) - Class
  - `src.infrastructure.persistence.translatable-columns.translatableColumnsOf.revisionOf` (L50-L61) - Method
  - `src.infrastructure.persistence.translatable-columns.translatableColumnsOf.sourceOf` (L63-L82) - Method
  - `src.infrastructure.persistence.translatable-columns.translatableColumnsOf.sourceOf.fields.flatMap() callback` (L77-L80) - Function
  - `src.infrastructure.persistence.translatable-columns.translatableColumnsOf.markEdited` (L84-L99) - Method
  - `src.infrastructure.persistence.translatable-columns.translatableColumnsOf.markEdited.then() callback` (L94-L98) - Function
- `src/infrastructure/persistence/versioning.ts`
  - `src.infrastructure.persistence.versioning.Precondition` (L33-L38) - Interface
  - `src.infrastructure.persistence.versioning.PreconditionFailedError` (L44-L47) - Class
  - `src.infrastructure.persistence.versioning.accepts` (L165-L168) - Class
  - `src.infrastructure.persistence.versioning.accepts.precondition.etags.some() callback` (L168-L168) - Function
  - `src.infrastructure.persistence.versioning.armed` (L182-L187) - Class
  - `src.infrastructure.persistence.versioning.armed.finally() callback` (L184-L186) - Function
  - `src.infrastructure.persistence.versioning.fencedSave` (L205-L218) - Class
  - `src.infrastructure.persistence.versioning.fencedSave.catch() callback` (L215-L217) - Function
  - `src.infrastructure.persistence.versioning.preconditionFilter.versions` (L235-L237) - Class
  - `src.infrastructure.persistence.versioning.preconditionFilter.versions.precondition.etags.map() callback` (L236-L236) - Function
  - `src.infrastructure.persistence.versioning.preconditionFilter.versions.filter() callback` (L237-L237) - Function
  - `src.infrastructure.persistence.versioning.DeleteOutcome` (L244-L247) - Interface
  - `src.infrastructure.persistence.versioning.checkedDelete` (L258-L270) - Class
  - `src.infrastructure.persistence.versioning.then() callback` (L263-L263) - Function
  - `src.infrastructure.persistence.versioning.checkedDelete.then() callback` (L267-L269) - Function
- `src/infrastructure/runtime/span-scrub.ts`
  - `src.infrastructure.runtime.span-scrub.scrubSpan.events` (L30-L36) - Class
  - `src.infrastructure.runtime.span-scrub.scrubSpan.events.span.events.map() callback` (L30-L36) - Function

### Root Document & Client Artifact Generator
The primary splicing and generation engine that collects every module's declared paths and tags from openapi.yaml fragments, appends $ref entries to the root document in section order (enforcing the one-owner-per-path invariant), appends missing tags with their descriptions and tag-family assignments, and emits the completed root openapi.yaml. It then drives downstream artifact generators: the Bruno API client collection, AsyncAPI TypeScript types, shared rule JSON Schemas, and the permission vocabulary TypeScript.

**Related Classes/Methods**:

- `scripts.contracts.client-collections-bundle.baseValues`:86-152
- `scripts.contracts.generate-shared-rule-schemas.SCHEMA_EXPORTS`:52-56
- `scripts.contracts.generate-asyncapi-types.renderPayloadMap.rows`:274-278

**Source Files:**

- `scripts/contracts/client-collections-bundle.ts`
  - `scripts.contracts.client-collections-bundle.baseValues` (L86-L152) - Class
  - `scripts.contracts.client-collections-bundle.baseValues.pathParam` (L131-L137) - Method
- `scripts/contracts/generate-asyncapi-types.ts`
  - `scripts.contracts.generate-asyncapi-types.renderPayloadMap.rows` (L274-L278) - Class
  - `scripts.contracts.generate-asyncapi-types.renderPayloadMap.rows.entries.map() callback` (L276-L276) - Function
- `scripts/contracts/generate-shared-rule-schemas.ts`
  - `scripts.contracts.generate-shared-rule-schemas.SCHEMA_EXPORTS` (L52-L56) - Class
  - `scripts.contracts.generate-shared-rule-schemas.SCHEMA_EXPORTS.map() callback` (L53-L53) - Function
- `scripts/contracts/permission-vocabulary-render.ts`
  - `scripts.contracts.permission-vocabulary-render.renderPermissionVocabulary.pairRows` (L192-L197) - Class
  - `scripts.contracts.permission-vocabulary-render.renderPermissionVocabulary.pairRows.map() callback` (L193-L196) - Function
- `scripts/contracts/root-assembly.ts`
  - `scripts.contracts.root-assembly.appendMissingTags.wanted` (L101-L103) - Class
  - `scripts.contracts.root-assembly.appendMissingTags.wanted.filter() callback` (L102-L102) - Function
- `scripts/docs/generate-module-graph.ts`
  - `scripts.docs.generate-module-graph.renderNeighbourhood.reaches` (L207-L207) - Class
  - `scripts.docs.generate-module-graph.renderNeighbourhood.reaches.edges.filter() callback` (L207-L207) - Function
  - `scripts.docs.generate-module-graph.renderNeighbourhood.reaches.map() callback` (L241-L241) - Function
- `scripts/docs/generate-role-matrix.ts`
  - `scripts.docs.generate-role-matrix.moduleBody.rows.map() callback.sets.PERMISSION_SETS.filter() callback` (L282-L282) - Function
  - `scripts.docs.generate-role-matrix.moduleBody.rows.map() callback.sets` (L282-L284) - Class
  - `scripts.docs.generate-role-matrix.moduleBody.rows.map() callback.sets.map() callback` (L283-L283) - Function
- `scripts/mutation/ci/merge.ts`
  - `scripts.mutation.ci.merge.renderHtml.at` (L283-L283) - Class
  - `scripts.mutation.ci.merge.renderHtml.at.lines.findIndex() callback` (L283-L283) - Function
- `src/domain-primitives/money.ts`
  - `src.domain-primitives.money.apportion` (L268-L283) - Class
  - `src.domain-primitives.money.apportion.weights.map() callback` (L270-L270) - Function
- `src/infrastructure/persistence/create-repository.ts`
  - `src.infrastructure.persistence.create-repository.Repository` (L280-L352) - Interface
  - `src.infrastructure.persistence.create-repository.createRepository.buildWhere` (L585-L585) - Method
- `src/kernel/ability.ts`
  - `src.kernel.ability.permitsOnRows` (L224-L246) - Class
  - `src.kernel.ability.permitsOnRows.<function>` (L235-L245) - Function
  - `src.kernel.ability.permitsOnRows.<function>.actions.map() callback` (L237-L240) - Function
- `src/kernel/registry.ts`
  - `src.kernel.registry.PublicEventTarget` (L206-L212) - Interface
- `src/kernel/translation.ts`
  - `src.kernel.translation.Translatable` (L342-L344) - Interface
  - `src.kernel.translation.applyTranslations` (L361-L381) - Class
  - `src.kernel.translation.applyTranslations.items.map() callback` (L377-L380) - Function
- `src/modules/notes/module.ts`
  - `src.modules.notes.module.publicEvents.[NOTE_PUBLISHED].toPublicEvent` (L52-L55) - Method
- `src/modules/notes/services/actions.ts`
  - `src.modules.notes.services.actions.ActionRow` (L18-L23) - Interface
  - `src.modules.notes.services.actions.actionsForRows` (L30-L34) - Class
  - `src.modules.notes.services.actions.actionsForRows.<function>` (L33-L33) - Function
- `src/modules/notes/services/crud.ts`
  - `src.modules.notes.services.crud.create` (L83-L107) - Class
  - `src.modules.notes.services.crud.create.then() callback` (L97-L106) - Function
  - `src.modules.notes.services.crud.translatedOne` (L128-L131) - Class
  - `src.modules.notes.services.crud.translatedOne.then() callback` (L130-L130) - Function
  - `src.modules.notes.services.crud.search` (L155-L202) - Class
  - `src.modules.notes.services.crud.search.found` (L170-L193) - Class
  - `src.modules.notes.services.crud.search.found.then() callback.$or._id.$in.ids.map() callback` (L187-L187) - Function
  - `src.modules.notes.services.crud.search.found.then() callback` (L195-L201) - Function
  - `src.modules.notes.services.crud.search.found.then() callback.items.map() callback` (L199-L199) - Function
  - `src.modules.notes.services.crud.search.found.then() callback.then() callback` (L200-L200) - Function
- `src/modules/notes/services/personal-data.ts`
  - `src.modules.notes.services.personal-data.titlesInOtherLanguages` (L33-L56) - Class
  - `src.modules.notes.services.personal-data.titlesInOtherLanguages.then() callback` (L40-L54) - Function
  - `src.modules.notes.services.personal-data.collectPersonalData` (L64-L85) - Class
  - `src.modules.notes.services.personal-data.collectPersonalData.readAll() callback` (L68-L83) - Function
  - `src.modules.notes.services.personal-data.collectPersonalData.readAll() callback.then() callback` (L78-L83) - Function
  - `src.modules.notes.services.personal-data.collectPersonalData.readAll() callback.then() callback.notes.map() callback` (L80-L80) - Function
  - `src.modules.notes.services.personal-data.collectPersonalData.readAll() callback.then() callback.then() callback` (L80-L81) - Function
  - `src.modules.notes.services.personal-data.collectPersonalData.readAll() callback.then() callback.then() callback.notes.map() callback` (L81-L81) - Function
