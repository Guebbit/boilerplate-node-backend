---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Kernel_Contracts_Event_Infrastructure
---

```mermaid
graph LR
    Transactional_Outbox_Relay_Protocol["Transactional Outbox & Relay Protocol"]
    Row_Level_Permission_Translation_Write_Contracts["Row-Level Permission & Translation Write Contracts"]
    Public_Event_Registry_Module_Serialization["Public Event Registry & Module Serialization"]
    Transactional_Outbox_Relay_Protocol -- "Outbox payload normalization via serialization pipeline" --> Public_Event_Registry_Module_Serialization
    Row_Level_Permission_Translation_Write_Contracts -- "Transactional write participation in outbox announcement" --> Transactional_Outbox_Relay_Protocol
    Row_Level_Permission_Translation_Write_Contracts -- "Repository read-path serialization via injected transform" --> Public_Event_Registry_Module_Serialization
    Public_Event_Registry_Module_Serialization -- "calls" --> Transactional_Outbox_Relay_Protocol
```

## Details

Provides the kernel-level abstractions that every seed write must satisfy: the transactional outbox protocol (OutboxAnnouncement, enqueueOutboxEvent, announceWithin), row-level ability checks (permitsOnRows), translation write plans (TranslationWritePlan, Translatable), and the public event registry (PublicEventTarget). These contracts ensure that seeding a document is not a bare insert but a kernel-mediated operation that enforces permission, translation, and event-announcement invariants. This is the contract boundary that all downstream seed writes cross.

### Transactional Outbox & Relay Protocol
The durable event-announcement protocol. enqueueOutboxEvent writes a domain-event row into the outboxevents collection inside the caller's MongoDB transaction (the ClientSession is mandatory, not optional), so the row becomes visible to the relay only on commit and vanishes on abort. announceWithin wraps a caller-supplied write callback in withTransaction, enqueues the event, and returns an OutboxAnnouncement handle that the relay later resolves. The relay side (findHeads, lease-claim, RelayResult) reads pending rows per-aggregate in write order, dispatches them to the broker, and applies exponential backoff on failure. This component is the single choke-point through which every seed write's event-visibility guarantee passes.

**Related Classes/Methods**:

- `src.kernel.outbox.enqueueOutboxEvent`:161-173
- `src.kernel.outbox.announceWithin`:496-504

**Source Files:**

- `src/infrastructure/object-guards.ts`
  - `src.infrastructure.object-guards.stripUndefined` (L29-L34) - Class
  - `src.infrastructure.object-guards.stripUndefined.filter() callback` (L34-L34) - Function
- `src/kernel/outbox.ts`
  - `src.kernel.outbox.OutboxEventDocument` (L58-L78) - Interface
  - `src.kernel.outbox.enqueueOutboxEvent` (L161-L173) - Class
  - `src.kernel.outbox.enqueueOutboxEvent.then() callback` (L173-L173) - Function
  - `src.kernel.outbox.OutboxRow` (L176-L183) - Interface
  - `src.kernel.outbox.RelayResult` (L186-L190) - Interface
  - `src.kernel.outbox.OutboxAnnouncement` (L452-L459) - Interface
  - `src.kernel.outbox.announceWithin` (L496-L504) - Class
  - `src.kernel.outbox.announceWithin.then() callback` (L501-L504) - Function
  - `src.kernel.outbox.announceWithin.then() callback.then() callback` (L503-L503) - Function
  - `src.kernel.outbox.setOutboxPendingReader() callback` (L540-L540) - Function
- `src/modules/account/services/profile.ts`
  - `src.modules.account.services.profile.writeProfile.announceWithdrawal` (L79-L87) - Class
  - `src.modules.account.services.profile.writeProfile.announceWithdrawal.<function>` (L80-L86) - Function
- `src/modules/locales/apps.ts`
  - `src.modules.locales.apps.extraFrontendApps` (L28-L32) - Class
  - `src.modules.locales.apps.extraFrontendApps.NODE_LOCALE_APPS_EXTRA.map() callback` (L29-L32) - Function
  - `src.modules.locales.apps.listApps` (L35-L46) - Class
  - `src.modules.locales.apps.listApps.rows.filter() callback` (L45-L45) - Function
  - `src.modules.locales.apps.frontendAppIds` (L49-L52) - Class
  - `src.modules.locales.apps.frontendAppIds.filter() callback` (L51-L51) - Function
  - `src.modules.locales.apps.frontendAppIds.map() callback` (L52-L52) - Function
  - `src.modules.locales.apps.isKnownApp` (L55-L55) - Class
  - `src.modules.locales.apps.isKnownApp.some() callback` (L55-L55) - Function
- `src/modules/locales/repository.ts`
  - `src.modules.locales.repository.EntryInput` (L43-L46) - Interface
  - `src.modules.locales.repository.EntryChange` (L49-L52) - Interface
  - `src.modules.locales.repository.ImportCounts` (L55-L59) - Interface
  - `src.modules.locales.repository.countEntriesByLocale` (L125-L135) - Class
  - `src.modules.locales.repository.countEntriesByLocale.then() callback` (L135-L135) - Function
  - `src.modules.locales.repository.countEntriesByLocale.then() callback.rows.map() callback` (L135-L135) - Function
  - `src.modules.locales.repository.LocaleCascadeCounts` (L388-L393) - Interface
  - `src.modules.locales.repository.servedTags` (L460-L471) - Class
  - `src.modules.locales.repository.servedTags.then() callback` (L471-L471) - Function
  - `src.modules.locales.repository.servedTags.then() callback.filter() callback` (L471-L471) - Function
  - `src.modules.locales.repository.findServedEntityTranslations` (L477-L487) - Class
  - `src.modules.locales.repository.findServedEntityTranslations.then() callback` (L481-L486) - Function
  - `src.modules.locales.repository.resolveEntityFields` (L500-L545) - Class
  - `src.modules.locales.repository.resolveEntityFields.then() callback.locale.$in.localeCandidates.map() callback` (L514-L514) - Function
  - `src.modules.locales.repository.resolveEntityFields.then() callback.locale.$in.filter() callback` (L515-L515) - Function
  - `src.modules.locales.repository.resolveEntityFields.then() callback` (L522-L545) - Function
  - `src.modules.locales.repository.findEntityIdsByFieldMatch` (L558-L583) - Class
  - `src.modules.locales.repository.findEntityIdsByFieldMatch.then() callback.locale.$in.localeCandidates.map() callback` (L572-L572) - Function
  - `src.modules.locales.repository.findEntityIdsByFieldMatch.then() callback.locale.$in.filter() callback` (L573-L573) - Function
  - `src.modules.locales.repository.findEntityIdsByFieldMatch.then() callback.$or.fields.map() callback` (L575-L577) - Function
  - `src.modules.locales.repository.findEntityIdsByFieldMatch.then() callback` (L583-L583) - Function
  - `src.modules.locales.repository.findEntityIdsByFieldMatch.then() callback.rows.map() callback` (L583-L583) - Function
  - `src.modules.locales.repository.localeRepository` (L697-L719) - Class
  - `src.modules.locales.repository.localeRepository.save` (L707-L712) - Method
  - `src.modules.locales.repository.localeRepository.save.fencedSave() callback` (L710-L710) - Function
- `src/modules/locales/services/capabilities.ts`
  - `src.modules.locales.services.capabilities.mergeCapabilities` (L139-L165) - Class
  - `src.modules.locales.services.capabilities.mergeCapabilities.toSorted() callback` (L164-L164) - Function
  - `src.modules.locales.services.capabilities.readDynamicTier` (L172-L200) - Class
  - `src.modules.locales.services.capabilities.readDynamicTier.then() callback` (L188-L192) - Function
  - `src.modules.locales.services.capabilities.readDynamicTier.catch() callback` (L193-L200) - Function
  - `src.modules.locales.services.capabilities.listCapabilities` (L230-L251) - Class
  - `src.modules.locales.services.capabilities.listCapabilities.then() callback` (L234-L251) - Function
  - `src.modules.locales.services.capabilities.readLanguage` (L263-L272) - Class
  - `src.modules.locales.services.capabilities.readLanguage.then() callback` (L268-L272) - Function
  - `src.modules.locales.services.capabilities.readLanguage.then() callback.language` (L269-L269) - Class
  - `src.modules.locales.services.capabilities.readLanguage.then() callback.language.locales.find() callback` (L269-L269) - Function
  - `src.modules.locales.services.capabilities.describeStoredLanguage` (L280-L294) - Class
  - `src.modules.locales.services.capabilities.describeStoredLanguage.then() callback` (L284-L294) - Function
- `src/modules/locales/services/entries.ts`
  - `src.modules.locales.services.entries.findEntryInLanguage` (L46-L53) - Class
  - `src.modules.locales.services.entries.findEntryInLanguage.then() callback` (L53-L53) - Function
  - `src.modules.locales.services.entries.searchEntries` (L61-L93) - Class
  - `src.modules.locales.services.entries.searchEntries.then() callback` (L70-L93) - Function
  - `src.modules.locales.services.entries.searchEntries.then() callback.then() callback` (L89-L90) - Function
  - `src.modules.locales.services.entries.getEntry` (L158-L169) - Class
  - `src.modules.locales.services.entries.getEntry.then() callback` (L166-L167) - Function
  - `src.modules.locales.services.entries.updateEntry` (L175-L212) - Class
  - `src.modules.locales.services.entries.updateEntry.then() callback` (L185-L211) - Function
  - `src.modules.locales.services.entries.updateEntry.then() callback.then() callback` (L193-L210) - Function
  - `src.modules.locales.services.entries.removeEntry` (L220-L247) - Class
  - `src.modules.locales.services.entries.removeEntry.then() callback` (L229-L246) - Function
  - `src.modules.locales.services.entries.removeEntry.then() callback.then() callback` (L233-L245) - Function
- `src/modules/locales/services/languages.ts`
  - `src.modules.locales.services.languages.createLanguage` (L77-L116) - Class
  - `src.modules.locales.services.languages.createLanguage.then() callback` (L87-L115) - Function
  - `src.modules.locales.services.languages.createLanguage.then() callback.then() callback` (L104-L114) - Function
  - `src.modules.locales.services.languages.createLanguage.then() callback.then() callback.then() callback` (L113-L113) - Function
  - `src.modules.locales.services.languages.updateLanguage` (L126-L164) - Class
  - `src.modules.locales.services.languages.updateLanguage.then() callback` (L131-L164) - Function
  - `src.modules.locales.services.languages.updateLanguage.then() callback.then() callback` (L149-L163) - Function
  - `src.modules.locales.services.languages.updateLanguage.then() callback.then() callback.then() callback` (L162-L162) - Function
  - `src.modules.locales.services.languages.setActive` (L176-L225) - Class
  - `src.modules.locales.services.languages.setActive.then() callback` (L181-L225) - Function
  - `src.modules.locales.services.languages.setActive.then() callback.then() callback` (L207-L224) - Function
  - `src.modules.locales.services.languages.setActive.then() callback.then() callback.then() callback` (L223-L223) - Function
  - `src.modules.locales.services.languages.removeLanguage` (L246-L277) - Class
  - `src.modules.locales.services.languages.removeLanguage.then() callback` (L252-L277) - Function
  - `src.modules.locales.services.languages.removeLanguage.then() callback.then() callback` (L264-L276) - Function
  - `src.modules.locales.services.languages.removeLanguage.then() callback.then() callback.then() callback` (L273-L274) - Function
- `src/modules/locales/services/messages.ts`
  - `src.modules.locales.services.messages.readMessages` (L34-L52) - Class
  - `src.modules.locales.services.messages.readMessages.then() callback` (L41-L51) - Function
  - `src.modules.locales.services.messages.readMessages.then() callback.then() callback` (L44-L49) - Function
- `src/modules/locales/services/translations.ts`
  - `src.modules.locales.services.translations.EntityTranslationsResult` (L46-L54) - Interface
  - `src.modules.locales.services.translations.planSlot` (L120-L183) - Class
  - `src.modules.locales.services.translations.planSlot.then() callback` (L173-L182) - Function
  - `src.modules.locales.services.translations.writeForPort` (L329-L346) - Class
  - `src.modules.locales.services.translations.writeForPort.writePlan.planned.map() callback` (L339-L342) - Function
  - `src.modules.locales.services.translations.applyTranslationBatch.saved` (L384-L397) - Class
  - `src.modules.locales.services.translations.applyTranslationBatch.saved.withTransaction() callback` (L384-L397) - Function
  - `src.modules.locales.services.translations.applyTranslationBatch.metadata.upserted.map() callback` (L408-L408) - Function
  - `src.modules.locales.services.translations.applyTranslationBatch.metadata.upserted.planned.filter() callback` (L408-L408) - Function
  - `src.modules.locales.services.translations.applyTranslationBatch.metadata.deleted.map() callback` (L409-L409) - Function
  - `src.modules.locales.services.translations.applyTranslationBatch.metadata.deleted.planned.filter() callback` (L409-L409) - Function
- `src/modules/users/services/activation.ts`
  - `src.modules.users.services.activation.activate` (L40-L65) - Class
  - `src.modules.users.services.activation.activate.withClearedAccount() callback` (L44-L65) - Function
  - `src.modules.users.services.activation.activate.withClearedAccount() callback.then() callback` (L56-L64) - Function
  - `src.modules.users.services.activation.deactivate` (L76-L123) - Class
  - `src.modules.users.services.activation.deactivate.withClearedAccount() callback` (L80-L123) - Function
  - `src.modules.users.services.activation.deactivate.withClearedAccount() callback.withTransaction() callback` (L93-L102) - Function
  - `src.modules.users.services.activation.withClearedAccount() callback.withTransaction() callback.announceWithin() callback` (L96-L96) - Function
  - `src.modules.users.services.activation.deactivate.withClearedAccount() callback.withTransaction() callback.announceWithin() callback` (L97-L101) - Function
  - `src.modules.users.services.activation.deactivate.withClearedAccount() callback.then() callback` (L103-L122) - Function
- `src/modules/users/services/cleared-account.ts`
  - `src.modules.users.services.cleared-account.withClearedAccount` (L30-L42) - Class
  - `src.modules.users.services.cleared-account.withClearedAccount.then() callback` (L35-L42) - Function
  - `src.modules.users.services.cleared-account.withClearedAccount.then() callback.then() callback` (L41-L41) - Function
- `src/modules/users/services/credentials.ts`
  - `src.modules.users.services.credentials.saveAnnouncingEmail` (L102-L111) - Class
  - `src.modules.users.services.credentials.saveAnnouncingEmail.announceWithin() callback` (L106-L110) - Function
- `src/modules/users/services/own-account.ts`
  - `src.modules.users.services.own-account.softDeleteInactive` (L62-L74) - Class
  - `src.modules.users.services.own-account.softDeleteInactive.then() callback.then() callback` (L73-L73) - Function
  - `src.modules.users.services.own-account.scheduleOwnDeletion` (L106-L125) - Class
  - `src.modules.users.services.own-account.scheduleOwnDeletion.withTransaction() callback` (L116-L123) - Function
  - `src.modules.users.services.own-account.scheduleOwnDeletion.withTransaction() callback.then() callback` (L119-L122) - Function
  - `src.modules.users.services.own-account.scheduleOwnDeletion.withTransaction() callback.then() callback.then() callback` (L121-L121) - Function
- `src/modules/users/services/remove.ts`
  - `src.modules.users.services.remove.then() callback.then() callback` (L112-L112) - Function
  - `src.modules.users.services.remove.remove` (L145-L173) - Class
  - `src.modules.users.services.remove.remove.then() callback` (L161-L172) - Function
  - `src.modules.users.services.remove.announceInTransaction() callback` (L196-L199) - Function
  - `src.modules.users.services.remove.restoreById` (L230-L252) - Class
  - `src.modules.users.services.remove.restoreById.withClearedAccount() callback` (L234-L252) - Function
  - `src.modules.users.services.remove.restoreById.withClearedAccount() callback.then() callback` (L243-L251) - Function
  - `src.modules.users.services.remove.removeById` (L259-L264) - Class
  - `src.modules.users.services.remove.removeById.withClearedAccount() callback` (L264-L264) - Function
- `src/modules/users/services/role.ts`
  - `src.modules.users.services.role.heldRoleOf` (L39-L40) - Class
  - `src.modules.users.services.role.heldRoleOf.then() callback` (L40-L40) - Function
  - `src.modules.users.services.role.writeRole` (L62-L71) - Class
  - `src.modules.users.services.role.writeRole.withTransaction() callback` (L66-L71) - Function
  - `src.modules.users.services.role.writeRole.withTransaction() callback.then() callback.then() callback` (L70-L70) - Function
  - `src.modules.users.services.role.assignUserRole` (L84-L132) - Class
  - `src.modules.users.services.role.assignUserRole.then() callback` (L89-L132) - Function
  - `src.modules.users.services.role.assignUserRole.then() callback.then() callback` (L102-L131) - Function
  - `src.modules.users.services.role.assignUserRole.then() callback.then() callback.writeRole() callback` (L110-L119) - Function
  - `src.modules.users.services.role.assignUserRole.then() callback.then() callback.then() callback` (L120-L130) - Function
  - `src.modules.users.services.role.revokeUserRole` (L142-L173) - Class
  - `src.modules.users.services.role.revokeUserRole.then() callback` (L146-L173) - Function
  - `src.modules.users.services.role.revokeUserRole.then() callback.then() callback` (L156-L172) - Function
  - `src.modules.users.services.role.revokeUserRole.then() callback.then() callback.writeRole() callback` (L160-L161) - Function
  - `src.modules.users.services.role.revokeUserRole.then() callback.then() callback.then() callback` (L162-L171) - Function
- `src/modules/users/services/update.ts`
  - `src.modules.users.services.update.update` (L39-L91) - Class
  - `src.modules.users.services.update.update.then() callback` (L85-L89) - Function
  - `src.modules.users.services.update.rectifiedFields` (L103-L128) - Class
  - `src.modules.users.services.update.rectifiedFields.filter() callback` (L126-L126) - Function
  - `src.modules.users.services.update.announcing` (L138-L153) - Class
  - `src.modules.users.services.update.announcing.<function>` (L145-L153) - Function
  - `src.modules.users.services.update.announcing.<function>.then() callback` (L146-L152) - Function
  - `src.modules.users.services.update.saveInTransaction` (L167-L178) - Class
  - `src.modules.users.services.update.saveInTransaction.withTransaction() callback` (L168-L178) - Function
  - `src.modules.users.services.update.saveInTransaction.withTransaction() callback.then() callback.then() callback` (L177-L177) - Function
  - `src.modules.users.services.update.saveThenClean.then() callback.imageCleanup` (L194-L196) - Class
  - `src.modules.users.services.update.then() callback.imageCleanup.then() callback` (L195-L195) - Function
  - `src.modules.users.services.update.saveThenClean.then() callback.imageCleanup.then() callback` (L198-L198) - Function
  - `src.modules.users.services.update.applyUpdate` (L212-L231) - Class
  - `src.modules.users.services.update.applyUpdate.then() callback` (L220-L230) - Function
  - `src.modules.users.services.update.updateById` (L241-L250) - Class
  - `src.modules.users.services.update.updateById.withClearedAccount() callback` (L250-L250) - Function
- `src/modules/webhooks/services/subscriptions.ts`
  - `src.modules.webhooks.services.subscriptions.refuseUnsafeUrl` (L60-L79) - Class
  - `src.modules.webhooks.services.subscriptions.refuseUnsafeUrl.then() callback` (L62-L62) - Function
  - `src.modules.webhooks.services.subscriptions.refuseUnsafeUrl.catch() callback` (L63-L79) - Function
  - `src.modules.webhooks.services.subscriptions.create` (L246-L279) - Class
  - `src.modules.webhooks.services.subscriptions.create.then() callback` (L256-L278) - Function
  - `src.modules.webhooks.services.subscriptions.create.then() callback.then() callback` (L277-L277) - Function
  - `src.modules.webhooks.services.subscriptions.update` (L299-L353) - Class
  - `src.modules.webhooks.services.subscriptions.update.then() callback` (L306-L353) - Function
  - `src.modules.webhooks.services.subscriptions.update.then() callback.then() callback` (L343-L352) - Function
  - `src.modules.webhooks.services.subscriptions.enable` (L370-L402) - Class
  - `src.modules.webhooks.services.subscriptions.enable.then() callback` (L376-L402) - Function
  - `src.modules.webhooks.services.subscriptions.enable.then() callback.then() callback` (L393-L401) - Function
  - `src.modules.webhooks.services.subscriptions.disable` (L411-L436) - Class
  - `src.modules.webhooks.services.subscriptions.disable.then() callback` (L417-L436) - Function
  - `src.modules.webhooks.services.subscriptions.disable.then() callback.then() callback` (L427-L435) - Function

### Row-Level Permission & Translation Write Contracts
The permission and translation contract pair that a seed write must satisfy before the outbox announcement. permitsOnRows builds a CASL ability once per caller and returns a per-row predicate function that answers whether the caller may take action X on a specific row, using the shared authorization-keys file as the single source of truth. TranslationWritePlan and Translatable define the write-plan shape (which locale fields are being set, the fieldRules Zod schema for validation, and the markEdited callback that bumps the document's ETag) so that a translation write is a first-class, validated, transactional operation rather than a raw field update. The Repository interface from create-repository.ts provides the generic find/create/update surface that both the permission check and the translation plan operate against.

**Related Classes/Methods**:

- `src.kernel.ability.permitsOnRows`:224-246
- `src.kernel.translation.Translatable`:342-344
- `src.infrastructure.persistence.create-repository.Repository`:280-352

**Source Files:**

- `src/infrastructure/i18n/catalog.ts`
  - `src.infrastructure.i18n.catalog.dictionaryFilesIn` (L35-L50) - Class
  - `src.infrastructure.i18n.catalog.dictionaryFilesIn.filter() callback` (L39-L39) - Function
  - `src.infrastructure.i18n.catalog.localeCandidatesFor` (L79-L84) - Class
  - `src.infrastructure.i18n.catalog.localeCandidatesFor.filter() callback` (L82-L82) - Function
  - `src.infrastructure.i18n.catalog.loadLocaleResources` (L224-L230) - Class
  - `src.infrastructure.i18n.catalog.loadLocaleResources.map() callback` (L226-L229) - Function
- `src/infrastructure/i18n/served.ts`
  - `src.infrastructure.i18n.served.ServedLanguages` (L18-L23) - Interface
  - `src.infrastructure.i18n.served.listServedLocales.fromFiles` (L56-L56) - Class
  - `src.infrastructure.i18n.served.listServedLocales.fromFiles.filter() callback` (L56-L56) - Function
  - `src.infrastructure.i18n.served.draftLocaleFor` (L68-L71) - Class
  - `src.infrastructure.i18n.served.draftLocaleFor.find() callback` (L70-L70) - Function
- `src/infrastructure/persistence/create-repository.ts`
  - `src.infrastructure.persistence.create-repository.FindAllOptions` (L56-L67) - Interface
  - `src.infrastructure.persistence.create-repository.SearchSpec` (L77-L117) - Interface
  - `src.infrastructure.persistence.create-repository.PaginatedResult` (L256-L259) - Interface
  - `src.infrastructure.persistence.create-repository.RepositoryOptions` (L262-L271) - Interface
  - `src.infrastructure.persistence.create-repository.Repository` (L280-L352) - Interface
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
  - `src.infrastructure.persistence.create-repository.createRepository.buildWhere` (L585-L585) - Method
- `src/kernel/ability.ts`
  - `src.kernel.ability.permitsOnRows` (L224-L246) - Class
  - `src.kernel.ability.permitsOnRows.<function>` (L235-L245) - Function
  - `src.kernel.ability.permitsOnRows.<function>.actions.map() callback` (L237-L240) - Function
- `src/kernel/translation.ts`
  - `src.kernel.translation.TranslationWritePlan` (L188-L190) - Interface
  - `src.kernel.translation.Translatable` (L342-L344) - Interface
  - `src.kernel.translation.applyTranslations` (L361-L381) - Class
  - `src.kernel.translation.applyTranslations.items.map() callback` (L377-L380) - Function
- `src/modules/api-keys/services/actions.ts`
  - `src.modules.api-keys.services.actions.actionsForRows` (L22-L32) - Class
  - `src.modules.api-keys.services.actions.actionsForRows.<function>` (L31-L31) - Function
- `src/modules/api-keys/services/api-keys.ts`
  - `src.modules.api-keys.services.api-keys.notifyMinted` (L87-L126) - Class
  - `src.modules.api-keys.services.api-keys.notifyMinted.then() callback` (L90-L122) - Function
  - `src.modules.api-keys.services.api-keys.notifyMinted.catch() callback` (L123-L125) - Function
  - `src.modules.api-keys.services.api-keys.findOwnApiKeys` (L137-L149) - Class
  - `src.modules.api-keys.services.api-keys.findOwnApiKeys.readAll() callback` (L140-L147) - Function
  - `src.modules.api-keys.services.api-keys.findOwnApiKeys.readAll() callback.then() callback` (L147-L147) - Function
  - `src.modules.api-keys.services.api-keys.findOwnApiKeys.then() callback` (L149-L149) - Function
  - `src.modules.api-keys.services.api-keys.findOwnApiKeys.then() callback.rows.map() callback` (L149-L149) - Function
  - `src.modules.api-keys.services.api-keys.withStatus` (L165-L182) - Class
  - `src.modules.api-keys.services.api-keys.withStatus.rows.map() callback` (L166-L166) - Function
  - `src.modules.api-keys.services.api-keys.withStatus.then() callback` (L166-L181) - Function
  - `src.modules.api-keys.services.api-keys.withStatus.then() callback.map() callback` (L168-L171) - Function
  - `src.modules.api-keys.services.api-keys.withStatus.then() callback.map() callback.then() callback` (L171-L171) - Function
  - `src.modules.api-keys.services.api-keys.withStatus.then() callback.then() callback` (L173-L181) - Function
  - `src.modules.api-keys.services.api-keys.withStatus.then() callback.then() callback.rows.map() callback` (L176-L180) - Function
  - `src.modules.api-keys.services.api-keys.list` (L188-L198) - Class
  - `src.modules.api-keys.services.api-keys.list.then() callback` (L192-L197) - Function
  - `src.modules.api-keys.services.api-keys.list.then() callback.then() callback` (L193-L197) - Function
  - `src.modules.api-keys.services.api-keys.get` (L207-L215) - Class
  - `src.modules.api-keys.services.api-keys.get.then() callback` (L211-L215) - Function
  - `src.modules.api-keys.services.api-keys.get.then() callback.then() callback` (L214-L214) - Function
  - `src.modules.api-keys.services.api-keys.mint` (L227-L291) - Class
  - `src.modules.api-keys.services.api-keys.mint.invalid` (L244-L244) - Class
  - `src.modules.api-keys.services.api-keys.mint.invalid.body.permissions.filter() callback` (L244-L244) - Function
  - `src.modules.api-keys.services.api-keys.mint.then() callback` (L274-L290) - Function
  - `src.modules.api-keys.services.api-keys.revoke` (L301-L322) - Class
  - `src.modules.api-keys.services.api-keys.revoke.then() callback` (L305-L322) - Function
  - `src.modules.api-keys.services.api-keys.revoke.then() callback.then() callback` (L311-L321) - Function
  - `src.modules.api-keys.services.api-keys.notifyRevoked.then() callback.mail` (L341-L345) - Class
  - `src.modules.api-keys.services.api-keys.notifyRevoked.then() callback.mail.revoked.map() callback` (L344-L344) - Function
  - `src.modules.api-keys.services.api-keys.revokeAllMintedBy` (L370-L389) - Class
  - `src.modules.api-keys.services.api-keys.revokeAllMintedBy.then() callback` (L371-L389) - Function
  - `src.modules.api-keys.services.api-keys.revokeAllMintedBy.then() callback.live.map() callback` (L376-L376) - Function
  - `src.modules.api-keys.services.api-keys.revokeAllMintedBy.then() callback.then() callback` (L379-L388) - Function
- `src/modules/notes/services/actions.ts`
  - `src.modules.notes.services.actions.ActionRow` (L18-L23) - Interface
  - `src.modules.notes.services.actions.actionsForRows` (L30-L34) - Class
  - `src.modules.notes.services.actions.actionsForRows.<function>` (L33-L33) - Function
- `src/modules/notes/services/crud.ts`
  - `src.modules.notes.services.crud.translatedOne` (L128-L131) - Class
  - `src.modules.notes.services.crud.translatedOne.then() callback` (L130-L130) - Function
  - `src.modules.notes.services.crud.search` (L155-L202) - Class
  - `src.modules.notes.services.crud.search.found` (L170-L193) - Class
  - `src.modules.notes.services.crud.search.found.then() callback.$or._id.$in.ids.map() callback` (L187-L187) - Function
  - `src.modules.notes.services.crud.search.found.then() callback` (L195-L201) - Function
  - `src.modules.notes.services.crud.search.found.then() callback.items.map() callback` (L199-L199) - Function
  - `src.modules.notes.services.crud.search.found.then() callback.then() callback` (L200-L200) - Function

### Public Event Registry & Module Serialization
The registry and serialization layer that projects internal domain events into public, webhook-visible events and normalizes document shapes for persistence. PublicEventTarget is the module's declaration (keyed under publicEvents on its manifest) that a given domain event, when fired, should also be fanned out as a public integration event; toPublicEvent is a projection function that maps the domain payload to a PublicEventProjection (public event type + subscriber-facing data) or returns undefined to suppress. This decouples the webhook publisher from the owning module. applySerialization and moneyPathsOf provide the generic document-shape transforms (stripping undefined fields, normalizing money paths) that every module model composes, ensuring the outbox row's payload field carries a clean, wire-ready shape.

**Related Classes/Methods**:

- `src.kernel.registry.PublicEventTarget`:206-212
- `src.infrastructure.persistence.serialize.applySerialization`:101-153
- `src.infrastructure.persistence.money-field.moneyPathsOf`:181-189

**Source Files:**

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
  - `src.infrastructure.persistence.money-field.moneyPathsOf` (L181-L189) - Class
  - `src.infrastructure.persistence.money-field.moneyPathsOf.schema.eachPath() callback` (L183-L187) - Function
- `src/infrastructure/persistence/serialize.ts`
  - `src.infrastructure.persistence.serialize.SerializeOptions` (L25-L45) - Interface
  - `src.infrastructure.persistence.serialize.applySerialization` (L101-L153) - Class
  - `src.infrastructure.persistence.serialize.transform` (L107-L135) - Class
  - `src.infrastructure.persistence.serialize.applySerialization.transform.toString` (L111-L111) - Method
  - `src.infrastructure.persistence.serialize.applySerialization.transform` (L140-L149) - Method
- `src/kernel/registry.ts`
  - `src.kernel.registry.PublicEventTarget` (L206-L212) - Interface
- `src/modules/audit-logs/model.ts`
  - `src.modules.audit-logs.model.applyAuditLogTransform` (L231-L238) - Class
  - `src.modules.audit-logs.model.applyAuditLogTransform.after` (L234-L237) - Method
- `src/modules/audit-logs/repository.ts`
  - `src.modules.audit-logs.repository.consultationsPage` (L247-L267) - Class
  - `src.modules.audit-logs.repository.consultationsPage.then() callback` (L266-L266) - Function
- `src/modules/notes/model.ts`
  - `src.modules.notes.model.NoteDocument` (L21-L32) - Interface
  - `src.modules.notes.model.applyNoteTransform` (L73-L78) - Class
  - `src.modules.notes.model.applyNoteTransform.after` (L75-L77) - Method
- `src/modules/notes/module.ts`
  - `src.modules.notes.module.publicEvents.[NOTE_PUBLISHED].toPublicEvent` (L52-L55) - Method
- `src/modules/users/model.ts`
  - `src.modules.users.model.applyUserTransform` (L788-L803) - Class
  - `src.modules.users.model.applyUserTransform.after` (L799-L802) - Method
- `src/modules/users/module.ts`
  - `src.modules.users.module.publicEvents.[USER_ERASED].toPublicEvent` (L52-L55) - Method
  - `src.modules.users.module.publicEvents.[USER_PROFILE_CHANGED].toPublicEvent` (L58-L62) - Method
- `src/modules/webhooks/model.ts`
  - `src.modules.webhooks.model.WebhookSecretRingEntry` (L26-L30) - Interface
  - `src.modules.webhooks.model.WebhookSubscriptionDocument` (L33-L65) - Interface
  - `src.modules.webhooks.model.webhookSubscriptionSchema.eventTypes.validate.validator` (L101-L101) - Method
  - `src.modules.webhooks.model.applyWebhookSubscriptionTransform` (L168-L178) - Class
  - `src.modules.webhooks.model.applyWebhookSubscriptionTransform.after` (L170-L177) - Method
  - `src.modules.webhooks.model.applyWebhookSubscriptionTransform.after.map() callback` (L173-L173) - Function
  - `src.modules.webhooks.model.WebhookDeliveryDocument` (L199-L229) - Interface
- `src/modules/webhooks/repository.ts`
  - `src.modules.webhooks.repository.findEnabledIdsAmong` (L69-L74) - Class
  - `src.modules.webhooks.repository.findEnabledIdsAmong._id.$in.ids.map() callback` (L71-L71) - Function
  - `src.modules.webhooks.repository.findEnabledIdsAmong.then() callback` (L74-L74) - Function
  - `src.modules.webhooks.repository.findEnabledIdsAmong.then() callback.rows.map() callback` (L74-L74) - Function
  - `src.modules.webhooks.repository.recordFailure` (L95-L115) - Class
  - `src.modules.webhooks.repository.recordFailure.then() callback` (L107-L114) - Function
  - `src.modules.webhooks.repository.subjectIdsOf` (L229-L241) - Class
  - `src.modules.webhooks.repository.subjectIdsOf._id.$in.ids.map() callback` (L231-L231) - Function
  - `src.modules.webhooks.repository.subjectIdsOf.then() callback` (L235-L240) - Function
  - `src.modules.webhooks.repository.subjectIdsOf.then() callback.rows.flatMap() callback` (L237-L238) - Function
- `src/modules/webhooks/secrets.ts`
  - `src.modules.webhooks.secrets.liveRingEntries` (L85-L95) - Class
  - `src.modules.webhooks.secrets.liveRingEntries.ring.filter() callback` (L91-L93) - Function
  - `src.modules.webhooks.secrets.retiringRingSecrets` (L104-L118) - Class
  - `src.modules.webhooks.secrets.retiringRingSecrets.map() callback` (L111-L117) - Function
  - `src.modules.webhooks.secrets.retiringRingSecrets.map() callback.retiresAt.ring.findIndex() callback` (L114-L114) - Function
  - `src.modules.webhooks.secrets.activeRingSecrets` (L129-L133) - Class
  - `src.modules.webhooks.secrets.activeRingSecrets.map() callback` (L133-L133) - Function
  - `src.modules.webhooks.secrets.removeRingSecret` (L136-L139) - Class
  - `src.modules.webhooks.secrets.removeRingSecret.ring.filter() callback` (L139-L139) - Function
- `src/modules/webhooks/services/attempt.ts`
  - `src.modules.webhooks.services.attempt.announceAutoDisable` (L38-L57) - Class
  - `src.modules.webhooks.services.attempt.announceAutoDisable.then() callback` (L56-L56) - Function
  - `src.modules.webhooks.services.attempt.then() callback.then() callback` (L271-L271) - Function
- `src/modules/webhooks/services/publish.ts`
  - `src.modules.webhooks.services.publish.subscribeToTarget` (L134-L144) - Class
  - `src.modules.webhooks.services.publish.subscribeToTarget.onDomainEvent() callback` (L140-L143) - Function
- `src/modules/webhooks/services/reencrypt.ts`
  - `src.modules.webhooks.services.reencrypt.fieldsOf` (L14-L20) - Class
  - `src.modules.webhooks.services.reencrypt.fieldsOf.subscription.secrets.map() callback` (L15-L20) - Function
- `src/modules/webhooks/services/subscriptions.ts`
  - `src.modules.webhooks.services.subscriptions.SubscriptionWithMintedSecrets` (L41-L47) - Interface
  - `src.modules.webhooks.services.subscriptions.SubscriptionListFilters` (L116-L122) - Interface
  - `src.modules.webhooks.services.subscriptions.createSecret` (L446-L478) - Class
  - `src.modules.webhooks.services.subscriptions.createSecret.then() callback` (L452-L478) - Function
  - `src.modules.webhooks.services.subscriptions.createSecret.then() callback.then() callback` (L469-L477) - Function
  - `src.modules.webhooks.services.subscriptions.removeSecret` (L487-L522) - Class
  - `src.modules.webhooks.services.subscriptions.removeSecret.then() callback` (L494-L522) - Function
  - `src.modules.webhooks.services.subscriptions.removeSecret.then() callback.then() callback` (L513-L521) - Function
  - `src.modules.webhooks.services.subscriptions.remove` (L525-L543) - Class
  - `src.modules.webhooks.services.subscriptions.remove.then() callback` (L531-L543) - Function
  - `src.modules.webhooks.services.subscriptions.remove.then() callback.then() callback` (L534-L542) - Function
