---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Runtime_Authentication_Authorization_Kernel
---

```mermaid
graph LR
    App_Config_System_Surface["App Config & System Surface"]
    Session_Credential_Lifecycle["Session Credential Lifecycle"]
    Route_Guard_Permission_Projection["Route Guard & Permission Projection"]
    App_Config_System_Surface -- "Delegates token snapshotting and minting to the JWT strategy/token model" --> Session_Credential_Lifecycle
    App_Config_System_Surface -- "Gates proof freshness through the kernel proof resolver" --> Route_Guard_Permission_Projection
    Session_Credential_Lifecycle -- "Persists rotated successor credentials via the cookie strategy store" --> App_Config_System_Surface
    Session_Credential_Lifecycle -- "Enforces 2FA/proof freshness at issue time via the kernel proof resolver" --> Route_Guard_Permission_Projection
    Route_Guard_Permission_Projection -- "Dispatches credential resolution through the registered AuthResolver port" --> App_Config_System_Surface
    Route_Guard_Permission_Projection -- "Verifies bearer and refresh credentials during resolution" --> Session_Credential_Lifecycle
```

## Details

The kernel's runtime security vocabulary — credential/session resolution, permission evaluation, and the route guards that enforce them. This is the source of truth that the contract pipeline's permission-security derivation reads through (findRule, holds, staffRoleWithheld, callerForSubject), so the generated security model and the live guard answer the same question. It also owns the app-level config/system routes that expose the resolved configuration.

### App Config & System Surface
The app-level routes and session presentation layer that expose the resolved deployment configuration and live session/activity state to the client. It owns the /config and system routes (config-routes, system-routes), the session config/presenter (sessionConfig, presenter, exportSessions), the cookie strategy's public surface (cookieStrategy), and the staff-read/audit-logs read targets (StaffReadTarget, AuditLogSearchFilters, recordActivity) that surface resolved configuration and activity. It is the read-only projection of the kernel's resolved state, distinct from the enforcement and credential planes.

**Related Classes/Methods**:

- `src.modules.account.session.cookie-strategy.cookieStrategy`:309-364

**Source Files:**

- `src/app/config-routes.ts`
  - `src.app.config-routes.router.get('/config') callback` (L33-L53) - Function
  - `src.app.config-routes.router.get('/config') callback.enabledModules.map() callback` (L35-L35) - Function
- `src/app/system-routes.ts`
  - `src.app.system-routes.router.get('/') callback` (L21-L23) - Function
- `src/kernel/staff-read.ts`
  - `src.kernel.staff-read.StaffReadTarget` (L20-L35) - Interface
- `src/modules/account/oauth/config.ts`
  - `src.modules.account.oauth.config.OAuthCredentials` (L40-L43) - Interface
- `src/modules/account/presenter.ts`
  - `src.modules.account.presenter.presentOAuthLinks.links.links.map() callback` (L84-L87) - Function
- `src/modules/account/services/sessions.ts`
  - `src.modules.account.services.sessions.exportSessions` (L50-L53) - Class
  - `src.modules.account.services.sessions.exportSessions.then() callback` (L53-L53) - Function
  - `src.modules.account.services.sessions.exportSessions.then() callback.map() callback` (L53-L53) - Function
- `src/modules/account/session/activity.ts`
  - `src.modules.account.session.activity.recordActivity` (L16-L20) - Class
  - `src.modules.account.session.activity.recordActivity.catch() callback` (L17-L20) - Function
- `src/modules/account/session/config.ts`
  - `src.modules.account.session.config.sessionConfig` (L56-L123) - Class
- `src/modules/account/session/cookie-strategy.ts`
  - `src.modules.account.session.cookie-strategy.rememberOf` (L51-L52) - Class
  - `src.modules.account.session.cookie-strategy.rememberOf.find() callback` (L52-L52) - Function
  - `src.modules.account.session.cookie-strategy.storeSession` (L66-L93) - Class
  - `src.modules.account.session.cookie-strategy.storeSession.then() callback` (L92-L92) - Function
  - `src.modules.account.session.cookie-strategy.snapshotOf` (L134-L149) - Class
  - `src.modules.account.session.cookie-strategy.snapshotOf.then() callback` (L137-L146) - Function
  - `src.modules.account.session.cookie-strategy.replaceSession` (L155-L172) - Class
  - `src.modules.account.session.cookie-strategy.replaceSession.then() callback` (L164-L170) - Function
  - `src.modules.account.session.cookie-strategy.replaceSession.then() callback.then() callback` (L166-L166) - Function
  - `src.modules.account.session.cookie-strategy.replaceSession.then() callback.catch() callback` (L167-L170) - Function
  - `src.modules.account.session.cookie-strategy.retirePresentedSession` (L179-L188) - Class
  - `src.modules.account.session.cookie-strategy.retirePresentedSession.then() callback` (L184-L184) - Function
  - `src.modules.account.session.cookie-strategy.retirePresentedSession.catch() callback` (L185-L187) - Function
  - `src.modules.account.session.cookie-strategy.cookieStrategy` (L309-L364) - Class
  - `src.modules.account.session.cookie-strategy.cookieStrategy.issue` (L314-L328) - Method
  - `src.modules.account.session.cookie-strategy.cookieStrategy.issue.then() callback` (L316-L327) - Function
  - `src.modules.account.session.cookie-strategy.cookieStrategy.issue.then() callback.then() callback` (L322-L325) - Function
  - `src.modules.account.session.cookie-strategy.cookieStrategy.issue.then() callback.then() callback.then() callback` (L323-L324) - Function
  - `src.modules.account.session.cookie-strategy.cookieStrategy.reissue` (L332-L338) - Method
  - `src.modules.account.session.cookie-strategy.cookieStrategy.reissue.then() callback` (L334-L337) - Function
  - `src.modules.account.session.cookie-strategy.cookieStrategy.reissue.then() callback.then() callback` (L335-L336) - Function
  - `src.modules.account.session.cookie-strategy.cookieStrategy.remint` (L340-L355) - Method
  - `src.modules.account.session.cookie-strategy.cookieStrategy.remint.then() callback` (L342-L346) - Function
  - `src.modules.account.session.cookie-strategy.cookieStrategy.remint.then() callback.then() callback` (L343-L345) - Function
  - `src.modules.account.session.cookie-strategy.cookieStrategy.remint.catch() callback` (L348-L355) - Function
  - `src.modules.account.session.cookie-strategy.cookieStrategy.list` (L363-L363) - Method
- `src/modules/account/session/jwt-strategy.ts`
  - `src.modules.account.session.jwt-strategy.mintSession` (L50-L70) - Class
  - `src.modules.account.session.jwt-strategy.mintSession.then() callback` (L63-L70) - Function
  - `src.modules.account.session.jwt-strategy.mintSession.then() callback.then() callback` (L66-L69) - Function
  - `src.modules.account.session.jwt-strategy.retireRefreshToken` (L92-L100) - Class
  - `src.modules.account.session.jwt-strategy.retireRefreshToken.then() callback` (L96-L96) - Function
  - `src.modules.account.session.jwt-strategy.retireRefreshToken.catch() callback` (L97-L99) - Function
  - `src.modules.account.session.jwt-strategy.retireRestOfFamily` (L106-L116) - Class
  - `src.modules.account.session.jwt-strategy.retireRestOfFamily.then() callback` (L113-L113) - Function
  - `src.modules.account.session.jwt-strategy.retireRestOfFamily.catch() callback` (L114-L116) - Function
  - `src.modules.account.session.jwt-strategy.retirePresentedSession` (L124-L135) - Class
  - `src.modules.account.session.jwt-strategy.retirePresentedSession.then() callback` (L128-L128) - Function
  - `src.modules.account.session.jwt-strategy.retirePresentedSession.catch() callback` (L129-L134) - Function
  - `src.modules.account.session.jwt-strategy.resolveWith` (L205-L218) - Class
  - `src.modules.account.session.jwt-strategy.resolveWith.<function>` (L207-L218) - Function
  - `src.modules.account.session.jwt-strategy.resolveWith.<function>.then() callback` (L214-L217) - Function
  - `src.modules.account.session.jwt-strategy.unlessOtherMode` (L281-L284) - Class
  - `src.modules.account.session.jwt-strategy.unlessOtherMode.<function>` (L283-L284) - Function
  - `src.modules.account.session.jwt-strategy.jwtStrategy` (L287-L355) - Class
  - `src.modules.account.session.jwt-strategy.jwtStrategy.issue` (L295-L300) - Method
  - `src.modules.account.session.jwt-strategy.jwtStrategy.issue.mintSession() callback` (L296-L297) - Function
  - `src.modules.account.session.jwt-strategy.jwtStrategy.issue.then() callback` (L298-L299) - Function
  - `src.modules.account.session.jwt-strategy.jwtStrategy.issue.then() callback.then() callback` (L299-L299) - Function
  - `src.modules.account.session.jwt-strategy.jwtStrategy.reissue` (L304-L325) - Method
  - `src.modules.account.session.jwt-strategy.jwtStrategy.reissue.ready.then() callback` (L309-L323) - Function
  - `src.modules.account.session.jwt-strategy.jwtStrategy.reissue.ready.then() callback.then() callback` (L317-L322) - Function
  - `src.modules.account.session.jwt-strategy.jwtStrategy.reissue.ready.then() callback.then() callback.then() callback` (L322-L322) - Function
  - `src.modules.account.session.jwt-strategy.jwtStrategy.remint` (L327-L346) - Method
  - `src.modules.account.session.jwt-strategy.jwtStrategy.remint.then() callback` (L329-L338) - Function
  - `src.modules.account.session.jwt-strategy.jwtStrategy.remint.then() callback.then() callback` (L333-L336) - Function
  - `src.modules.account.session.jwt-strategy.jwtStrategy.remint.catch() callback` (L339-L346) - Function
  - `src.modules.account.session.jwt-strategy.jwtStrategy.list` (L354-L354) - Method
- `src/modules/account/session/jwt.ts`
  - `src.modules.account.session.jwt.mintRefreshToken` (L360-L414) - Class
  - `src.modules.account.session.jwt.mintRefreshToken.then() callback` (L367-L414) - Function
  - `src.modules.account.session.jwt.mintRefreshToken.then() callback.then() callback` (L392-L413) - Function
  - `src.modules.account.session.jwt.mintRefreshToken.then() callback.then() callback.then() callback` (L412-L412) - Function
  - `src.modules.account.session.jwt.startSession` (L434-L443) - Class
  - `src.modules.account.session.jwt.startSession.mintRefreshToken() callback` (L440-L443) - Function
  - `src.modules.account.session.jwt.continueSession` (L455-L465) - Class
  - `src.modules.account.session.jwt.continueSession.mintRefreshToken() callback` (L465-L465) - Function
  - `src.modules.account.session.jwt.createAccessToken` (L479-L482) - Class
  - `src.modules.account.session.jwt.createAccessToken.then() callback` (L480-L481) - Function
  - `src.modules.account.session.jwt.storeSuccessor` (L508-L539) - Class
  - `src.modules.account.session.jwt.storeSuccessor.then() callback` (L532-L538) - Function
- `src/modules/account/session/listing.ts`
  - `src.modules.account.session.listing.newestPerFamily` (L26-L35) - Class
  - `src.modules.account.session.listing.newestPerFamily.rows.filter() callback` (L34-L34) - Function
  - `src.modules.account.session.listing.listSessions` (L59-L88) - Class
  - `src.modules.account.session.listing.listSessions.then() callback` (L68-L88) - Function
  - `src.modules.account.session.listing.listSessions.then() callback.map() callback` (L85-L86) - Function
- `src/modules/account/session/strategy.ts`
  - `src.modules.account.session.strategy.IssueOptions` (L44-L57) - Interface
  - `src.modules.account.session.strategy.SessionSnapshot` (L64-L70) - Interface
  - `src.modules.account.session.strategy.IssuedSession` (L73-L78) - Interface
  - `src.modules.account.session.strategy.ReissueOptions` (L81-L85) - Interface
  - `src.modules.account.session.strategy.SessionStrategy` (L88-L154) - Interface
  - `src.modules.account.session.strategy.SessionStrategy.issue` (L100-L105) - Method
  - `src.modules.account.session.strategy.SessionStrategy.snapshot` (L108-L108) - Method
  - `src.modules.account.session.strategy.SessionStrategy.reissue` (L111-L116) - Method
  - `src.modules.account.session.strategy.SessionStrategy.remint` (L124-L129) - Method
  - `src.modules.account.session.strategy.SessionStrategy.resolveBearer` (L132-L135) - Method
  - `src.modules.account.session.strategy.SessionStrategy.resolveCookie` (L138-L141) - Method
  - `src.modules.account.session.strategy.SessionStrategy.watchCookie` (L147-L147) - Method
  - `src.modules.account.session.strategy.SessionStrategy.credentialOf` (L150-L150) - Method
  - `src.modules.account.session.strategy.SessionStrategy.list` (L153-L153) - Method
- `src/modules/audit-logs/repository.ts`
  - `src.modules.audit-logs.repository.AuditLogSearchFilters` (L32-L49) - Interface
  - `src.modules.audit-logs.repository.OwnEntriesCursor` (L129-L132) - Interface
  - `src.modules.audit-logs.repository.OwnEntriesPage` (L135-L139) - Interface
  - `src.modules.audit-logs.repository.cursorAfter.seen.atEdge.map() callback` (L155-L155) - Function
  - `src.modules.audit-logs.repository.ConsultationRow` (L193-L198) - Interface
- `src/modules/observability/services/process-snapshot.ts`
  - `src.modules.observability.services.process-snapshot.ProcessMemorySnapshot` (L11-L23) - Interface
  - `src.modules.observability.services.process-snapshot.ProcessSnapshot` (L26-L33) - Interface

### Session Credential Lifecycle
The account module's session credential engine that supplies the tokens the guards resolve. It owns the refresh-token flow (refreshAccessToken, getRefreshToken, postSessionTouch), the JWT strategy and token model (RotatedSession, TokenData, TokenRejection, TokenReuseError, reissueRotated, sessionRowOf, snapshotOf), the key-ring for signing, and the 2FA/proof gating (two-factor-challenge, abilitiesOfUser). It is the producer side of the credential that the enforcement plane consumes, enforcing 2FA and proof freshness at issue/reissue time.

**Related Classes/Methods**:

- `src.modules.account.services.refresh.refreshAccessToken`:48-89
- `src.modules.account.session.jwt.reissueRotated`:552-586
- `src.modules.account.session.jwt-strategy.sessionRowOf`:173-198
- `src.modules.account.session.account-view.abilitiesOfUser`:205-209

**Source Files:**

- `src/modules/account/controllers/get-refresh-token.ts`
  - `src.modules.account.controllers.get-refresh-token.getRefreshToken` (L28-L83) - Class
  - `src.modules.account.controllers.get-refresh-token.getRefreshToken.then() callback` (L41-L56) - Function
  - `src.modules.account.controllers.get-refresh-token.getRefreshToken.then() callback.then() callback` (L42-L56) - Function
  - `src.modules.account.controllers.get-refresh-token.getRefreshToken.catch() callback` (L63-L81) - Function
- `src/modules/account/controllers/post-session-touch.ts`
  - `src.modules.account.controllers.post-session-touch.postSessionTouch` (L18-L23) - Class
  - `src.modules.account.controllers.post-session-touch.postSessionTouch.then() callback` (L20-L22) - Function
- `src/modules/account/services/refresh.ts`
  - `src.modules.account.services.refresh.MissingRefreshTokenError` (L22-L28) - Class
  - `src.modules.account.services.refresh.MissingRefreshTokenError.constructor` (L24-L27) - Constructor
  - `src.modules.account.services.refresh.refreshAccessToken` (L48-L89) - Class
  - `src.modules.account.services.refresh.refreshAccessToken.then() callback` (L56-L62) - Function
  - `src.modules.account.services.refresh.refreshAccessToken.catch() callback` (L63-L89) - Function
- `src/modules/account/services/two-factor-challenge.ts`
  - `src.modules.account.services.two-factor-challenge.buildLoginChallenge.ttlMs.armed.some() callback` (L75-L75) - Function
  - `src.modules.account.services.two-factor-challenge.buildLoginChallenge.ttlMs` (L75-L77) - Class
- `src/modules/account/session/account-view.ts`
  - `src.modules.account.session.account-view.'@kernel/registry'.AppModule` (L147-L159) - Interface
  - `src.modules.account.session.account-view.abilitiesOfUser` (L205-L209) - Class
  - `src.modules.account.session.account-view.abilitiesOfUser.then() callback` (L207-L208) - Function
- `src/modules/account/session/jwt-strategy.ts`
  - `src.modules.account.session.jwt-strategy.snapshotOf` (L142-L159) - Class
  - `src.modules.account.session.jwt-strategy.snapshotOf.then() callback` (L148-L157) - Function
  - `src.modules.account.session.jwt-strategy.snapshotOf.then() callback.then() callback` (L149-L157) - Function
  - `src.modules.account.session.jwt-strategy.sessionRowOf` (L173-L198) - Class
  - `src.modules.account.session.jwt-strategy.sessionRowOf.then() callback` (L187-L190) - Function
  - `src.modules.account.session.jwt-strategy.sessionRowOf.catch() callback` (L193-L196) - Function
  - `src.modules.account.session.jwt-strategy.jwtStrategy.snapshot` (L302-L302) - Method
- `src/modules/account/session/jwt.ts`
  - `src.modules.account.session.jwt.TokenData` (L47-L82) - Interface
  - `src.modules.account.session.jwt.RotatedSession` (L98-L103) - Interface
  - `src.modules.account.session.jwt.TokenRejection` (L146-L155) - Class
  - `src.modules.account.session.jwt.TokenRejection.constructor` (L148-L154) - Constructor
  - `src.modules.account.session.jwt.ringKeyLookup` (L205-L212) - Class
  - `src.modules.account.session.jwt.ringKeyLookup.<function>` (L207-L212) - Function
  - `src.modules.account.session.jwt.verifyAgainstRing` (L230-L245) - Class
  - `src.modules.account.session.jwt.verifyAgainstRing.then() callback` (L241-L245) - Function
  - `src.modules.account.session.jwt.verifyAccessToken` (L253-L258) - Class
  - `src.modules.account.session.jwt.verifyAccessToken.then() callback` (L254-L258) - Function
  - `src.modules.account.session.jwt.verifyRefreshWithRow` (L268-L287) - Class
  - `src.modules.account.session.jwt.verifyRefreshWithRow.then() callback` (L271-L286) - Function
  - `src.modules.account.session.jwt.verifyRefreshWithRow.then() callback.then() callback` (L272-L286) - Function
  - `src.modules.account.session.jwt.verifyRefreshWithRow.then() callback.then() callback.then() callback` (L281-L285) - Function
  - `src.modules.account.session.jwt.verifyRefreshToken` (L295-L296) - Class
  - `src.modules.account.session.jwt.verifyRefreshToken.then() callback` (L296-L296) - Function
  - `src.modules.account.session.jwt.then() callback.then() callback.then() callback` (L411-L411) - Function
  - `src.modules.account.session.jwt.TokenReuseError` (L490-L496) - Class
  - `src.modules.account.session.jwt.TokenReuseError.constructor` (L492-L495) - Constructor
  - `src.modules.account.session.jwt.reissueRotated` (L552-L586) - Class
  - `src.modules.account.session.jwt.reissueRotated.then() callback` (L557-L586) - Function
  - `src.modules.account.session.jwt.reissueRotated.then() callback.then() callback` (L566-L585) - Function
  - `src.modules.account.session.jwt.reissueRotated.then() callback.then() callback.then() callback` (L582-L583) - Function
  - `src.modules.account.session.jwt.resolveLostRotation` (L600-L641) - Class
  - `src.modules.account.session.jwt.resolveLostRotation.then() callback` (L605-L641) - Function
  - `src.modules.account.session.jwt.resolveLostRotation.then() callback.then() callback` (L638-L640) - Function
  - `src.modules.account.session.jwt.rotateRefreshToken` (L656-L673) - Class
  - `src.modules.account.session.jwt.rotateRefreshToken.then() callback` (L658-L673) - Function
  - `src.modules.account.session.jwt.rotateRefreshToken.then() callback.then() callback` (L668-L671) - Function
  - `src.modules.account.session.jwt.rememberOfRefreshToken` (L687-L696) - Class
  - `src.modules.account.session.jwt.rememberOfRefreshToken.then() callback` (L693-L693) - Function
  - `src.modules.account.session.jwt.rememberOfRefreshToken.catch() callback` (L695-L695) - Function
- `src/modules/account/session/key-ring.ts`
  - `src.modules.account.session.key-ring.keyForId` (L32-L33) - Class
  - `src.modules.account.session.key-ring.keyForId.ring.find() callback` (L33-L33) - Function

### Route Guard & Permission Projection
The kernel's live enforcement plane. It owns the AuthResolver/CredentialResolver contract (bearer, cookie, and SSE watchCookie streaming resolution), the permission projection that turns an AuthContext into a scoped Caller (callerInScope, staffRoleWithheld, findRule, holds), and the Express route guards (cookieGuard, requireSessionViaCookie, requirePermissionViaCookie) that wire resolution + projection onto the request and map misses/refusals to 401/403/503. This is the source of truth the contract pipeline reads through, guaranteeing the generated security model and the live guard agree.

**Related Classes/Methods**:

- `src.kernel.authentication.AuthResolver`:38-61
- `src.kernel.permissions.callerInScope`:619-636
- `src.kernel.middlewares.authorizations.cookieGuard`:853-906
- `src.kernel.middlewares.authorizations.requirePermissionViaCookie`:922-931

**Source Files:**

- `src/kernel/authentication.ts`
  - `src.kernel.authentication.StreamWatch` (L23-L31) - Interface
  - `src.kernel.authentication.AuthResolver` (L38-L61) - Interface
  - `src.kernel.authentication.ResolvedCredential` (L83-L86) - Interface
  - `src.kernel.authentication.CredentialResolver` (L89-L91) - Interface
  - `src.kernel.authentication.watchCookie` (L142-L143) - Class
  - `src.kernel.authentication.watchCookie.then() callback` (L143-L143) - Function
- `src/kernel/middlewares/authorizations.ts`
  - `src.kernel.middlewares.authorizations.SessionCookieRefusedError` (L783-L783) - Class
  - `src.kernel.middlewares.authorizations.cookieGuard` (L853-L906) - Class
  - `src.kernel.middlewares.authorizations.cookieGuard.cookieSessionGuard` (L865-L903) - Function
  - `src.kernel.middlewares.authorizations.cookieGuard.cookieSessionGuard.then() callback` (L881-L894) - Function
  - `src.kernel.middlewares.authorizations.cookieGuard.cookieSessionGuard.catch() callback` (L895-L902) - Function
  - `src.kernel.middlewares.authorizations.requirePermissionViaCookie` (L922-L931) - Class
  - `src.kernel.middlewares.authorizations.requirePermissionViaCookie.cookieGuard('requirePermissionViaCookieGuard') callback` (L928-L929) - Function
  - `src.kernel.middlewares.authorizations.requireSessionViaCookie` (L942-L949) - Class
  - `src.kernel.middlewares.authorizations.requireSessionViaCookie.cookieGuard('requireSessionViaCookieGuard') callback` (L943-L949) - Function
- `src/kernel/permissions.ts`
  - `src.kernel.permissions.callerInScope` (L619-L636) - Function
- `src/modules/account/session/auth-context.ts`
  - `src.modules.account.session.auth-context.SessionProof` (L16-L21) - Interface
  - `src.modules.account.session.auth-context.resolveProof` (L36-L82) - Class
  - `src.modules.account.session.auth-context.resolveProof.then() callback` (L40-L82) - Function
  - `src.modules.account.session.auth-context.resolveProof.then() callback.then() callback` (L43-L81) - Function
- `src/modules/account/session/cookie-strategy.ts`
  - `src.modules.account.session.cookie-strategy.findLiveRow` (L200-L210) - Class
  - `src.modules.account.session.cookie-strategy.findLiveRow.then() callback` (L205-L209) - Function
  - `src.modules.account.session.cookie-strategy.resolveSession` (L230-L281) - Class
  - `src.modules.account.session.cookie-strategy.resolveSession.then() callback` (L234-L281) - Function
  - `src.modules.account.session.cookie-strategy.resolveSession.then() callback.then() callback` (L239-L279) - Function
  - `src.modules.account.session.cookie-strategy.resolveSession.then() callback.then() callback.then() callback` (L262-L262) - Function
  - `src.modules.account.session.cookie-strategy.resolveSession.then() callback.then() callback.catch() callback` (L263-L265) - Function
  - `src.modules.account.session.cookie-strategy.watchSession` (L287-L306) - Class
  - `src.modules.account.session.cookie-strategy.watchSession.then() callback` (L288-L306) - Function
  - `src.modules.account.session.cookie-strategy.watchSession.then() callback.then() callback` (L292-L305) - Function
  - `src.modules.account.session.cookie-strategy.watchSession.then() callback.then() callback.ok.recheck` (L296-L303) - Method
  - `src.modules.account.session.cookie-strategy.watchSession.then() callback.then() callback.ok.recheck.resolveInLiveFamily('cookie') callback` (L301-L301) - Function
- `src/modules/account/session/family-liveness.ts`
  - `src.modules.account.session.family-liveness.resolveInLiveFamily` (L32-L77) - Class
  - `src.modules.account.session.family-liveness.resolveInLiveFamily.then() callback` (L44-L75) - Function
  - `src.modules.account.session.family-liveness.then() callback.then() callback` (L50-L50) - Function
  - `src.modules.account.session.family-liveness.resolveInLiveFamily.then() callback.then() callback` (L54-L54) - Function
  - `src.modules.account.session.family-liveness.resolveInLiveFamily.then() callback.catch() callback` (L63-L63) - Function
- `src/modules/account/session/jwt-strategy.ts`
  - `src.modules.account.session.jwt-strategy.<function>.then() callback` (L209-L210) - Function
  - `src.modules.account.session.jwt-strategy.resolveBearer` (L224-L241) - Class
  - `src.modules.account.session.jwt-strategy.resolveBearer.then() callback.resolveInLiveFamily('jwt') callback` (L234-L234) - Function
  - `src.modules.account.session.jwt-strategy.resolveBearer.then() callback` (L237-L240) - Function
  - `src.modules.account.session.jwt-strategy.watchRefreshCookie` (L248-L275) - Class
  - `src.modules.account.session.jwt-strategy.watchRefreshCookie.then() callback.then() callback` (L252-L269) - Function
  - `src.modules.account.session.jwt-strategy.watchRefreshCookie.then() callback.then() callback.ok.recheck` (L255-L267) - Method
  - `src.modules.account.session.jwt-strategy.watchRefreshCookie.then() callback.then() callback.ok.recheck.resolveInLiveFamily('jwt') callback` (L260-L264) - Function
  - `src.modules.account.session.jwt-strategy.watchRefreshCookie.then() callback` (L271-L274) - Function
- `src/modules/account/session/jwt.ts`
  - `src.modules.account.session.jwt.reissueRotated.then() callback.then() callback.liveness` (L573-L579) - Class
  - `src.modules.account.session.jwt.reissueRotated.then() callback.then() callback.liveness.resolveInLiveFamily('jwt') callback` (L577-L577) - Function
- `src/modules/account/session/listing.ts`
  - `src.modules.account.session.listing.listSessions.then() callback.rows` (L74-L80) - Class
  - `src.modules.account.session.listing.listSessions.then() callback.rows.allRows.filter() callback` (L75-L79) - Function
- `src/modules/account/session/mint-guard.ts`
  - `src.modules.account.session.mint-guard.StaleProofError` (L49-L55) - Class
  - `src.modules.account.session.mint-guard.StaleProofError.constructor` (L51-L54) - Constructor
- `src/modules/account/session/resolver.ts`
  - `src.modules.account.session.resolver.accountAuthResolver` (L24-L32) - Class
  - `src.modules.account.session.resolver.accountAuthResolver.fromBearer` (L25-L25) - Method
  - `src.modules.account.session.resolver.accountAuthResolver.fromCookie` (L26-L26) - Method
  - `src.modules.account.session.resolver.accountAuthResolver.watchCookie` (L27-L27) - Method
  - `src.modules.account.session.resolver.accountAuthResolver.cookieAuthenticates` (L28-L28) - Method
  - `src.modules.account.session.resolver.accountAuthResolver.clearDeadCookie` (L29-L31) - Method
