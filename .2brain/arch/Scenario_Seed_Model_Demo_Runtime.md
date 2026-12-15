---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Scenario_Seed_Model_Demo_Runtime
---

```mermaid
graph LR
    Persona_Credential_Model_Ephemeral_Demo_Boot["Persona Credential Model & Ephemeral Demo Boot"]
    HTTP_Controller_Request_Response_Infrastructure["HTTP Controller & Request/Response Infrastructure"]
    Module_Registry_Provider_Resolution["Module Registry & Provider Resolution"]
    Persona_Credential_Model_Ephemeral_Demo_Boot -- "Mounts the demo control surface (login, persona switch, mail-outbox, webhook-sink, reset) as extra routes on the shared HTTP layer" --> HTTP_Controller_Request_Response_Infrastructure
    Persona_Credential_Model_Ephemeral_Demo_Boot -- "Boots the real application and seeds persona accounts through the module registry's account repository" --> Module_Registry_Provider_Resolution
    HTTP_Controller_Request_Response_Infrastructure -- "Controller chain dispatches to module service methods which resolve interchangeable provider implementations at request time" --> Module_Registry_Provider_Resolution
    Module_Registry_Provider_Resolution -- "Mounts each module's route handlers which are built on the shared controller helpers and response serialisation" --> HTTP_Controller_Request_Response_Infrastructure
```

## Details

Defines the persona account catalogue (IDs, emails, state flags), the SeedLogin credential records, the personasSchema Zod validator over shared/scenarios/personas.generated.yaml, and the seedPasswords config slice that resolves each account's password from NODE_SEED_*_PASSWORD env variables with committed public fallbacks. Also hosts the demo runtime (run-server.ts) that boots the real application against an in-memory MongoDB, seeds it from the default scenario, and exposes the control surface for the paired frontend's dev server and e2e suite. The support doubles (ephemeral Mongo, mail log/outbox, webhook sink, development doubles) complete the self-contained, disposable demo profile.

### Persona Credential Model & Ephemeral Demo Boot
The core of the subsystem. Defines the persona account catalogue (the SEED_*_ID constants and SEED_IDS map), the SeedLogin credential records and seedCredentials builder, the personasSchema Zod validator over shared/scenarios/personas.generated.yaml, and the seedPasswords config slice that resolves each account's password from NODE_SEED_*_PASSWORD env variables with committed public fallbacks. It also hosts the demo runtime (run-server.ts) that boots the real application against an in-memory MongoDB, seeds it from the default scenario, and exposes the control surface for the paired frontend's dev server and e2e suite. The support doubles (ephemeral Mongo, mail log/outbox, webhook sink, development doubles) complete the self-contained, disposable demo profile.

**Related Classes/Methods**:

- `scenarios.accounts.seedCredentials`:129-135
- `scenarios.config.seedPasswords`:80-88

**Source Files:**

- `scenarios/accounts.ts`
  - `scenarios.accounts.SeedLogin` (L100-L109) - Interface
  - `scenarios.accounts.seedCredentials` (L129-L135) - Class
  - `scenarios.accounts.seedCredentials.<function>` (L129-L135) - Function
  - `scenarios.accounts.seedCredentials.<function>.PERSONA_NAMES.map() callback` (L132-L132) - Function
- `scenarios/config.ts`
  - `scenarios.config.passwordVariable` (L34-L35) - Class
  - `scenarios.config.passwordVariable.name.replaceAll() callback` (L35-L35) - Function
  - `scenarios.config.seedPasswords` (L80-L88) - Class
  - `scenarios.config.seedPasswords.PERSONA_NAMES.map() callback` (L85-L85) - Function
- `scenarios/personas-schema.ts`
  - `scenarios.personas-schema.personasSchema.accounts.PERSONA_NAMES.map() callback` (L50-L50) - Function
- `scenarios/run-server.ts`
  - `scenarios.run-server.waitUntilListening.poll` (L156-L164) - Class
  - `scenarios.run-server.poll.then() callback` (L158-L158) - Function
  - `scenarios.run-server.waitUntilListening.poll.then() callback` (L159-L163) - Function
  - `scenarios.run-server.then() callback.process.once() callback` (L178-L190) - Function
  - `scenarios.run-server.then() callback.process.once() callback.catch() callback` (L182-L188) - Function
  - `scenarios.run-server.then() callback.process.once() callback.then() callback` (L189-L189) - Function
  - `scenarios.run-server.then() callback.then() callback` (L268-L270) - Function
  - `scenarios.run-server.catch() callback` (L272-L275) - Function
- `scenarios/support/doubles/account/development.ts`
  - `scenarios.support.doubles.account.development.registerDevelopmentDouble` (L18-L20) - Class
  - `scenarios.support.doubles.account.development.registerDevelopmentDouble.registerOAuthProvider('fake') callback` (L19-L19) - Function
- `scenarios/support/doubles/mail-log.ts`
  - `scenarios.support.doubles.mail-log.logMailTransport` (L20-L37) - Class
  - `scenarios.support.doubles.mail-log.logMailTransport.delivers` (L21-L21) - Method
  - `scenarios.support.doubles.mail-log.logMailTransport.send` (L22-L36) - Method
  - `scenarios.support.doubles.mail-log.logMailTransport.send.then() callback` (L23-L35) - Function
- `scenarios/support/doubles/mail-outbox.ts`
  - `scenarios.support.doubles.mail-outbox.DemoOutboxEmail` (L17-L36) - Interface
  - `scenarios.support.doubles.mail-outbox.recordDemoEmail.lines.filter() callback` (L67-L67) - Function
  - `scenarios.support.doubles.mail-outbox.recordDemoEmail.lines.map() callback` (L68-L68) - Function
  - `scenarios.support.doubles.mail-outbox.outboxMailTransport` (L81-L87) - Class
  - `scenarios.support.doubles.mail-outbox.outboxMailTransport.delivers` (L82-L82) - Method
  - `scenarios.support.doubles.mail-outbox.outboxMailTransport.send` (L83-L86) - Method
- `scenarios/support/doubles/webhook-sink.ts`
  - `scenarios.support.doubles.webhook-sink.trustSinkCertificateAuthority` (L28-L41) - Class
  - `scenarios.support.doubles.webhook-sink.trustSinkCertificateAuthority.defaults.some() callback` (L35-L35) - Function
- `scenarios/support/ephemeral-mongo.ts`
  - `scenarios.support.ephemeral-mongo.EphemeralMongo` (L28-L33) - Interface
- `scenarios/support/ephemeral-mongod.ts`
  - `scenarios.support.ephemeral-mongod.toEphemeralMongo` (L34-L37) - Class
  - `scenarios.support.ephemeral-mongod.toEphemeralMongo.stop` (L36-L36) - Method
  - `scenarios.support.ephemeral-mongod.toEphemeralMongo.stop.then() callback` (L36-L36) - Function
  - `scenarios.support.ephemeral-mongod.startInProcessMongod.timeout` (L53-L65) - Class
  - `scenarios.support.ephemeral-mongod.startInProcessMongod.timeout.<function>` (L53-L65) - Function
  - `scenarios.support.ephemeral-mongod.startInProcessMongod.timeout.<function>.setTimeout() callback` (L55-L62) - Function
  - `scenarios.support.ephemeral-mongod.catch() callback` (L93-L96) - Function
- `scenarios/waves.ts`
  - `scenarios.waves.WaveEntry` (L11-L16) - Interface
  - `scenarios.waves.waveOrder.ready.filter() callback` (L36-L37) - Function
  - `scenarios.waves.waveOrder.ready` (L36-L38) - Class
  - `scenarios.waves.waveOrder.ready.filter() callback.every() callback` (L37-L37) - Function
- `src/app/config-routes.ts`
  - `src.app.config-routes.router.get('/config') callback.then() callback` (L37-L51) - Function
- `src/infrastructure/adapters/antibot-providers/altcha.ts`
  - `src.infrastructure.adapters.antibot-providers.altcha.issue` (L48-L62) - Class
  - `src.infrastructure.adapters.antibot-providers.altcha.issue.then() callback` (L59-L62) - Function
  - `src.infrastructure.adapters.antibot-providers.altcha.altchaProvider` (L135-L151) - Class
  - `src.infrastructure.adapters.antibot-providers.altcha.altchaProvider.publicParameters` (L141-L141) - Method
  - `src.infrastructure.adapters.antibot-providers.altcha.altchaProvider.verify` (L143-L150) - Method
  - `src.infrastructure.adapters.antibot-providers.altcha.altchaProvider.verify.catch() callback` (L144-L150) - Function
- `src/infrastructure/adapters/antibot-providers/index.ts`
  - `src.infrastructure.adapters.antibot-providers.index.IssuedChallenge` (L23-L27) - Interface
  - `src.infrastructure.adapters.antibot-providers.index.ChallengeParameters` (L30-L44) - Interface
  - `src.infrastructure.adapters.antibot-providers.index.HumanChallengeProvider` (L55-L87) - Interface
  - `src.infrastructure.adapters.antibot-providers.index.HumanChallengeProvider.publicParameters` (L68-L68) - Method
  - `src.infrastructure.adapters.antibot-providers.index.HumanChallengeProvider.issueChallenge` (L77-L77) - Method
  - `src.infrastructure.adapters.antibot-providers.index.HumanChallengeProvider.verify` (L86-L86) - Method
- `src/infrastructure/adapters/antibot-providers/none.ts`
  - `src.infrastructure.adapters.antibot-providers.none.noneProvider` (L11-L15) - Class
  - `src.infrastructure.adapters.antibot-providers.none.noneProvider.publicParameters` (L13-L13) - Method
  - `src.infrastructure.adapters.antibot-providers.none.noneProvider.verify` (L14-L14) - Method
- `src/infrastructure/adapters/antibot-providers/turnstile.ts`
  - `src.infrastructure.adapters.antibot-providers.turnstile.turnstileProvider` (L112-L126) - Class
  - `src.infrastructure.adapters.antibot-providers.turnstile.turnstileProvider.publicParameters` (L114-L117) - Method
  - `src.infrastructure.adapters.antibot-providers.turnstile.turnstileProvider.verify.catch() callback` (L119-L125) - Function
- `src/infrastructure/adapters/antibot.ts`
  - `src.infrastructure.adapters.antibot.checkEmailPolicy` (L107-L140) - Class
  - `src.infrastructure.adapters.antibot.checkEmailPolicy.then() callback` (L108-L140) - Function
  - `src.infrastructure.adapters.antibot.checkEmailPolicy.then() callback.then() callback` (L139-L139) - Function
- `src/infrastructure/adapters/config.ts`
  - `src.infrastructure.adapters.config.mailConfig` (L29-L67) - Class
  - `src.infrastructure.adapters.config.mailConfig.check` (L53-L66) - Method
  - `src.infrastructure.adapters.config.mailConfig.check.SMTP_COMPANIONS.filter() callback` (L58-L58) - Function
  - `src.infrastructure.adapters.config.outboundConfig` (L158-L167) - Class
  - `src.infrastructure.adapters.config.outboundConfig.check` (L163-L166) - Method
  - `src.infrastructure.adapters.config.outboundConfig.check.config.NODE_OUTBOUND_ALLOWED_PORTS.filter() callback` (L165-L165) - Function
  - `src.infrastructure.adapters.config.outboundConfig.check.map() callback` (L166-L166) - Function
  - `src.infrastructure.adapters.config.antibotConfig` (L173-L203) - Class
  - `src.infrastructure.adapters.config.antibotConfig.check` (L185-L202) - Method
- `src/infrastructure/adapters/mail-transports.ts`
  - `src.infrastructure.adapters.mail-transports.OutgoingMail` (L28-L40) - Interface
  - `src.infrastructure.adapters.mail-transports.MailTransportAdapter` (L43-L62) - Interface
  - `src.infrastructure.adapters.mail-transports.smtpTransport` (L67-L70) - Class
  - `src.infrastructure.adapters.mail-transports.smtpTransport.delivers` (L68-L68) - Method
  - `src.infrastructure.adapters.mail-transports.smtpTransport.send` (L69-L69) - Method
  - `src.infrastructure.adapters.mail-transports.smtpTransport.send.then() callback` (L69-L69) - Function
- `src/infrastructure/adapters/mailer.ts`
  - `src.infrastructure.adapters.mailer.renderMessage` (L60-L108) - Class
  - `src.infrastructure.adapters.mailer.renderMessage.then() callback` (L85-L108) - Function
  - `src.infrastructure.adapters.mailer.sendTemplatedEmail` (L124-L176) - Class
  - `src.infrastructure.adapters.mailer.sendTemplatedEmail.withSpan('email.send') callback` (L130-L175) - Function
  - `src.infrastructure.adapters.mailer.withSpan('email.send') callback.then() callback` (L153-L159) - Function
  - `src.infrastructure.adapters.mailer.sendTemplatedEmail.withSpan('email.send') callback.then() callback.render` (L158-L158) - Method
  - `src.infrastructure.adapters.mailer.sendTemplatedEmail.withSpan('email.send') callback.then() callback` (L161-L169) - Function
  - `src.infrastructure.adapters.mailer.EmailContent` (L184-L196) - Interface
- `src/infrastructure/adapters/smtp-transport.ts`
  - `src.infrastructure.adapters.smtp-transport.sendBySmtp` (L112-L113) - Class
  - `src.infrastructure.adapters.smtp-transport.sendBySmtp.then() callback` (L113-L113) - Function
- `src/infrastructure/adapters/top-app-frame.ts`
  - `src.infrastructure.adapters.top-app-frame.AppFrame` (L17-L24) - Interface
- `src/infrastructure/config/define.ts`
  - `src.infrastructure.config.define.FieldInfo` (L26-L33) - Interface
  - `src.infrastructure.config.define.SliceProblems` (L36-L43) - Interface
  - `src.infrastructure.config.define.ConfigSlice` (L46-L58) - Interface
  - `src.infrastructure.config.define.ConfigSlice.inspect` (L57-L57) - Method
  - `src.infrastructure.config.define.ConfigError` (L77-L83) - Class
  - `src.infrastructure.config.define.ConfigError.constructor` (L79-L82) - Constructor
  - `src.infrastructure.config.define.presenceBroken` (L145-L157) - Class
  - `src.infrastructure.config.define.presenceBroken.members` (L147-L147) - Class
  - `src.infrastructure.config.define.presenceBroken.members.filter() callback` (L147-L147) - Function
  - `src.infrastructure.config.define.presenceBroken.members.some() callback` (L151-L154) - Function
  - `src.infrastructure.config.define.describeShape` (L160-L165) - Class
  - `src.infrastructure.config.define.describeShape.map() callback` (L161-L165) - Function
  - `src.infrastructure.config.define.ConfigDefinition` (L194-L204) - Interface
  - `src.infrastructure.config.define.ConfigDefinition.check` (L203-L203) - Method
  - `src.infrastructure.config.define.presenceProblems.presence.info.filter() callback` (L219-L223) - Function
  - `src.infrastructure.config.define.presenceProblems.presence.map() callback` (L225-L225) - Function
  - `src.infrastructure.config.define.slice` (L241-L254) - Class
  - `src.infrastructure.config.define.defineConfig.slice.inspect` (L244-L253) - Method
  - `src.infrastructure.config.define.configProblems.all` (L295-L295) - Class
  - `src.infrastructure.config.define.configProblems.all.slices.map() callback` (L295-L295) - Function
  - `src.infrastructure.config.define.configProblems.merged` (L300-L302) - Class
  - `src.infrastructure.config.define.configProblems.merged.all.flatMap() callback` (L301-L301) - Function
  - `src.infrastructure.config.define.configProblems.invalid.merged() callback` (L304-L304) - Function
  - `src.infrastructure.config.define.configProblems.presence.merged() callback` (L305-L305) - Function
  - `src.infrastructure.config.define.configProblems.checks.merged() callback` (L306-L306) - Function
  - `src.infrastructure.config.define.assertConfigIn.clauses` (L319-L325) - Class
  - `src.infrastructure.config.define.assertConfigIn.clauses.filter() callback` (L325-L325) - Function
  - `src.infrastructure.config.define.defineProbe` (L369-L370) - Class
  - `src.infrastructure.config.define.defineProbe.check` (L370-L370) - Method
- `src/infrastructure/config/fields.ts`
  - `src.infrastructure.config.fields.Presence` (L59-L80) - Interface
  - `src.infrastructure.config.fields.Field` (L85-L92) - Interface
  - `src.infrastructure.config.fields.CommonOptions` (L95-L100) - Interface
  - `src.infrastructure.config.fields.BuildOptions` (L121-L126) - Interface
  - `src.infrastructure.config.fields.build` (L138-L151) - Function
  - `src.infrastructure.config.fields.build.rule` (L144-L144) - Class
  - `src.infrastructure.config.fields.build.rule.transform() callback` (L144-L144) - Function
  - `src.infrastructure.config.fields.RangeOptions` (L154-L161) - Interface
  - `src.infrastructure.config.fields.int` (L200-L211) - Function
  - `src.infrastructure.config.fields.int.transform() callback` (L207-L207) - Function
  - `src.infrastructure.config.fields.decimal` (L220-L236) - Function
  - `src.infrastructure.config.fields.decimal.transform() callback` (L232-L232) - Function
  - `src.infrastructure.config.fields.flag` (L245-L259) - Function
  - `src.infrastructure.config.fields.choice` (L276-L300) - Function
  - `src.infrastructure.config.fields.choice.transform() callback` (L284-L284) - Function
  - `src.infrastructure.config.fields.choice.z.custom() callback` (L292-L294) - Function
  - `src.infrastructure.config.fields.choice.error` (L295-L295) - Method
  - `src.infrastructure.config.fields.TextOptions` (L315-L320) - Interface
  - `src.infrastructure.config.fields.text` (L329-L335) - Function
  - `src.infrastructure.config.fields.text.transform() callback` (L332-L332) - Function
  - `src.infrastructure.config.fields.email` (L344-L349) - Function
  - `src.infrastructure.config.fields.timeZone` (L384-L396) - Function
  - `src.infrastructure.config.fields.timeZone.transform() callback` (L388-L393) - Function
  - `src.infrastructure.config.fields.currency` (L406-L418) - Function
  - `src.infrastructure.config.fields.currency.transform() callback` (L410-L415) - Function
  - `src.infrastructure.config.fields.country` (L432-L441) - Class
  - `src.infrastructure.config.fields.country.transform() callback` (L434-L439) - Function
  - `src.infrastructure.config.fields.locale` (L454-L465) - Function
  - `src.infrastructure.config.fields.locale.transform() callback` (L458-L462) - Function
  - `src.infrastructure.config.fields.locales` (L473-L480) - Class
  - `src.infrastructure.config.fields.locales.superRefine() callback` (L475-L478) - Function
  - `src.infrastructure.config.fields.locales.superRefine() callback.members.every() callback` (L476-L476) - Function
  - `src.infrastructure.config.fields.CsvOptions` (L504-L509) - Interface
  - `src.infrastructure.config.fields.listRule` (L518-L524) - Class
  - `src.infrastructure.config.fields.listRule.transform() callback` (L519-L523) - Function
  - `src.infrastructure.config.fields.listRule.transform() callback.map() callback` (L522-L522) - Function
  - `src.infrastructure.config.fields.listRule.transform() callback.filter() callback` (L523-L523) - Function
  - `src.infrastructure.config.fields.csv` (L531-L535) - Class
  - `src.infrastructure.config.fields.csv.listRule() callback` (L533-L533) - Function
  - `src.infrastructure.config.fields.countries` (L543-L550) - Class
  - `src.infrastructure.config.fields.countries.listRule() callback` (L545-L545) - Function
  - `src.infrastructure.config.fields.countries.superRefine() callback` (L545-L548) - Function
  - `src.infrastructure.config.fields.countries.superRefine() callback.members.every() callback` (L546-L546) - Function
  - `src.infrastructure.config.fields.keyRing` (L558-L562) - Class
  - `src.infrastructure.config.fields.keyRing.listRule() callback` (L560-L560) - Function
- `src/infrastructure/config/store.ts`
  - `src.infrastructure.config.store.StoreState` (L24-L37) - Interface
  - `src.infrastructure.config.store.overrideEnvironment.before` (L118-L120) - Class
  - `src.infrastructure.config.store.overrideEnvironment.before.map() callback` (L119-L119) - Function
- `src/infrastructure/http/config.ts`
  - `src.infrastructure.http.config.rateLimitBudgetConfig.shape.budgets.map() callback` (L117-L120) - Function
- `src/infrastructure/http/middlewares/cache.ts`
  - `src.infrastructure.http.middlewares.cache.CachedResponse` (L43-L50) - Interface
- `src/infrastructure/http/middlewares/human-challenge.ts`
  - `src.infrastructure.http.middlewares.human-challenge.humanChallengeGate` (L36-L64) - Class
  - `src.infrastructure.http.middlewares.human-challenge.humanChallengeGate.then() callback` (L55-L61) - Function
  - `src.infrastructure.http.middlewares.human-challenge.humanChallengeGate.catch() callback` (L63-L63) - Function
- `src/infrastructure/http/middlewares/idempotency-model.ts`
  - `src.infrastructure.http.middlewares.idempotency-model.IdempotencyRecordDocument` (L28-L43) - Interface
- `src/infrastructure/http/middlewares/idempotency.ts`
  - `src.infrastructure.http.middlewares.idempotency.DoNotRetrySubject` (L138-L143) - Interface
  - `src.infrastructure.http.middlewares.idempotency.OutcomeUnknownFacts` (L149-L158) - Interface
  - `src.infrastructure.http.middlewares.idempotency.replayedHeadersOf` (L226-L232) - Class
  - `src.infrastructure.http.middlewares.idempotency.replayedHeadersOf.REPLAYED_HEADERS.flatMap() callback` (L228-L231) - Function
  - `src.infrastructure.http.middlewares.idempotency.armOutcomeCapture.record.write` (L421-L453) - Class
  - `src.infrastructure.http.middlewares.idempotency.armOutcomeCapture.record.write.then() callback` (L438-L438) - Function
  - `src.infrastructure.http.middlewares.idempotency.armOutcomeCapture.record.write.catch() callback` (L439-L453) - Function
- `src/infrastructure/http/middlewares/method-not-allowed.ts`
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.matching` (L38-L40) - Class
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.matching.routes.filter() callback` (L39-L39) - Function
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.fewest` (L46-L46) - Class
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.fewest.matching.map() callback` (L46-L46) - Function
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.mostParameters` (L47-L47) - Class
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.mostParameters.matching.map() callback` (L47-L47) - Function
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.counted` (L49-L51) - Class
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.counted.matching.filter() callback` (L50-L50) - Function
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.methods` (L52-L52) - Class
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.methods.counted.flatMap() callback` (L52-L52) - Function
- `src/infrastructure/http/middlewares/upload.ts`
  - `src.infrastructure.http.middlewares.upload.resolveUploadDestination` (L72-L94) - Class
  - `src.infrastructure.http.middlewares.upload.resolveUploadDestination.then() callback` (L92-L92) - Function
  - `src.infrastructure.http.middlewares.upload.resolveUploadDestination.catch() callback` (L93-L93) - Function
  - `src.infrastructure.http.middlewares.upload.UnsupportedUploadTypeError` (L140-L140) - Class
  - `src.infrastructure.http.middlewares.upload.validateUploadedImages.then() callback.rejected` (L311-L315) - Class
  - `src.infrastructure.http.middlewares.upload.validateUploadedImages.then() callback.rejected.paths.filter() callback` (L312-L314) - Function
  - `src.infrastructure.http.middlewares.upload.validateUploadedImages.then() callback.rejected.map() callback` (L335-L335) - Function
  - `src.infrastructure.http.middlewares.upload.quarantineUploadedImages.then() callback.failed` (L457-L457) - Class
  - `src.infrastructure.http.middlewares.upload.quarantineUploadedImages.then() callback.failed.results.find() callback` (L457-L457) - Function
  - `src.infrastructure.http.middlewares.upload.quarantineUploadedImages.then() callback.keys` (L463-L469) - Class
  - `src.infrastructure.http.middlewares.upload.quarantineUploadedImages.then() callback.keys.results.map() callback` (L468-L468) - Function
- `src/infrastructure/observability/tracer.ts`
  - `src.infrastructure.observability.tracer.withSpan` (L42-L83) - Class
  - `src.infrastructure.observability.tracer.withSpan.tracer.startActiveSpan() callback` (L49-L82) - Function
  - `src.infrastructure.observability.tracer.tracer.startActiveSpan() callback.then() callback` (L60-L60) - Function
  - `src.infrastructure.observability.tracer.withSpan.tracer.startActiveSpan() callback.then() callback` (L71-L80) - Function
- `src/infrastructure/persistence/factories.ts`
  - `src.infrastructure.persistence.factories.FactoryIdentity` (L16-L23) - Interface
- `src/infrastructure/persistence/search.ts`
  - `src.infrastructure.persistence.search.PaginationInput` (L11-L19) - Interface
  - `src.infrastructure.persistence.search.PaginationResult` (L22-L26) - Interface
  - `src.infrastructure.persistence.search.PaginatedMeta` (L29-L34) - Interface
  - `src.infrastructure.persistence.search.SortSchema` (L220-L223) - Interface
- `src/modules/account/session/account-view.ts`
  - `src.modules.account.session.account-view.modelVersion` (L46-L46) - Class
  - `src.modules.account.session.account-view.modelVersion.PERMISSION_RULES.map() callback` (L46-L46) - Function
- `src/modules/account/session/config.ts`
  - `src.modules.account.session.config.sessionConfig.check` (L115-L122) - Method
- `src/modules/account/session/listing.ts`
  - `src.modules.account.session.listing.listSessions.then() callback.current` (L82-L84) - Class
  - `src.modules.account.session.listing.listSessions.then() callback.current.map() callback` (L83-L83) - Function
  - `src.modules.account.session.listing.listSessions.then() callback.current.rows.filter() callback` (L83-L83) - Function
- `src/modules/account/two-factor/methods/email.ts`
  - `src.modules.account.two-factor.methods.email.emailMethod.available` (L99-L99) - Method
- `src/modules/antibot/service.ts`
  - `src.modules.antibot.service.antibotService` (L26-L38) - Class
  - `src.modules.antibot.service.antibotService.config` (L27-L37) - Method
  - `src.modules.antibot.service.antibotService.config.then() callback` (L30-L37) - Function
- `src/modules/audit-logs/model.ts`
  - `src.modules.audit-logs.model.AuditLogDocument` (L60-L62) - Interface

### HTTP Controller & Request/Response Infrastructure
The shared HTTP surface the demo runtime serves through. Provides the four-step controller helpers (read input, validate, call one service method, branch on the result, catch), the request body/query parsing and capped-body readers, the ResponseSuccess/ResponseReject/ResponseNeutral envelope types, the precondition/tag helpers, the SSE stream helper, and the shared Zod schema fragments. This is the contract-first request/response layer that every module controller — and therefore the demo's control surface — is built on.

**Related Classes/Methods**:

- `src.infrastructure.http.response.ResponseSuccess`:33-40
- `src.infrastructure.http.read-capped-body.readCappedJson`:67-68
- `src.infrastructure.http.preconditions.tagsOf`

**Source Files:**

- `src/infrastructure/http/controller.ts`
  - `src.infrastructure.http.controller.parseBody.flagged` (L129-L129) - Class
  - `src.infrastructure.http.controller.parseBody.flagged.refusals.map() callback` (L129-L129) - Function
- `src/infrastructure/http/preconditions.ts`
  - `src.infrastructure.http.preconditions.tagsOf` (L29-L29) - Class
  - `src.infrastructure.http.preconditions.tagsOf.map() callback` (L29-L29) - Function
- `src/infrastructure/http/read-capped-body.ts`
  - `src.infrastructure.http.read-capped-body.readCappedText` (L51-L57) - Class
  - `src.infrastructure.http.read-capped-body.readCappedText.then() callback` (L54-L55) - Function
  - `src.infrastructure.http.read-capped-body.readCappedJson` (L67-L68) - Class
  - `src.infrastructure.http.read-capped-body.readCappedJson.then() callback` (L68-L68) - Function
- `src/infrastructure/http/request.ts`
  - `src.infrastructure.http.request.parseFormCsvList` (L76-L84) - Class
  - `src.infrastructure.http.request.parseFormCsvList.entries.every() callback` (L78-L78) - Function
  - `src.infrastructure.http.request.parseFormCsvList.tokens` (L79-L82) - Class
  - `src.infrastructure.http.request.parseFormCsvList.tokens.entries.flatMap() callback` (L80-L80) - Function
  - `src.infrastructure.http.request.parseFormCsvList.tokens.map() callback` (L81-L81) - Function
  - `src.infrastructure.http.request.parseFormCsvList.tokens.filter() callback` (L82-L82) - Function
  - `src.infrastructure.http.request.readInput.sources.map() callback` (L261-L262) - Function
  - `src.infrastructure.http.request.readInput.sources` (L261-L263) - Class
  - `src.infrastructure.http.request.readInput.stated` (L301-L303) - Class
  - `src.infrastructure.http.request.readInput.stated.sources.map() callback` (L302-L302) - Function
  - `src.infrastructure.http.request.readInput.stated.filter() callback` (L303-L303) - Function
  - `src.infrastructure.http.request.readInput.undecoded` (L309-L309) - Class
  - `src.infrastructure.http.request.readInput.undecoded.stated.find() callback` (L309-L309) - Function
- `src/infrastructure/http/response.ts`
  - `src.infrastructure.http.response.ResponseNeutral` (L22-L27) - Interface
  - `src.infrastructure.http.response.ResponseSuccess` (L33-L40) - Interface
  - `src.infrastructure.http.response.ResponseReject` (L61-L74) - Interface
  - `src.infrastructure.http.response.retryAfterOf` (L339-L342) - Class
  - `src.infrastructure.http.response.retryAfterOf.rejection.errors.map() callback` (L341-L341) - Function
  - `src.infrastructure.http.response.retryAfterOf.find() callback` (L342-L342) - Function
- `src/infrastructure/http/schemas.ts`
  - `src.infrastructure.http.schemas.optionalBooleanSchema` (L136-L139) - Class
  - `src.infrastructure.http.schemas.optionalBooleanSchema.z.preprocess() callback` (L137-L137) - Function
- `src/infrastructure/http/sse.ts`
  - `src.infrastructure.http.sse.openSseStream.reverifyTimer` (L156-L162) - Class
  - `src.infrastructure.http.sse.openSseStream.reverifyTimer.setInterval() callback` (L156-L162) - Function
  - `src.infrastructure.http.sse.openSseStream.reverifyTimer.setInterval() callback.then() callback` (L158-L160) - Function
- `src/modules/account/oauth/providers/client.ts`
  - `src.modules.account.oauth.providers.client.providerFetch` (L26-L45) - Class
  - `src.modules.account.oauth.providers.client.providerFetch.signal.filter() callback` (L32-L32) - Function
  - `src.modules.account.oauth.providers.client.providerFetch.then() callback` (L36-L44) - Function
  - `src.modules.account.oauth.providers.client.providerFetch.then() callback.then() callback` (L38-L43) - Function
- `src/modules/account/oauth/providers/github.ts`
  - `src.modules.account.oauth.providers.github.githubApiGet` (L51-L64) - Class
  - `src.modules.account.oauth.providers.github.githubApiGet.then() callback` (L61-L64) - Function
- `src/modules/account/services/breached-passwords/index.ts`
  - `src.modules.account.services.breached-passwords.index.bundledList` (L31-L35) - Class
  - `src.modules.account.services.breached-passwords.index.bundledList.filter() callback` (L34-L34) - Function
  - `src.modules.account.services.breached-passwords.index.checkHibpRange` (L57-L100) - Class
  - `src.modules.account.services.breached-passwords.index.checkHibpRange.then() callback` (L80-L90) - Function
  - `src.modules.account.services.breached-passwords.index.checkHibpRange.then() callback.match` (L81-L88) - Class
  - `src.modules.account.services.breached-passwords.index.checkHibpRange.then() callback.match.map() callback` (L83-L83) - Function
  - `src.modules.account.services.breached-passwords.index.checkHibpRange.then() callback.match.find() callback` (L88-L88) - Function
  - `src.modules.account.services.breached-passwords.index.checkHibpRange.catch() callback` (L91-L99) - Function
- `src/modules/account/services/export.ts`
  - `src.modules.account.services.export.eraseExports` (L277-L283) - Class
  - `src.modules.account.services.export.eraseExports.then() callback` (L281-L282) - Function
  - `src.modules.account.services.export.eraseExports.then() callback.<function>` (L281-L282) - Function
  - `src.modules.account.services.export.eraseExports.then() callback.<function>.files.map() callback` (L282-L282) - Function
  - `src.modules.account.services.export.eraseExports.then() callback.<function>.then() callback` (L282-L282) - Function
- `src/modules/account/services/oauth.ts`
  - `src.modules.account.services.oauth.listOAuthLinks` (L451-L460) - Class
  - `src.modules.account.services.oauth.listOAuthLinks.then() callback` (L455-L459) - Function
  - `src.modules.account.services.oauth.listOAuthLinks.then() callback.map() callback` (L456-L459) - Function
- `src/modules/account/services/sessions.ts`
  - `src.modules.account.services.sessions.eraseSessionsAndTokens` (L62-L65) - Class
  - `src.modules.account.services.sessions.eraseSessionsAndTokens.then() callback` (L65-L65) - Function
- `src/modules/account/services/two-factor-enrollment.ts`
  - `src.modules.account.services.two-factor-enrollment.writeRemoval.lostAuthenticator` (L107-L108) - Class
  - `src.modules.account.services.two-factor-enrollment.writeRemoval.lostAuthenticator.user.twoFactorMethods.every() callback` (L108-L108) - Function
  - `src.modules.account.services.two-factor-enrollment.twoFactorStatus.withOwnAccount() callback.enrolledNames` (L147-L147) - Class
  - `src.modules.account.services.two-factor-enrollment.twoFactorStatus.withOwnAccount() callback.enrolledNames.enrolled.map() callback` (L147-L147) - Function
  - `src.modules.account.services.two-factor-enrollment.confirmTwoFactorMethod.outcome.withOwnAccount() callback.entry` (L342-L342) - Class
  - `src.modules.account.services.two-factor-enrollment.confirmTwoFactorMethod.outcome.withOwnAccount() callback.entry.user.twoFactorMethods.find() callback` (L342-L342) - Function
  - `src.modules.account.services.two-factor-enrollment.removeTwoFactorMethod.outcome.withVerifiedCode() callback.hadAuthenticator.user.twoFactorMethods.some() callback` (L504-L505) - Function
  - `src.modules.account.services.two-factor-enrollment.removeTwoFactorMethod.outcome.withVerifiedCode() callback.hadAuthenticator` (L504-L506) - Class
  - `src.modules.account.services.two-factor-enrollment.disableTwoFactor.outcome.withVerifiedCode() callback.hadAuthenticator.user.twoFactorMethods.some() callback` (L563-L564) - Function
  - `src.modules.account.services.two-factor-enrollment.disableTwoFactor.outcome.withVerifiedCode() callback.hadAuthenticator` (L563-L565) - Class

### Module Registry & Provider Resolution
The composition seam the demo runtime boots against. Turns the generated module list into a running application: the kernel module registry (manifest, ImageTarget, ModuleConsumer, TranslatableTarget declarations and the personal-data resolver hooks), the generic named ProviderRegistry (private and globalThis-shared) that backs interchangeable implementations (antibot, analytics, OAuth) and the development doubles, and the account module's manifest/repository that the seeded personas are written through. This is the 'app tier sees every module, infrastructure sees none' boundary that the disposable profile exercises end-to-end.

**Related Classes/Methods**:

- `src.modules.account.oauth.providers.index.registry`:25-28
- `src.infrastructure.runtime.provider-registry.ProviderRegistry`:17-34
- `src.modules.account.repository.insert`:54-56

**Source Files:**

- `src/infrastructure/runtime/provider-registry.ts`
  - `src.infrastructure.runtime.provider-registry.ProviderRegistry` (L17-L34) - Interface
  - `src.infrastructure.runtime.provider-registry.ProviderRegistry.register` (L23-L23) - Method
  - `src.infrastructure.runtime.provider-registry.ProviderRegistry.names` (L26-L26) - Method
  - `src.infrastructure.runtime.provider-registry.ProviderRegistry.resolve` (L33-L33) - Method
  - `src.infrastructure.runtime.provider-registry.registryOver` (L41-L47) - Class
  - `src.infrastructure.runtime.provider-registry.registryOver.register` (L42-L44) - Method
  - `src.infrastructure.runtime.provider-registry.registryOver.names` (L45-L45) - Method
  - `src.infrastructure.runtime.provider-registry.registryOver.resolve` (L46-L46) - Method
- `src/kernel/registry.ts`
  - `src.kernel.registry.resolvePersonalDataSections` (L807-L812) - Class
  - `src.kernel.registry.resolvePersonalDataSections.appModules.flatMap() callback` (L810-L811) - Function
  - `src.kernel.registry.resolvePersonalDataErasers` (L846-L851) - Class
  - `src.kernel.registry.resolvePersonalDataErasers.flatMap() callback` (L849-L850) - Function
  - `src.kernel.registry.resolvePersonalDataMinimisers` (L860-L865) - Class
  - `src.kernel.registry.resolvePersonalDataMinimisers.flatMap() callback` (L863-L864) - Function
- `src/modules/account/module.ts`
  - `src.modules.account.module.onRegistered` (L69-L73) - Class
  - `src.modules.account.module.onRegistered.modules.flatMap() callback` (L72-L72) - Function
- `src/modules/account/oauth/providers/github.ts`
  - `src.modules.account.oauth.providers.github.identityOf.primary` (L83-L83) - Class
  - `src.modules.account.oauth.providers.github.identityOf.primary.emails.find() callback` (L83-L83) - Function
- `src/modules/account/oauth/providers/index.ts`
  - `src.modules.account.oauth.providers.index.registry` (L25-L28) - Class
  - `src.modules.account.oauth.providers.index.registry.google` (L26-L26) - Method
  - `src.modules.account.oauth.providers.index.registry.github` (L27-L27) - Method
  - `src.modules.account.oauth.providers.index.enabledProviders` (L35-L36) - Class
  - `src.modules.account.oauth.providers.index.enabledProviders.filter() callback` (L36-L36) - Function
- `src/modules/account/repository.ts`
  - `src.modules.account.repository.insert` (L54-L56) - Class
  - `src.modules.account.repository.insert.then() callback` (L56-L56) - Function
  - `src.modules.account.repository.insertSession` (L159-L160) - Class
  - `src.modules.account.repository.insertSession.then() callback` (L160-L160) - Function
  - `src.modules.account.repository.touchSession` (L212-L227) - Class
  - `src.modules.account.repository.touchSession.then() callback` (L227-L227) - Function
  - `src.modules.account.repository.removeSessionByHash` (L260-L264) - Class
  - `src.modules.account.repository.removeSessionByHash.then() callback` (L264-L264) - Function
  - `src.modules.account.repository.spendVerificationToken` (L565-L573) - Class
  - `src.modules.account.repository.spendVerificationToken.then() callback` (L573-L573) - Function
