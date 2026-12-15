---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Seed_Orchestration_Repository
---

```mermaid
graph LR
    Domain_Primitives_Account_Service_Layer["Domain Primitives & Account Service Layer"]
    Account_Security_Rate_Limiting_Governance["Account Security & Rate-Limiting Governance"]
    Wave_Based_Seed_Execution_Idempotent_Write_Engine["Wave-Based Seed Execution & Idempotent Write Engine"]
    Account_Security_Rate_Limiting_Governance -- "Depends on lifecycle state machine and token primitives for credential operations" --> Domain_Primitives_Account_Service_Layer
    Wave_Based_Seed_Execution_Idempotent_Write_Engine -- "Bootstraps tenant and membership state via access service factories" --> Domain_Primitives_Account_Service_Layer
```

## Details

The execution engine that coordinates the entire seeding pipeline. SeedRepository is the central interface; insertIfAbsent is the idempotent write primitive that guarantees re-runs are no-ops. Individual seed functions (seedAccessModel, seedBlank, seedNoteCollection, seedUsersCollection, seedNamedUsersCollection) each own one collection's seeding logic, and baselineModuleFixtures / asWaveEntries / ModuleFixtureEntry define the wave-based ordering that ensures referential integrity. furnished.scenario.ts is the top-level entry point that composes all waves into a single deterministic sequence. This is the orchestration layer—the rightmost node that triggers the actual database writes.

### Domain Primitives & Account Service Layer
Provides the foundational domain vocabulary and account-module service logic that the seed pipeline depends on. The defineLifecycle state machine (a pure event-table primitive) encodes every legal status transition for domain entities and is the single source of truth for allows, canTransition, reachableFrom, and eventsFrom queries used by services and the seed's fixture validation. The HTTP response serialization layer (successResponse, createdResponse, validationErrors) defines the wire contract that seeded fixtures must satisfy. The account service layer (roles, caller context, account-deletion, deletion-sign-in, reauth/export emails) encapsulates the business rules the seed must mirror when creating membership rows and account states. This group is the leftmost dependency in the seed flow: every seed function calls into these services to bootstrap tenants, assign roles, and produce the email artifacts that the mail-outbox adapter later renders.

**Related Classes/Methods**:

- `src.domain-primitives.lifecycle.defineLifecycle`:65-114
- `src.domain-primitives.lifecycle.Lifecycle`:36-55
- `src.infrastructure.http.response.validationErrors`:520-526
- `src.modules.account.emails.exportReadyEmail`:566-579
- `src.modules.account.emails.reauthCodeEmail`:236-253

**Source Files:**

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
- `src/infrastructure/http/response.ts`
  - `src.infrastructure.http.response.validationErrors` (L520-L526) - Class
  - `src.infrastructure.http.response.validationErrors.error.issues.map() callback` (L521-L526) - Function
- `src/modules/account/emails.ts`
  - `src.modules.account.emails.setupRequestEmail` (L178-L195) - Class
  - `src.modules.account.emails.setupRequestEmail.body` (L183-L193) - Method
  - `src.modules.account.emails.reauthCodeEmail` (L236-L253) - Class
  - `src.modules.account.emails.reauthCodeEmail.body` (L246-L251) - Method
  - `src.modules.account.emails.resetConfirmEmail` (L382-L408) - Class
  - `src.modules.account.emails.resetConfirmEmail.body` (L391-L405) - Method
  - `src.modules.account.emails.resetConfirmEmail.body.providers.providers.providers.map() callback` (L399-L399) - Function
  - `src.modules.account.emails.exportReadyEmail` (L566-L579) - Class
  - `src.modules.account.emails.exportReadyEmail.body` (L571-L577) - Method
- `src/modules/account/repository.ts`
  - `src.modules.account.repository.deleteById` (L89-L93) - Class
  - `src.modules.account.repository.deleteById.then() callback` (L93-L93) - Function
  - `src.modules.account.repository.removeSessionFamily` (L275-L279) - Class
  - `src.modules.account.repository.removeSessionFamily.then() callback` (L279-L279) - Function
  - `src.modules.account.repository.removeSessionFamilyExcept` (L288-L300) - Class
  - `src.modules.account.repository.removeSessionFamilyExcept.then() callback` (L300-L300) - Function
  - `src.modules.account.repository.FamilyActivity` (L303-L310) - Interface
  - `src.modules.account.repository.removeSessionFamilyByHash` (L424-L427) - Class
  - `src.modules.account.repository.removeSessionFamilyByHash.then() callback` (L425-L426) - Function
  - `src.modules.account.repository.NewVerificationToken` (L479-L486) - Interface
  - `src.modules.account.repository.lastVerificationTokenSentAt` (L597-L606) - Class
  - `src.modules.account.repository.lastVerificationTokenSentAt.then() callback` (L606-L606) - Function
  - `src.modules.account.repository.upsertErasureLedgerRow` (L670-L723) - Class
  - `src.modules.account.repository.upsertErasureLedgerRow.catch() callback` (L718-L721) - Function
  - `src.modules.account.repository.upsertErasureLedgerRow.then() callback` (L722-L722) - Function
- `src/modules/account/roles.ts`
  - `src.modules.account.roles.isUnrestrictedCaller` (L16-L19) - Class
  - `src.modules.account.roles.isUnrestrictedCaller.then() callback` (L19-L19) - Function
- `src/modules/account/services/account-deletion.ts`
  - `src.modules.account.services.account-deletion.restoreWrites` (L127-L134) - Class
  - `src.modules.account.services.account-deletion.restoreWrites.<function>` (L129-L134) - Function
  - `src.modules.account.services.account-deletion.restoreWrites.<function>.then() callback` (L132-L133) - Function
  - `src.modules.account.services.account-deletion.restoreWrites.<function>.then() callback.then() callback` (L133-L133) - Function
  - `src.modules.account.services.account-deletion.finishRestore` (L144-L151) - Class
  - `src.modules.account.services.account-deletion.finishRestore.then() callback` (L149-L151) - Function
  - `src.modules.account.services.account-deletion.restoreAccountByLink` (L202-L216) - Class
  - `src.modules.account.services.account-deletion.restoreAccountByLink.redeemLiveToken() callback` (L207-L208) - Function
  - `src.modules.account.services.account-deletion.restoreAccountByLink.redeemLiveToken() callback.then() callback` (L208-L208) - Function
  - `src.modules.account.services.account-deletion.restoreAccountByLink.then() callback` (L209-L214) - Function
  - `src.modules.account.services.account-deletion.restoreAccountByLink.then() callback.then() callback` (L211-L212) - Function
- `src/modules/account/services/caller.ts`
  - `src.modules.account.services.caller.recordAccountAudit` (L49-L60) - Class
  - `src.modules.account.services.caller.recordAccountAudit.then() callback` (L54-L60) - Function
- `src/modules/account/services/deletion-sign-in.ts`
  - `src.modules.account.services.deletion-sign-in.RestoredSignIn` (L49-L52) - Interface
  - `src.modules.account.services.deletion-sign-in.redeem` (L62-L79) - Class
  - `src.modules.account.services.deletion-sign-in.redeem.then() callback` (L74-L77) - Function
  - `src.modules.account.services.deletion-sign-in.redeem.then() callback.then() callback` (L76-L76) - Function
  - `src.modules.account.services.deletion-sign-in.restoreAtSignIn` (L89-L95) - Class
  - `src.modules.account.services.deletion-sign-in.restoreAtSignIn.then() callback` (L94-L94) - Function
  - `src.modules.account.services.deletion-sign-in.restoreAtSignIn.catch() callback` (L95-L95) - Function
- `src/modules/account/services/email-change.ts`
  - `src.modules.account.services.email-change.cancelPendingEmailChange` (L135-L153) - Class
  - `src.modules.account.services.email-change.cancelPendingEmailChange.then() callback` (L141-L152) - Function
  - `src.modules.account.services.email-change.then() callback.then() callback` (L150-L150) - Function
  - `src.modules.account.services.email-change.cancelPendingEmailChange.then() callback.then() callback` (L151-L151) - Function
  - `src.modules.account.services.email-change.cancelPendingEmailChange.catch() callback` (L153-L153) - Function
  - `src.modules.account.services.email-change.revokeCanceledChange` (L159-L172) - Class
  - `src.modules.account.services.email-change.revokeCanceledChange.then() callback` (L165-L171) - Function
- `src/modules/account/services/export-job.ts`
  - `src.modules.account.services.export-job.mailRequester` (L83-L93) - Class
  - `src.modules.account.services.export-job.mailRequester.then() callback` (L88-L93) - Function
  - `src.modules.account.services.export-job.announceInTransaction() callback` (L121-L127) - Function
  - `src.modules.account.services.export-job.then() callback.then() callback.then() callback` (L248-L248) - Function
- `src/modules/account/services/login.ts`
  - `src.modules.account.services.login.login` (L37-L72) - Class
  - `src.modules.account.services.login.login.then() callback` (L47-L69) - Function
  - `src.modules.account.services.login.login.then() callback.then() callback` (L59-L68) - Function
  - `src.modules.account.services.login.login.catch() callback` (L70-L70) - Function
- `src/modules/account/services/oauth.ts`
  - `src.modules.account.services.oauth.signupFromOAuth` (L262-L328) - Class
  - `src.modules.account.services.oauth.signupFromOAuth.catch() callback` (L273-L279) - Function
  - `src.modules.account.services.oauth.signupFromOAuth.then() callback` (L280-L327) - Function
  - `src.modules.account.services.oauth.signupFromOAuth.then() callback.catch() callback` (L312-L312) - Function
  - `src.modules.account.services.oauth.signupFromOAuth.then() callback.then() callback` (L313-L327) - Function
- `src/modules/account/services/password-reset-request.ts`
  - `src.modules.account.services.password-reset-request.requestAccountSetup` (L148-L158) - Class
  - `src.modules.account.services.password-reset-request.requestAccountSetup.then() callback` (L149-L158) - Function
- `src/modules/account/services/password-reset.ts`
  - `src.modules.account.services.password-reset.afterReset` (L54-L104) - Class
  - `src.modules.account.services.password-reset.afterReset.catch() callback` (L69-L79) - Function
  - `src.modules.account.services.password-reset.afterReset.mail` (L90-L99) - Class
  - `src.modules.account.services.password-reset.afterReset.mail.map() callback` (L98-L98) - Function
- `src/modules/account/services/signup.ts`
  - `src.modules.account.services.signup.signupSchema` (L37-L59) - Class
  - `src.modules.account.services.signup.signupSchema.termsAccepted.error` (L50-L50) - Method
  - `src.modules.account.services.signup.signupSchema.superRefine() callback` (L52-L59) - Function
  - `src.modules.account.services.signup.signup` (L147-L205) - Class
  - `src.modules.account.services.signup.outcome.then() callback` (L160-L160) - Function
- `src/modules/account/services/tokens.ts`
  - `src.modules.account.services.tokens.findLiveTokenEntry` (L91-L102) - Class
  - `src.modules.account.services.tokens.findLiveTokenEntry.then() callback` (L95-L101) - Function
  - `src.modules.account.services.tokens.findLiveTokenEntry.then() callback.then() callback` (L100-L100) - Function
  - `src.modules.account.services.tokens.findLiveToken` (L112-L116) - Class
  - `src.modules.account.services.tokens.findLiveToken.then() callback` (L116-L116) - Function
  - `src.modules.account.services.tokens.spendThen` (L159-L170) - Class
  - `src.modules.account.services.tokens.spendThen.withTransaction() callback` (L164-L165) - Function
  - `src.modules.account.services.tokens.spendThen.withTransaction() callback.then() callback` (L165-L165) - Function
  - `src.modules.account.services.tokens.spendThen.then() callback` (L166-L170) - Function
  - `src.modules.account.services.tokens.redeemLiveToken` (L184-L191) - Class
  - `src.modules.account.services.tokens.redeemLiveToken.then() callback` (L189-L190) - Function
  - `src.modules.account.services.tokens.redeemLiveToken.then() callback.spendThen() callback` (L190-L190) - Function
- `src/modules/account/services/two-factor-challenge.ts`
  - `src.modules.account.services.two-factor-challenge.sendLoginCode.outcome` (L101-L107) - Class
  - `src.modules.account.services.two-factor-challenge.sendLoginCode.outcome.then() callback` (L102-L106) - Function
  - `src.modules.account.services.two-factor-challenge.sendLoginCode.outcome.catch() callback` (L107-L107) - Function
- `src/modules/account/services/two-factor-outcomes.ts`
  - `src.modules.account.services.two-factor-outcomes.audited` (L120-L135) - Class
  - `src.modules.account.services.two-factor-outcomes.audited.outcome.then() callback` (L127-L135) - Function
- `src/modules/account/services/verification.ts`
  - `src.modules.account.services.verification.auditProvenAddress` (L279-L284) - Class
  - `src.modules.account.services.verification.auditProvenAddress.then() callback` (L284-L284) - Function
  - `src.modules.account.services.verification.undoWrite` (L317-L324) - Class
  - `src.modules.account.services.verification.undoWrite.then() callback` (L318-L324) - Function
  - `src.modules.account.services.verification.confirmEmailVerification` (L336-L350) - Class
  - `src.modules.account.services.verification.confirmEmailVerification.redeemLiveToken() callback` (L340-L341) - Function
  - `src.modules.account.services.verification.confirmEmailVerification.then() callback` (L342-L349) - Function
  - `src.modules.account.services.verification.confirmEmailVerification.then() callback.then() callback` (L348-L348) - Function
  - `src.modules.account.services.verification.confirmEmailChange` (L364-L395) - Class
  - `src.modules.account.services.verification.confirmEmailChange.then() callback` (L368-L395) - Function
  - `src.modules.account.services.verification.confirmEmailChange.then() callback.spendThen() callback` (L373-L378) - Function
  - `src.modules.account.services.verification.confirmEmailChange.then() callback.spendThen() callback.then() callback` (L377-L377) - Function
  - `src.modules.account.services.verification.confirmEmailChange.then() callback.then() callback` (L379-L394) - Function
  - `src.modules.account.services.verification.then() callback.then() callback.then() callback` (L386-L391) - Function
  - `src.modules.account.services.verification.confirmEmailChange.then() callback.then() callback.then() callback` (L393-L393) - Function
  - `src.modules.account.services.verification.undoEmailChangeByToken` (L413-L439) - Class
  - `src.modules.account.services.verification.undoEmailChangeByToken.then() callback` (L417-L438) - Function
  - `src.modules.account.services.verification.undoEmailChangeByToken.then() callback.then() callback.spendThen() callback` (L421-L422) - Function
  - `src.modules.account.services.verification.undoEmailChangeByToken.then() callback.then() callback` (L425-L436) - Function
  - `src.modules.account.services.verification.undoEmailChangeByToken.then() callback.then() callback.then() callback` (L431-L431) - Function

### Account Security & Rate-Limiting Governance
Encapsulates the security invariants and throttling budgets that constrain every credential operation the seed's persona accounts can perform. The RateLimitBudget type and its concrete budgets (CREDENTIAL_DEVICE_BUDGET, CREDENTIAL_IDENTITY_BUDGET) define the per-device and per-identity rate windows; mailRecipientLimiter enforces per-recipient mail throttling. The login flow, membership management, and the full catalogue of security emails (2FA codes, password-changed, sign-in-method-changed, account-deleted/restored, inactivity-warning, export-failed, reset-request) represent the security surface that seeded accounts must be able to exercise. This group is the governance boundary: the seed creates accounts and memberships that are immediately subject to these budgets, and the seed's blank scenario must leave enough budget headroom for e2e specs to trigger rate-limit paths.

**Related Classes/Methods**:

- `src.types.rate-limit-budget.RateLimitBudget`:22-89
- `src.modules.account.rate-limits.CREDENTIAL_DEVICE_BUDGET`:94-99
- `src.modules.account.mail-budget.mailRecipientLimiter`:84-98
- `src.modules.account.emails.twoFactorCodeEmail`:209-226

**Source Files:**

- `src/infrastructure/http/middlewares/rate-limit.ts`
  - `src.infrastructure.http.middlewares.rate-limit.refuseRateLimited` (L173-L207) - Class
  - `src.infrastructure.http.middlewares.rate-limit.refuseRateLimited.<function>` (L178-L207) - Function
  - `src.infrastructure.http.middlewares.rate-limit.buildRateLimiter` (L247-L280) - Class
  - `src.infrastructure.http.middlewares.rate-limit.buildRateLimiter.<function>` (L275-L279) - Function
  - `src.infrastructure.http.middlewares.rate-limit.buildRateLimiter.<function>.limiter() callback` (L276-L279) - Function
  - `src.infrastructure.http.middlewares.rate-limit.BudgetCharge` (L312-L317) - Interface
  - `src.infrastructure.http.middlewares.rate-limit.GLOBAL_RATE_LIMIT_BUDGET` (L470-L486) - Class
  - `src.infrastructure.http.middlewares.rate-limit.GLOBAL_RATE_LIMIT_BUDGET.requestWasSuccessful` (L479-L479) - Method
  - `src.infrastructure.http.middlewares.rate-limit.GLOBAL_RATE_LIMIT_BUDGET.skip` (L484-L485) - Method
  - `src.infrastructure.http.middlewares.rate-limit.API_KEY_RATE_LIMIT_BUDGET` (L497-L505) - Class
  - `src.infrastructure.http.middlewares.rate-limit.API_KEY_RATE_LIMIT_BUDGET.keyGenerator` (L504-L504) - Method
- `src/modules/access/services/memberships.ts`
  - `src.modules.access.services.memberships.assignRole` (L60-L95) - Class
  - `src.modules.access.services.memberships.revokeRole` (L112-L163) - Class
  - `src.modules.access.services.memberships.membersHolding.roles` (L256-L261) - Class
  - `src.modules.access.services.memberships.membersHolding.roles.PRESET_ROLES.filter() callback` (L257-L260) - Function
  - `src.modules.access.services.memberships.membersHolding.roles.PRESET_ROLES.filter() callback.role.sets.some() callback` (L260-L260) - Function
  - `src.modules.access.services.memberships.membersHolding.roles.map() callback` (L261-L261) - Function
- `src/modules/account/emails.ts`
  - `src.modules.account.emails.resetRequestEmail` (L157-L169) - Class
  - `src.modules.account.emails.resetRequestEmail.body` (L162-L167) - Method
  - `src.modules.account.emails.twoFactorCodeEmail` (L209-L226) - Class
  - `src.modules.account.emails.twoFactorCodeEmail.body` (L219-L224) - Method
  - `src.modules.account.emails.signInMethodChangedEmail` (L327-L343) - Class
  - `src.modules.account.emails.signInMethodChangedEmail.body` (L337-L340) - Method
  - `src.modules.account.emails.passwordChangedEmail` (L417-L428) - Class
  - `src.modules.account.emails.passwordChangedEmail.body` (L422-L425) - Method
  - `src.modules.account.emails.accountRestoredEmail` (L489-L505) - Class
  - `src.modules.account.emails.accountRestoredEmail.body` (L498-L502) - Method
  - `src.modules.account.emails.accountDeletedEmail` (L508-L518) - Class
  - `src.modules.account.emails.accountDeletedEmail.body` (L513-L516) - Method
  - `src.modules.account.emails.inactivityWarningEmail` (L524-L537) - Class
  - `src.modules.account.emails.inactivityWarningEmail.body` (L533-L535) - Method
  - `src.modules.account.emails.exportFailedEmail` (L546-L556) - Class
  - `src.modules.account.emails.exportFailedEmail.body` (L551-L554) - Method
- `src/modules/account/mail-budget.ts`
  - `src.modules.account.mail-budget.mailRecipientLimiter` (L84-L98) - Class
  - `src.modules.account.mail-budget.mailRecipientLimiter.then() callback` (L91-L97) - Function
- `src/modules/account/rate-limits.ts`
  - `src.modules.account.rate-limits.CREDENTIAL_IDENTITY_BUDGET` (L64-L72) - Class
  - `src.modules.account.rate-limits.CREDENTIAL_IDENTITY_BUDGET.skip` (L71-L71) - Method
  - `src.modules.account.rate-limits.CREDENTIAL_DEVICE_BUDGET` (L94-L99) - Class
  - `src.modules.account.rate-limits.CREDENTIAL_DEVICE_BUDGET.skip` (L98-L98) - Method
- `src/modules/account/repository.ts`
  - `src.modules.account.repository.deleteByUserId` (L103-L113) - Class
  - `src.modules.account.repository.deleteByUserId.then() callback` (L108-L112) - Function
  - `src.modules.account.repository.deleteByUserId.then() callback.then() callback` (L112-L112) - Function
  - `src.modules.account.repository.deleteByUserId.then() callback.then() callback.rows.map() callback` (L112-L112) - Function
  - `src.modules.account.repository.findLiveFamilyRow` (L322-L338) - Class
  - `src.modules.account.repository.findLiveFamilyRow.then() callback` (L338-L338) - Function
  - `src.modules.account.repository.sessionFamilyActivity` (L351-L383) - Class
  - `src.modules.account.repository.sessionFamilyActivity.then() callback` (L369-L383) - Function
  - `src.modules.account.repository.sessionFamilyActivity.then() callback.lastActiveAt.rows.map() callback` (L378-L378) - Function
  - `src.modules.account.repository.sessionFamilyActivity.then() callback.startedAt.rows.map() callback` (L380-L380) - Function
  - `src.modules.account.repository.touchSessionFamily` (L394-L414) - Class
  - `src.modules.account.repository.touchSessionFamily.then() callback` (L414-L414) - Function
  - `src.modules.account.repository.removeAllSessions` (L436-L440) - Class
  - `src.modules.account.repository.removeAllSessions.then() callback` (L440-L440) - Function
  - `src.modules.account.repository.upsertLiveToken` (L495-L522) - Class
  - `src.modules.account.repository.upsertLiveToken.catch() callback` (L513-L520) - Function
  - `src.modules.account.repository.upsertLiveToken.then() callback` (L521-L521) - Function
  - `src.modules.account.repository.issueVerificationToken` (L530-L535) - Class
  - `src.modules.account.repository.issueVerificationToken.then() callback` (L535-L535) - Function
- `src/modules/account/services/breached-passwords/index.ts`
  - `src.modules.account.services.breached-passwords.index.assertPasswordNotBreached` (L129-L132) - Class
  - `src.modules.account.services.breached-passwords.index.assertPasswordNotBreached.then() callback` (L130-L131) - Function
- `src/modules/account/services/login.ts`
  - `src.modules.account.services.login.verifyOwnPassword` (L86-L99) - Class
  - `src.modules.account.services.login.verifyOwnPassword.withOwnAccount() callback` (L91-L99) - Function
  - `src.modules.account.services.login.verifyOwnPassword.withOwnAccount() callback.then() callback` (L96-L97) - Function
- `src/modules/account/services/oauth.ts`
  - `src.modules.account.services.oauth.notifySignInMethod` (L132-L149) - Class
  - `src.modules.account.services.oauth.notifySignInMethod.catch() callback` (L146-L148) - Function
  - `src.modules.account.services.oauth.unlinkOAuthProvider` (L472-L491) - Class
  - `src.modules.account.services.oauth.unlinkOAuthProvider.then() callback` (L477-L491) - Function
  - `src.modules.account.services.oauth.unlinkOAuthProvider.then() callback.then() callback` (L487-L490) - Function
- `src/modules/account/services/password-reset-request.ts`
  - `src.modules.account.services.password-reset-request.resetRecentlySent` (L34-L37) - Class
  - `src.modules.account.services.password-reset-request.resetRecentlySent.then() callback` (L36-L36) - Function
  - `src.modules.account.services.password-reset-request.mailResetLink` (L66-L86) - Class
  - `src.modules.account.services.password-reset-request.mailResetLink.then() callback` (L67-L86) - Function
  - `src.modules.account.services.password-reset-request.mailResetLink.then() callback.then() callback` (L70-L85) - Function
  - `src.modules.account.services.password-reset-request.requestPasswordReset.attempt` (L110-L114) - Class
  - `src.modules.account.services.password-reset-request.requestPasswordReset.attempt.then() callback` (L113-L113) - Function
  - `src.modules.account.services.password-reset-request.requestPasswordReset.attempt.catch() callback` (L122-L129) - Function
- `src/modules/account/services/password-reset.ts`
  - `src.modules.account.services.password-reset.resetWith` (L126-L163) - Class
  - `src.modules.account.services.password-reset.resetWith.then() callback` (L144-L162) - Function
  - `src.modules.account.services.password-reset.resetWith.then() callback.then() callback` (L155-L160) - Function
  - `src.modules.account.services.password-reset.resetWith.then() callback.then() callback.then() callback` (L157-L158) - Function
  - `src.modules.account.services.password-reset.completePasswordReset` (L182-L199) - Class
  - `src.modules.account.services.password-reset.completePasswordReset.then() callback` (L193-L196) - Function
  - `src.modules.account.services.password-reset.completePasswordReset.catch() callback` (L198-L198) - Function
- `src/modules/account/services/password.ts`
  - `src.modules.account.services.password.validatePasswordChange.parseResult` (L50-L67) - Class
  - `src.modules.account.services.password.validatePasswordChange.parseResult.superRefine() callback` (L55-L63) - Function
  - `src.modules.account.services.password.passwordChange` (L89-L110) - Class
  - `src.modules.account.services.password.passwordChange.then() callback` (L99-L109) - Function
  - `src.modules.account.services.password.passwordChange.then() callback.then() callback` (L104-L107) - Function
  - `src.modules.account.services.password.passwordChange.then() callback.catch() callback` (L108-L108) - Function
  - `src.modules.account.services.password.passwordWrite` (L125-L145) - Class
  - `src.modules.account.services.password.passwordWrite.<function>` (L132-L145) - Function
  - `src.modules.account.services.password.passwordWrite.<function>.write` (L134-L139) - Class
  - `src.modules.account.services.password.passwordWrite.<function>.write.then() callback` (L137-L138) - Function
  - `src.modules.account.services.password.passwordWrite.<function>.write.then() callback.then() callback` (L138-L138) - Function
  - `src.modules.account.services.password.passwordWrite.<function>.announceWithin() callback` (L141-L142) - Function
  - `src.modules.account.services.password.afterPasswordWrite` (L154-L158) - Class
  - `src.modules.account.services.password.afterPasswordWrite.then() callback` (L158-L158) - Function
  - `src.modules.account.services.password.notifyPasswordChanged` (L164-L171) - Class
  - `src.modules.account.services.password.notifyPasswordChanged.catch() callback` (L168-L170) - Function
  - `src.modules.account.services.password.passwordChangeWithCurrent` (L180-L208) - Class
  - `src.modules.account.services.password.passwordChangeWithCurrent.outcome` (L189-L198) - Class
  - `src.modules.account.services.password.outcome.then() callback` (L193-L196) - Function
  - `src.modules.account.services.password.passwordChangeWithCurrent.outcome.catch() callback` (L198-L198) - Function
  - `src.modules.account.services.password.passwordChangeWithCurrent.outcome.then() callback` (L200-L207) - Function
- `src/modules/account/services/purge-deletions.ts`
  - `src.modules.account.services.purge-deletions.PurgeCounts` (L21-L28) - Interface
  - `src.modules.account.services.purge-deletions.purgeOne` (L37-L62) - Class
  - `src.modules.account.services.purge-deletions.purgeOne.then() callback` (L44-L56) - Function
  - `src.modules.account.services.purge-deletions.purgeOne.catch() callback` (L57-L61) - Function
- `src/modules/account/services/signup.ts`
  - `src.modules.account.services.signup.guardBreachedPassword` (L74-L77) - Class
  - `src.modules.account.services.signup.guardBreachedPassword.then() callback` (L75-L76) - Function
  - `src.modules.account.services.signup.guardEmailPolicy` (L86-L98) - Class
  - `src.modules.account.services.signup.guardEmailPolicy.then() callback` (L87-L97) - Function
  - `src.modules.account.services.signup.createAccountIfEmailFree` (L105-L138) - Class
  - `src.modules.account.services.signup.createAccountIfEmailFree.then() callback` (L110-L137) - Function
  - `src.modules.account.services.signup.createAccountIfEmailFree.then() callback.then() callback` (L132-L135) - Function
  - `src.modules.account.services.signup.createAccountIfEmailFree.then() callback.then() callback.then() callback` (L135-L135) - Function
  - `src.modules.account.services.signup.createAccountIfEmailFree.catch() callback` (L138-L138) - Function
  - `src.modules.account.services.signup.signup.outcome` (L157-L165) - Class
  - `src.modules.account.services.signup.signup.outcome.then() callback` (L167-L204) - Function
- `src/modules/account/session/device-cookie.ts`
  - `src.modules.account.session.device-cookie.holdsDeviceCookie` (L78-L85) - Class
  - `src.modules.account.session.device-cookie.holdsDeviceCookie.some() callback` (L83-L83) - Function
- `src/types/rate-limit-budget.ts`
  - `src.types.rate-limit-budget.RateLimitBudget` (L22-L89) - Interface

### Wave-Based Seed Execution & Idempotent Write Engine
The execution engine that coordinates the entire seeding pipeline. SeedRepository<TFixture> is the minimal structural interface (just findById + create) that every module's repository satisfies, and insertIfAbsent is the idempotent write primitive that guarantees re-runs are no-ops (it uses create() rather than upsert so pre-save hooks like password hashing still fire). Individual seed functions — seedAccessModel (tenant + memberships), seedBlank (harness-only baseline), seedNoteCollection, seedUsersCollection, seedNamedUsersCollection — each own one collection's seeding logic. ModuleFixtureEntry, asWaveEntries, and baselineModuleFixtures define the wave-based topological ordering that ensures referential integrity: the access model runs first (nothing can resolve a caller without a tenant), then module fixtures execute in the fewest sequential waves their after dependency graph allows. furnished.scenario.ts is the top-level entry point that composes all waves into a single deterministic sequence; blank.ts is the minimal variant for e2e specs that create their own data. This is the rightmost node in the data flow — the sole trigger of actual database writes during scenario setup.

**Related Classes/Methods**:

- `scenarios.seed.insertIfAbsent`:37-43
- `scenarios.module-fixtures.baselineModuleFixtures`:64-74
- `scenarios.access-model.seedAccessModel`:24-41
- `scenarios.blank.seedBlank`:23-31

**Source Files:**

- `scenarios/access-model.ts`
  - `scenarios.access-model.seedAccessModel` (L24-L41) - Class
  - `scenarios.access-model.then() callback` (L27-L39) - Function
  - `scenarios.access-model.seedAccessModel.then() callback.PERSONA_NAMES.flatMap() callback` (L29-L37) - Function
  - `scenarios.access-model.seedAccessModel.then() callback.PERSONA_NAMES.flatMap() callback.memberships.map() callback` (L30-L36) - Function
  - `scenarios.access-model.seedAccessModel.then() callback` (L41-L41) - Function
- `scenarios/blank.ts`
  - `scenarios.blank.seedBlank` (L23-L31) - Class
  - `scenarios.blank.then() callback` (L25-L29) - Function
  - `scenarios.blank.seedBlank.then() callback` (L31-L31) - Function
- `scenarios/furnished.scenario.ts`
  - `scenarios.furnished.scenario.seedFurnished` (L20-L23) - Class
  - `scenarios.furnished.scenario.then() callback` (L22-L22) - Function
  - `scenarios.furnished.scenario.seedFurnished.then() callback` (L23-L23) - Function
- `scenarios/locales.ts`
  - `scenarios.locales.seedLocalesCollection.languages` (L170-L172) - Class
  - `scenarios.locales.seedLocalesCollection.languages.localeFixtures.map() callback` (L171-L171) - Function
  - `scenarios.locales.seedLocalesCollection.entries` (L173-L175) - Class
  - `scenarios.locales.seedLocalesCollection.entries.localeEntryFixtures.map() callback` (L174-L174) - Function
- `scenarios/module-fixtures.ts`
  - `scenarios.module-fixtures.ModuleFixtureEntry` (L15-L28) - Interface
  - `scenarios.module-fixtures.asWaveEntries` (L49-L57) - Class
  - `scenarios.module-fixtures.asWaveEntries.map() callback` (L53-L56) - Function
  - `scenarios.module-fixtures.baselineModuleFixtures` (L64-L74) - Class
  - `scenarios.module-fixtures.baselineModuleFixtures.filter() callback` (L73-L73) - Function
- `scenarios/notes.ts`
  - `scenarios.notes.seedNoteCollection` (L70-L71) - Class
  - `scenarios.notes.seedNoteCollection.noteFixtures.map() callback` (L71-L71) - Function
- `scenarios/seed.ts`
  - `scenarios.seed.SeedRepository` (L19-L24) - Interface
  - `scenarios.seed.insertIfAbsent` (L37-L43) - Class
  - `scenarios.seed.insertIfAbsent.then() callback` (L41-L42) - Function
  - `scenarios.seed.insertIfAbsent.then() callback.then() callback` (L42-L42) - Function
- `scenarios/users.ts`
  - `scenarios.users.seedUsersCollection` (L211-L212) - Class
  - `scenarios.users.seedUsersCollection.userFixtures.map() callback` (L212-L212) - Function
  - `scenarios.users.seedNamedUsersCollection` (L218-L219) - Class
  - `scenarios.users.seedNamedUsersCollection.namedUsers.map() callback` (L219-L219) - Function
- `scenarios/waves.ts`
  - `scenarios.waves.runInWaves` (L60-L68) - Class
  - `scenarios.waves.runInWaves.wave.map() callback` (L65-L65) - Function
- `scenarios/webhooks.ts`
  - `scenarios.webhooks.seedWebhooksCollection` (L57-L81) - Class
  - `scenarios.webhooks.seedWebhooksCollection.then() callback` (L80-L80) - Function
