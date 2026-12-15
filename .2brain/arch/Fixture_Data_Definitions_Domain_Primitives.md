---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Fixture_Data_Definitions_Domain_Primitives
---

```mermaid
graph LR
    User_Security_Credential_Operations["User Security & Credential Operations"]
    Kernel_Vocabulary_Infrastructure_Adapters["Kernel Vocabulary & Infrastructure Adapters"]
    Seed_Roster_Money_Primitive_Repository_Factory["Seed Roster, Money Primitive & Repository Factory"]
    User_Security_Credential_Operations -- "Delegates credential/avatar image persistence to the infrastructure image-writeback adapter" --> Kernel_Vocabulary_Infrastructure_Adapters
    User_Security_Credential_Operations -- "Composed via the generic repository factory for CRUD, search, pagination, and versioning" --> Seed_Roster_Money_Primitive_Repository_Factory
    Kernel_Vocabulary_Infrastructure_Adapters -- "Throws the shared PreconditionFailedError contract when edit preconditions are violated" --> Seed_Roster_Money_Primitive_Repository_Factory
```

## Details

Contains the concrete, human-authored fixture content: localeEntryFixtures (the full set of locale entries with translations), customerUsers / namedUsers (the canonical user roster with roles), PermissionSet / PresetRole / AudienceRole (the access-control vocabulary), and apportion (the money-domain primitive used to seed financial records). Also includes the reencrypt operational script and the create-repository factory that wires fixture data into Mongoose repositories. This is the data-source layer—the 'what' that gets seeded.

### User Security & Credential Operations
The operational security layer for user accounts: 2FA enrollment/swap, credential storage and verification, MFA lock policies, the reaper (session/credential expiry), personal-data-subject export, own-account self-service, and the ReencryptJob that re-encrypts stored secrets onto the newest key-ring entry.

**Related Classes/Methods**:

- `src.infrastructure.security.reencrypt.ReencryptJob`:57-68
- `src.modules.users.repository.userRepository`:206-1114

**Source Files:**

- `src/infrastructure/security/reencrypt.ts`
  - `src.infrastructure.security.reencrypt.ReencryptJob` (L57-L68) - Interface
  - `src.infrastructure.security.reencrypt.reencryptOf` (L82-L85) - Class
  - `src.infrastructure.security.reencrypt.reencryptOf.<function>` (L84-L85) - Function
  - `src.infrastructure.security.reencrypt.planPage` (L166-L178) - Class
  - `src.infrastructure.security.reencrypt.planPage.page.flatMap() callback` (L173-L176) - Function
  - `src.infrastructure.security.reencrypt.planPage.page.flatMap() callback.map() callback` (L176-L176) - Function
  - `src.infrastructure.security.reencrypt.planPage.filter() callback` (L178-L178) - Function
  - `src.infrastructure.security.reencrypt.reencryptCollection` (L188-L219) - Class
  - `src.infrastructure.security.reencrypt.reencryptCollection.then() callback` (L206-L218) - Function
  - `src.infrastructure.security.reencrypt.reencryptCollection.then() callback.apply.then() callback` (L212-L217) - Function
- `src/modules/users/repository.ts`
  - `src.modules.users.repository.MfaLockPolicy` (L65-L72) - Interface
  - `src.modules.users.repository.StoredTwoFactorOutcome` (L75-L79) - Interface
  - `src.modules.users.repository.stampDaily` (L129-L143) - Class
  - `src.modules.users.repository.stampDaily.then() callback` (L143-L143) - Function
  - `src.modules.users.repository.clearedCode` (L198-L199) - Class
  - `src.modules.users.repository.clearedCode.DELIVERED_CODE_FIELDS.map() callback` (L199-L199) - Function
  - `src.modules.users.repository.userRepository` (L206-L1114) - Class
  - `src.modules.users.repository.userRepository.updateMany` (L314-L315) - Method
  - `src.modules.users.repository.userRepository.findByIdWithCredentials` (L320-L325) - Method
  - `src.modules.users.repository.userRepository.findOneWithCredentials` (L330-L331) - Method
  - `src.modules.users.repository.userRepository.findByIdWithPendingEmail` (L338-L338) - Method
  - `src.modules.users.repository.userRepository.findByIdWithEmailsInFlight` (L346-L351) - Method
  - `src.modules.users.repository.userRepository.emailOrPendingEmailTaken` (L364-L371) - Method
  - `src.modules.users.repository.userRepository.emailOrPendingEmailTaken.then() callback` (L371-L371) - Function
  - `src.modules.users.repository.userRepository.emailTaken` (L379-L383) - Method
  - `src.modules.users.repository.userRepository.emailTaken.then() callback` (L383-L383) - Function
  - `src.modules.users.repository.userRepository.findStaffContacts` (L391-L399) - Method
  - `src.modules.users.repository.userRepository.findStaffContacts._id.$in.ids.map() callback` (L394-L394) - Function
  - `src.modules.users.repository.userRepository.findAuthenticatableById` (L409-L414) - Method
  - `src.modules.users.repository.userRepository.findForSignInByEmail` (L423-L428) - Method
  - `src.modules.users.repository.userRepository.findForSignInByOAuthIdentity` (L435-L444) - Method
  - `src.modules.users.repository.userRepository.clearLapsedPreviousEmail` (L456-L467) - Method
  - `src.modules.users.repository.userRepository.clearLapsedPreviousEmail._id.$nin.keepUserIds.map() callback` (L461-L461) - Function
  - `src.modules.users.repository.userRepository.clearLapsedPreviousEmail.then() callback` (L467-L467) - Function
  - `src.modules.users.repository.userRepository.linkOAuthAccount` (L479-L491) - Method
  - `src.modules.users.repository.userRepository.linkOAuthAccount.then() callback` (L491-L491) - Function
  - `src.modules.users.repository.userRepository.unlinkOAuthAccount` (L501-L509) - Method
  - `src.modules.users.repository.userRepository.unlinkOAuthAccount.then() callback` (L509-L509) - Function
  - `src.modules.users.repository.userRepository.reserveMfaAttempt` (L528-L610) - Method
  - `src.modules.users.repository.userRepository.reserveMfaAttempt.then() callback` (L605-L608) - Function
  - `src.modules.users.repository.userRepository.resetMfaAttempts` (L616-L631) - Method
  - `src.modules.users.repository.userRepository.resetMfaAttempts.then() callback` (L631-L631) - Function
  - `src.modules.users.repository.userRepository.countFactorMiss` (L640-L649) - Method
  - `src.modules.users.repository.userRepository.countFactorMiss.then() callback` (L649-L649) - Function
  - `src.modules.users.repository.userRepository.bumpSessionEpoch` (L656-L668) - Method
  - `src.modules.users.repository.userRepository.bumpSessionEpoch.then() callback` (L668-L668) - Function
  - `src.modules.users.repository.userRepository.claimTotpStep` (L680-L696) - Method
  - `src.modules.users.repository.userRepository.claimTotpStep.then() callback` (L696-L696) - Function
  - `src.modules.users.repository.userRepository.spendBackupCode` (L708-L716) - Method
  - `src.modules.users.repository.userRepository.spendBackupCode.then() callback` (L716-L716) - Function
  - `src.modules.users.repository.userRepository.spendDeliveredCode` (L730-L745) - Method
  - `src.modules.users.repository.userRepository.spendDeliveredCode.codeSlotFilter() callback` (L733-L740) - Function
  - `src.modules.users.repository.userRepository.spendDeliveredCode.then() callback` (L745-L745) - Function
  - `src.modules.users.repository.userRepository.recordDeliveredMiss` (L757-L783) - Method
  - `src.modules.users.repository.userRepository.recordDeliveredMiss.codeSlotFilter() callback` (L760-L766) - Function
  - `src.modules.users.repository.recordDeliveredMiss.then() callback` (L771-L781) - Function
  - `src.modules.users.repository.userRepository.recordDeliveredMiss.then() callback.codeSlotFilter() callback` (L774-L777) - Function
  - `src.modules.users.repository.userRepository.recordDeliveredMiss.then() callback` (L783-L783) - Function
  - `src.modules.users.repository.userRepository.armReauthCode` (L793-L801) - Method
  - `src.modules.users.repository.userRepository.armReauthCode.then() callback` (L801-L801) - Function
  - `src.modules.users.repository.userRepository.writeTwoFactor` (L816-L826) - Method
  - `src.modules.users.repository.userRepository.setPendingAuthenticator` (L837-L849) - Method
  - `src.modules.users.repository.userRepository.setPendingAuthenticator.then() callback` (L849-L849) - Function
  - `src.modules.users.repository.userRepository.swapAuthenticator` (L862-L894) - Method
  - `src.modules.users.repository.userRepository.touchLastActive` (L912-L912) - Method
  - `src.modules.users.repository.userRepository.touchApiKeyUse` (L921-L921) - Method
  - `src.modules.users.repository.userRepository.markInactivityMinimised` (L930-L938) - Method
  - `src.modules.users.repository.userRepository.markInactivityMinimised.then() callback` (L938-L938) - Function
  - `src.modules.users.repository.userRepository.markInactivityWarned` (L948-L956) - Method
  - `src.modules.users.repository.userRepository.markInactivityWarned.then() callback` (L956-L956) - Function
  - `src.modules.users.repository.userRepository.saveWithoutEdit` (L965-L970) - Method
  - `src.modules.users.repository.userRepository.saveWithoutEdit.fencedSave() callback` (L970-L970) - Function
  - `src.modules.users.repository.userRepository.findInactiveUnminimised` (L979-L995) - Method
  - `src.modules.users.repository.userRepository.findInactiveUnwarned` (L1001-L1007) - Method
  - `src.modules.users.repository.userRepository.findWarnedStillInactive` (L1014-L1021) - Method
  - `src.modules.users.repository.userRepository.findReaperSoftDeletedPastGrace` (L1024-L1035) - Method
  - `src.modules.users.repository.userRepository.findScheduledDeletionsDue` (L1038-L1039) - Method
  - `src.modules.users.repository.userRepository.restoreScheduledDeletion` (L1050-L1059) - Method
  - `src.modules.users.repository.userRepository.restoreScheduledDeletion.then() callback` (L1059-L1059) - Function
  - `src.modules.users.repository.userRepository.setOwnerDeletionState` (L1071-L1093) - Method
  - `src.modules.users.repository.userRepository.setOwnerDeletionState.then() callback` (L1093-L1093) - Function
  - `src.modules.users.repository.userRepository.claimScheduledErasure` (L1105-L1113) - Method
  - `src.modules.users.repository.userRepository.claimScheduledErasure.then() callback` (L1113-L1113) - Function
- `src/modules/users/services/credentials.ts`
  - `src.modules.users.services.credentials.announceWithin() callback` (L105-L105) - Function
  - `src.modules.users.services.credentials.persistTwoFactorWrite` (L231-L238) - Class
  - `src.modules.users.services.credentials.persistTwoFactorWrite.then() callback` (L235-L238) - Function
  - `src.modules.users.services.credentials.writeTwoFactorOutcome` (L251-L269) - Class
  - `src.modules.users.services.credentials.writeTwoFactorOutcome.then() callback` (L264-L268) - Function
  - `src.modules.users.services.credentials.setPendingAuthenticator` (L280-L287) - Class
  - `src.modules.users.services.credentials.setPendingAuthenticator.then() callback` (L285-L287) - Function
  - `src.modules.users.services.credentials.swapAuthenticator` (L299-L311) - Class
  - `src.modules.users.services.credentials.swapAuthenticator.then() callback` (L303-L311) - Function
  - `src.modules.users.services.credentials.persistTwoFactorMethods` (L331-L334) - Class
  - `src.modules.users.services.credentials.persistTwoFactorMethods.then() callback` (L334-L334) - Function
  - `src.modules.users.services.credentials.armReauthCode` (L343-L351) - Class
  - `src.modules.users.services.credentials.armReauthCode.then() callback` (L347-L350) - Function
  - `src.modules.users.services.credentials.spendDeliveredCode` (L379-L389) - Class
  - `src.modules.users.services.credentials.spendDeliveredCode.then() callback` (L386-L389) - Function
  - `src.modules.users.services.credentials.spendBackupCode` (L445-L454) - Class
  - `src.modules.users.services.credentials.spendBackupCode.then() callback` (L446-L454) - Function
  - `src.modules.users.services.credentials.spendBackupCode.then() callback.user.twoFactorBackupCodes.filter() callback` (L449-L449) - Function
- `src/modules/users/services/own-account.ts`
  - `src.modules.users.services.own-account.eraseAgain` (L198-L213) - Class
  - `src.modules.users.services.own-account.eraseAgain.then() callback` (L204-L212) - Function
  - `src.modules.users.services.own-account.eraseAgain.then() callback.then() callback` (L207-L210) - Function
  - `src.modules.users.services.own-account.eraseAgain.then() callback.then() callback.then() callback` (L208-L210) - Function
  - `src.modules.users.services.own-account.restoreDeletionState` (L225-L245) - Class
  - `src.modules.users.services.own-account.restoreDeletionState.then() callback` (L231-L244) - Function
  - `src.modules.users.services.own-account.restoreDeletionState.then() callback.then() callback` (L233-L243) - Function
- `src/modules/users/services/personal-data-subject.ts`
  - `src.modules.users.services.personal-data-subject.erasureSubjectOf` (L41-L50) - Class
  - `src.modules.users.services.personal-data-subject.erasureSubjectOf.then() callback` (L46-L50) - Function
  - `src.modules.users.services.personal-data-subject.addressesOf` (L58-L64) - Class
  - `src.modules.users.services.personal-data-subject.addressesOf.filter() callback` (L61-L61) - Function
  - `src.modules.users.services.personal-data-subject.addressesOf.map() callback` (L62-L62) - Function
- `src/modules/users/services/read.ts`
  - `src.modules.users.services.read.StaffContact` (L39-L43) - Interface
  - `src.modules.users.services.read.staffContacts` (L52-L61) - Class
  - `src.modules.users.services.read.staffContacts.then() callback` (L55-L60) - Function
  - `src.modules.users.services.read.staffContacts.then() callback.users.map() callback` (L56-L60) - Function
  - `src.modules.users.services.read.toUserContract` (L72-L86) - Class
  - `src.modules.users.services.read.toUserContract.then() callback` (L75-L85) - Function
  - `src.modules.users.services.read.toUserListItems` (L97-L120) - Class
  - `src.modules.users.services.read.toUserListItems.then() callback` (L106-L118) - Function
  - `src.modules.users.services.read.toUserListItems.then() callback.rows.map() callback` (L107-L117) - Function
- `src/modules/users/services/reaper.ts`
  - `src.modules.users.services.reaper.minimiseInactiveBefore` (L69-L84) - Class
  - `src.modules.users.services.reaper.minimiseInactiveBefore.then() callback` (L72-L84) - Function
  - `src.modules.users.services.reaper.minimiseInactiveBefore.then() callback.catch() callback` (L75-L82) - Function
- `src/modules/users/services/reencrypt.ts`
  - `src.modules.users.services.reencrypt.reencryptUserPhones` (L19-L37) - Class
  - `src.modules.users.services.reencrypt.reencryptUserPhones.fieldsOf` (L24-L34) - Method
  - `src.modules.users.services.reencrypt.TwoFactorSecretRing` (L46-L49) - Interface
  - `src.modules.users.services.reencrypt.reencryptTwoFactorSecrets` (L58-L96) - Class
  - `src.modules.users.services.reencrypt.reencryptTwoFactorSecrets.fieldsOf` (L70-L93) - Method
  - `src.modules.users.services.reencrypt.reencryptTwoFactorSecrets.fieldsOf.user.twoFactorMethods.flatMap() callback` (L71-L81) - Function
- `src/modules/users/two-factor-write.ts`
  - `src.modules.users.two-factor-write.EntryChange` (L38-L45) - Interface
  - `src.modules.users.two-factor-write.TwoFactorWrite` (L50-L65) - Interface
  - `src.modules.users.two-factor-write.MintedBackupCodes` (L68-L73) - Interface
  - `src.modules.users.two-factor-write.TwoFactorWriteOutcome` (L76-L83) - Interface
  - `src.modules.users.two-factor-write.TwoFactorWriteOptions` (L86-L93) - Interface
  - `src.modules.users.two-factor-write.modifiedFieldsOf` (L120-L124) - Class
  - `src.modules.users.two-factor-write.modifiedFieldsOf.ENTRY_FIELDS.filter() callback` (L123-L123) - Function
  - `src.modules.users.two-factor-write.added` (L201-L203) - Class
  - `src.modules.users.two-factor-write.planTwoFactorWrite.added.entries.filter() callback` (L202-L202) - Function
  - `src.modules.users.two-factor-write.planTwoFactorWrite.added.map() callback` (L203-L203) - Function
  - `src.modules.users.two-factor-write.changed` (L204-L206) - Class
  - `src.modules.users.two-factor-write.planTwoFactorWrite.changed.entries.flatMap() callback` (L205-L205) - Function
  - `src.modules.users.two-factor-write.planTwoFactorWrite.changed.filter() callback` (L206-L206) - Function
  - `src.modules.users.two-factor-write.AuthenticatorSwap` (L441-L448) - Interface

### Kernel Vocabulary & Infrastructure Adapters
The shared, module-agnostic vocabulary and thin infrastructure adapters: access-control types (PermissionSet, PresetRole, AudienceRole), the HTTP response normalization layer (ProblemDetails, normalizeErrors), the translatable-columns persistence helper, the image-writeback adapter, the frontend-link path filler, the registry (SitemapSource), and the query builder.

**Related Classes/Methods**:

- `src.infrastructure.http.response.normalizeErrors`:237-269
- `src.infrastructure.persistence.translatable-columns.TranslatableColumns`:16-39

**Source Files:**

- `src/infrastructure/http/frontend-link.ts`
  - `src.infrastructure.http.frontend-link.fillPath` (L61-L67) - Class
  - `src.infrastructure.http.frontend-link.fillPath.path.replaceAll(`{${name}}`) callback` (L65-L65) - Function
- `src/infrastructure/http/response.ts`
  - `src.infrastructure.http.response.ResponseErrorItem` (L43-L55) - Interface
  - `src.infrastructure.http.response.normalizeErrors` (L237-L269) - Class
  - `src.infrastructure.http.response.normalizeErrors.inputErrors.map() callback` (L248-L268) - Function
  - `src.infrastructure.http.response.ProblemDetails` (L359-L372) - Interface
- `src/infrastructure/persistence/image-writeback.ts`
  - `src.infrastructure.persistence.image-writeback.imageWritebackFor` (L26-L49) - Class
  - `src.infrastructure.persistence.image-writeback.imageWritebackFor.<function>` (L28-L49) - Function
  - `src.infrastructure.persistence.image-writeback.imageWritebackFor.<function>.then() callback` (L39-L48) - Function
  - `src.infrastructure.persistence.image-writeback.imageWritebackFor.<function>.then() callback.then() callback` (L48-L48) - Function
- `src/infrastructure/persistence/translatable-columns.ts`
  - `src.infrastructure.persistence.translatable-columns.TranslatableColumns` (L16-L39) - Interface
  - `src.infrastructure.persistence.translatable-columns.translatableColumnsOf` (L46-L100) - Class
  - `src.infrastructure.persistence.translatable-columns.translatableColumnsOf.revisionOf` (L50-L61) - Method
  - `src.infrastructure.persistence.translatable-columns.translatableColumnsOf.sourceOf` (L63-L82) - Method
  - `src.infrastructure.persistence.translatable-columns.translatableColumnsOf.sourceOf.fields.flatMap() callback` (L77-L80) - Function
  - `src.infrastructure.persistence.translatable-columns.translatableColumnsOf.markEdited` (L84-L99) - Method
  - `src.infrastructure.persistence.translatable-columns.translatableColumnsOf.markEdited.then() callback` (L94-L98) - Function
- `src/kernel/access/query.ts`
  - `src.kernel.access.query.toStorage` (L80-L105) - Class
  - `src.kernel.access.query.toStorage.query.map() callback` (L82-L82) - Function
  - `src.kernel.access.query.collapse` (L125-L138) - Class
  - `src.kernel.access.query.collapse.branches.some() callback` (L132-L132) - Function
- `src/kernel/permissions.ts`
  - `src.kernel.permissions.PermissionSet` (L154-L160) - Interface
  - `src.kernel.permissions.PresetRole` (L172-L186) - Interface
  - `src.kernel.permissions.AudienceRole` (L210-L216) - Interface
  - `src.kernel.permissions.rolesDocumentSchema.audience.AUDIENCE_NAMES.map() callback` (L262-L262) - Function
  - `src.kernel.permissions.holdsEveryDeclaredRule` (L695-L706) - Class
  - `src.kernel.permissions.holdsEveryDeclaredRule.declared.every() callback` (L705-L705) - Function
- `src/kernel/registry.ts`
  - `src.kernel.registry.SitemapSource` (L232-L242) - Interface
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
  - `src.modules.notes.services.crud.create` (L83-L107) - Class
  - `src.modules.notes.services.crud.create.then() callback` (L97-L106) - Function
  - `src.modules.notes.services.crud.publishedById` (L116-L119) - Class
  - `src.modules.notes.services.crud.publishedById.then() callback` (L119-L119) - Function
  - `src.modules.notes.services.crud.getById` (L142-L146) - Class
  - `src.modules.notes.services.crud.getById.then() callback` (L145-L145) - Function
  - `src.modules.notes.services.crud.found.then() callback` (L179-L192) - Function
  - `src.modules.notes.services.crud.applyUpdate` (L213-L238) - Class
  - `src.modules.notes.services.crud.applyUpdate.then() callback` (L228-L237) - Function
  - `src.modules.notes.services.crud.updateById` (L251-L264) - Class
  - `src.modules.notes.services.crud.updateById.then() callback` (L259-L263) - Function
  - `src.modules.notes.services.crud.removeById` (L302-L310) - Class
  - `src.modules.notes.services.crud.removeById.then() callback` (L306-L310) - Function
- `src/modules/notes/services/personal-data.ts`
  - `src.modules.notes.services.personal-data.titlesInOtherLanguages` (L33-L56) - Class
  - `src.modules.notes.services.personal-data.titlesInOtherLanguages.tags` (L36-L38) - Class
  - `src.modules.notes.services.personal-data.titlesInOtherLanguages.tags.filter() callback` (L37-L37) - Function
  - `src.modules.notes.services.personal-data.titlesInOtherLanguages.tags.map() callback` (L39-L39) - Function
  - `src.modules.notes.services.personal-data.titlesInOtherLanguages.then() callback` (L40-L54) - Function
  - `src.modules.notes.services.personal-data.collectPersonalData` (L64-L85) - Class
  - `src.modules.notes.services.personal-data.collectPersonalData.readAll() callback` (L68-L83) - Function
  - `src.modules.notes.services.personal-data.collectPersonalData.readAll() callback.then() callback` (L78-L83) - Function
  - `src.modules.notes.services.personal-data.collectPersonalData.readAll() callback.then() callback.notes.map() callback` (L80-L80) - Function
  - `src.modules.notes.services.personal-data.collectPersonalData.readAll() callback.then() callback.then() callback` (L80-L81) - Function
  - `src.modules.notes.services.personal-data.collectPersonalData.readAll() callback.then() callback.then() callback.notes.map() callback` (L81-L81) - Function
- `src/modules/notes/services/transition.ts`
  - `src.modules.notes.services.transition.writeMove` (L92-L119) - Class
  - `src.modules.notes.services.transition.announceInTransaction() callback` (L105-L105) - Function
  - `src.modules.notes.services.transition.writeMove.announceInTransaction() callback` (L106-L114) - Function
  - `src.modules.notes.services.transition.writeMove.then() callback` (L115-L118) - Function
  - `src.modules.notes.services.transition.applyEvent` (L134-L158) - Class
  - `src.modules.notes.services.transition.applyEvent.then() callback` (L141-L158) - Function
  - `src.modules.notes.services.transition.applyEvent.then() callback.then() callback` (L147-L157) - Function
- `src/modules/notes/sitemap.ts`
  - `src.modules.notes.sitemap.notesSitemapSource` (L17-L26) - Class
  - `src.modules.notes.sitemap.notesSitemapSource.page` (L19-L25) - Method
  - `src.modules.notes.sitemap.notesSitemapSource.page.then() callback` (L20-L24) - Function
  - `src.modules.notes.sitemap.notesSitemapSource.page.then() callback.rows.map() callback` (L21-L24) - Function

### Seed Roster, Money Primitive & Repository Factory
The concrete, human-authored data-source layer: localeEntryFixtures (translated locale entries), customerUsers/namedUsers (canonical user roster with roles and 2FA state), the apportion money-domain primitive (pro-rata split guaranteeing exact sum), the reencrypt operational script, and the createRepository factory that wires fixture data into Mongoose repositories with search, pagination, and versioning.

**Related Classes/Methods**:

- `scenarios.locales.localeEntryFixtures`:154-162
- `scenarios.users.customerUsers`:185-200
- `scenarios.users.namedUsers`
- `src.domain-primitives.money.apportion`:268-283
- `src.infrastructure.persistence.create-repository.createRepository`:405-587

**Source Files:**

- `scenarios/locales.ts`
  - `scenarios.locales.localeEntryFixtures.LOCALE_ENTRIES.map() callback` (L154-L161) - Function
  - `scenarios.locales.localeEntryFixtures` (L154-L162) - Class
- `scenarios/users.ts`
  - `scenarios.users.namedUsers` (L145-L145) - Class
  - `scenarios.users.namedUsers.PERSONA_NAMES.map() callback` (L145-L145) - Function
  - `scenarios.users.customerUsers.CUSTOMER_NAMES.map() callback` (L185-L199) - Function
  - `scenarios.users.customerUsers` (L185-L200) - Class
- `scripts/ops/reencrypt.ts`
  - `scripts.ops.reencrypt.runAll` (L48-L55) - Class
  - `scripts.ops.reencrypt.runAll.then() callback` (L54-L54) - Function
- `src/domain-primitives/money.ts`
  - `src.domain-primitives.money.apportion` (L268-L283) - Class
  - `src.domain-primitives.money.apportion.weights.map() callback` (L270-L270) - Function
  - `src.domain-primitives.money.apportion.shares` (L272-L272) - Class
  - `src.domain-primitives.money.apportion.shares.weights.map() callback` (L272-L272) - Function
- `src/infrastructure/config/fields.ts`
  - `src.infrastructure.config.fields.versionedKeyRing` (L570-L574) - Class
  - `src.infrastructure.config.fields.versionedKeyRing.transform() callback` (L572-L572) - Function
- `src/infrastructure/persistence/create-repository.ts`
  - `src.infrastructure.persistence.create-repository.buildWhere.ids` (L189-L191) - Class
  - `src.infrastructure.persistence.create-repository.buildWhere.ids.value.filter() callback` (L190-L190) - Function
  - `src.infrastructure.persistence.create-repository.buildWhere.ids.map() callback` (L191-L191) - Function
  - `src.infrastructure.persistence.create-repository.createRepository` (L405-L587) - Function
- `src/infrastructure/persistence/job-store.ts`
  - `src.infrastructure.persistence.job-store.deleteJobsMentioning.addresses` (L267-L267) - Class
  - `src.infrastructure.persistence.job-store.deleteJobsMentioning.addresses.emails.map() callback` (L267-L267) - Function
- `src/infrastructure/persistence/money-field.ts`
  - `src.infrastructure.persistence.money-field.MoneyPathOptions` (L82-L89) - Interface
  - `src.infrastructure.persistence.money-field.isWritableAmount` (L95-L101) - Class
  - `src.infrastructure.persistence.money-field.isWritableAmount.<function>` (L97-L101) - Function
  - `src.infrastructure.persistence.money-field.moneyPath.validate.message` (L123-L124) - Method
  - `src.infrastructure.persistence.money-field.moneyPlugin` (L139-L151) - Class
  - `src.infrastructure.persistence.money-field.moneyPlugin.reviveLean` (L147-L149) - Function
  - `src.infrastructure.persistence.money-field.WalkableSchemaType` (L154-L157) - Interface
- `src/infrastructure/persistence/search.ts`
  - `src.infrastructure.persistence.search.readAll.collectFrom` (L104-L108) - Class
  - `src.infrastructure.persistence.search.readAll.collectFrom.then() callback` (L105-L108) - Function
  - `src.infrastructure.persistence.search.addTextFilter` (L156-L166) - Class
  - `src.infrastructure.persistence.search.addTextFilter.fields.map() callback` (L163-L165) - Function
  - `src.infrastructure.persistence.search.sortCollation` (L236-L248) - Class
  - `src.infrastructure.persistence.search.sortCollation.some() callback` (L247-L247) - Function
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
- `src/infrastructure/security/versioned-secret.ts`
  - `src.infrastructure.security.versioned-secret.parseVersionedKeyRing` (L44-L51) - Class
  - `src.infrastructure.security.versioned-secret.parseVersionedKeyRing.filter() callback` (L47-L47) - Function
  - `src.infrastructure.security.versioned-secret.parseVersionedKeyRing.map() callback` (L48-L51) - Function
- `src/modules/locales/repository.ts`
  - `src.modules.locales.repository.bumpRevision` (L181-L193) - Class
  - `src.modules.locales.repository.bumpRevision.then() callback` (L193-L193) - Function
  - `src.modules.locales.repository.fenceRevision` (L205-L216) - Class
  - `src.modules.locales.repository.fenceRevision.then() callback` (L213-L215) - Function
  - `src.modules.locales.repository.valuesByKey` (L222-L233) - Class
  - `src.modules.locales.repository.valuesByKey.then() callback` (L233-L233) - Function
  - `src.modules.locales.repository.valuesByKey.then() callback.rows.map() callback` (L233-L233) - Function
  - `src.modules.locales.repository.currentRevision` (L239-L246) - Class
  - `src.modules.locales.repository.currentRevision.then() callback` (L246-L246) - Function
  - `src.modules.locales.repository.createEntry` (L249-L260) - Class
  - `src.modules.locales.repository.createEntry.withTransaction() callback` (L254-L259) - Function
  - `src.modules.locales.repository.createEntry.withTransaction() callback.then() callback` (L257-L258) - Function
  - `src.modules.locales.repository.createEntry.withTransaction() callback.then() callback.then() callback` (L258-L258) - Function
  - `src.modules.locales.repository.saveEntryValue` (L268-L295) - Class
  - `src.modules.locales.repository.saveEntryValue.then() callback` (L273-L273) - Function
  - `src.modules.locales.repository.saveEntryValue.withTransaction() callback` (L275-L293) - Function
  - `src.modules.locales.repository.saveEntryValue.withTransaction() callback.then() callback` (L287-L293) - Function
  - `src.modules.locales.repository.saveEntryValue.withTransaction() callback.then() callback.then() callback` (L289-L292) - Function
  - `src.modules.locales.repository.removeEntry` (L298-L301) - Class
  - `src.modules.locales.repository.removeEntry.withTransaction() callback` (L299-L300) - Function
  - `src.modules.locales.repository.removeEntry.withTransaction() callback.then() callback` (L300-L300) - Function
  - `src.modules.locales.repository.importEntries` (L319-L385) - Class
  - `src.modules.locales.repository.importEntries.withTransaction() callback` (L325-L385) - Function
  - `src.modules.locales.repository.resolveEntityFields.then() callback.leastSpecificFirst` (L530-L532) - Class
  - `src.modules.locales.repository.resolveEntityFields.then() callback.leastSpecificFirst.localeCandidates.map() callback` (L531-L531) - Function
