---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Fixture_Seeding_Development_Doubles
---

```mermaid
graph LR
    Seeding_Primitive_Per_Module_Fixture_Entry_Points["Seeding Primitive & Per-Module Fixture Entry Points"]
    Media_Storage_Outbound_Fetch_Adapters["Media Storage & Outbound-Fetch Adapters"]
    Human_Challenge_Anti_Bot_Provider_Port_HTTP_Hardening["Human-Challenge (Anti-Bot) Provider Port & HTTP Hardening"]
    Seeding_Primitive_Per_Module_Fixture_Entry_Points -- "Writes opaque image URL handles that the ImageStore port later resolves" --> Media_Storage_Outbound_Fetch_Adapters
    Media_Storage_Outbound_Fetch_Adapters -- "Consumes shared body-capping utilities for safe outbound fetch" --> Human_Challenge_Anti_Bot_Provider_Port_HTTP_Hardening
```

## Details

The domain-agnostic seeding primitive every scenario module writes fixtures through, plus the development/test doubles that stand in for real infrastructure (Mongo, mail, broker) and the per-module seed functions the runner drives during a seed pass. Includes a thin structural SeedRepository contract with insertIfAbsent (create-or-skip by pinned _id), per-module seed entry points collected into a generated moduleFixtures table scheduled in dependency waves, and the doubles layer (EphemeralMongo, log/outbox mail transports, live-broker gate).

### Seeding Primitive & Per-Module Fixture Entry Points
The domain-agnostic seeding contract and the per-module seed functions the runner drives during a seed pass. SeedRepository<TFixture> is a structural slice (just findById + create) that every module's repository satisfies, so seeding never knows about any one domain. insertIfAbsent performs create-or-skip by pinned _id (deliberately create, not upsert, so pre-save hooks like password hashing still run, and existing rows are never rewritten). Each scenario module defines its own seed function that maps its pinned fixtures through insertIfAbsent against its own repository, and exports a moduleFixture entry that codegen collects into the generated moduleFixtures table scheduled in dependency waves.

**Related Classes/Methods**:

- `scenarios.seed.insertIfAbsent`:37-43
- `scenarios.notes.seedNoteCollection`:70-71

**Source Files:**

- `scenarios/notes.ts`
  - `scenarios.notes.seedNoteCollection` (L70-L71) - Class
  - `scenarios.notes.seedNoteCollection.noteFixtures.map() callback` (L71-L71) - Function
- `scenarios/run-server.ts`
  - `scenarios.run-server.then() callback.process.once() callback` (L175-L187) - Function
- `scenarios/seed.ts`
  - `scenarios.seed.SeedRepository` (L19-L24) - Interface
  - `scenarios.seed.insertIfAbsent` (L37-L43) - Class
  - `scenarios.seed.insertIfAbsent.then() callback` (L41-L42) - Function
  - `scenarios.seed.insertIfAbsent.then() callback.then() callback` (L42-L42) - Function
- `scenarios/support/doubles/mail-log.ts`
  - `scenarios.support.doubles.mail-log.logMailTransport` (L20-L37) - Class
  - `scenarios.support.doubles.mail-log.logMailTransport.delivers` (L21-L21) - Method
  - `scenarios.support.doubles.mail-log.logMailTransport.send` (L22-L36) - Method
  - `scenarios.support.doubles.mail-log.logMailTransport.send.then() callback` (L23-L35) - Function
- `scenarios/support/doubles/mail-outbox.ts`
  - `scenarios.support.doubles.mail-outbox.outboxMailTransport` (L81-L87) - Class
  - `scenarios.support.doubles.mail-outbox.outboxMailTransport.delivers` (L82-L82) - Method
  - `scenarios.support.doubles.mail-outbox.outboxMailTransport.send` (L83-L86) - Method
- `scenarios/support/ephemeral-mongo.ts`
  - `scenarios.support.ephemeral-mongo.EphemeralMongo` (L28-L33) - Interface
- `scenarios/support/ephemeral-mongod.ts`
  - `scenarios.support.ephemeral-mongod.toEphemeralMongo` (L34-L37) - Class
  - `scenarios.support.ephemeral-mongod.toEphemeralMongo.stop` (L36-L36) - Method
  - `scenarios.support.ephemeral-mongod.toEphemeralMongo.stop.then() callback` (L36-L36) - Function
  - `scenarios.support.ephemeral-mongod.startInProcessMongod.timeout` (L53-L65) - Class
  - `scenarios.support.ephemeral-mongod.startInProcessMongod.timeout.<function>` (L53-L65) - Function
  - `scenarios.support.ephemeral-mongod.startInProcessMongod.timeout.<function>.setTimeout() callback` (L55-L62) - Function
- `scenarios/support/live-broker.ts`
  - `scenarios.support.live-broker.QUEUE_LIST` (L187-L192) - Class
  - `scenarios.support.live-broker.QUEUE_LIST.transform() callback` (L191-L191) - Function
- `scripts/hooks/check-generated-fresh.ts`
  - `scripts.hooks.check-generated-fresh.stale.map() callback` (L47-L47) - Function
- `src/infrastructure/adapters/antibot-providers/turnstile.ts`
  - `src.infrastructure.adapters.antibot-providers.turnstile.turnstileProvider.publicParameters` (L114-L117) - Method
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
- `src/infrastructure/adapters/email.worker.ts`
  - `src.infrastructure.adapters.email.worker.handleEmailJob` (L27-L60) - Class
  - `src.infrastructure.adapters.email.worker.handleEmailJob.then() callback` (L50-L50) - Function
  - `src.infrastructure.adapters.email.worker.handleEmailJob.catch() callback` (L51-L59) - Function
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
  - `src.infrastructure.adapters.mailer.sendTemplatedEmail.withSpan('email.send') callback.then() callback.render` (L158-L158) - Method
  - `src.infrastructure.adapters.mailer.sendTemplatedEmail.withSpan('email.send') callback.then() callback` (L161-L169) - Function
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
  - `src.infrastructure.config.define.describeShape` (L160-L165) - Class
  - `src.infrastructure.config.define.describeShape.map() callback` (L161-L165) - Function
  - `src.infrastructure.config.define.ConfigDefinition` (L194-L204) - Interface
  - `src.infrastructure.config.define.ConfigDefinition.check` (L203-L203) - Method
  - `src.infrastructure.config.define.presenceProblems.presence.map() callback` (L225-L225) - Function
  - `src.infrastructure.config.define.slice` (L241-L254) - Class
  - `src.infrastructure.config.define.defineConfig.slice.inspect` (L244-L253) - Method
  - `src.infrastructure.config.define.configProblems.all` (L295-L295) - Class
  - `src.infrastructure.config.define.configProblems.all.slices.map() callback` (L295-L295) - Function
  - `src.infrastructure.config.define.configProblems.invalid.merged() callback` (L304-L304) - Function
  - `src.infrastructure.config.define.configProblems.presence.merged() callback` (L305-L305) - Function
  - `src.infrastructure.config.define.configProblems.checks.merged() callback` (L306-L306) - Function
  - `src.infrastructure.config.define.defineProbe` (L369-L370) - Class
  - `src.infrastructure.config.define.defineProbe.check` (L370-L370) - Method
- `src/infrastructure/config/fields.ts`
  - `src.infrastructure.config.fields.Presence` (L59-L80) - Interface
  - `src.infrastructure.config.fields.Field` (L85-L92) - Interface
  - `src.infrastructure.config.fields.build` (L138-L151) - Function
  - `src.infrastructure.config.fields.build.rule` (L144-L144) - Class
  - `src.infrastructure.config.fields.build.rule.transform() callback` (L144-L144) - Function
  - `src.infrastructure.config.fields.int` (L200-L211) - Function
  - `src.infrastructure.config.fields.int.transform() callback` (L207-L207) - Function
  - `src.infrastructure.config.fields.decimal` (L220-L236) - Function
  - `src.infrastructure.config.fields.decimal.transform() callback` (L232-L232) - Function
  - `src.infrastructure.config.fields.flag` (L245-L259) - Function
  - `src.infrastructure.config.fields.choice` (L276-L300) - Function
  - `src.infrastructure.config.fields.choice.transform() callback` (L284-L284) - Function
  - `src.infrastructure.config.fields.choice.z.custom() callback` (L292-L294) - Function
  - `src.infrastructure.config.fields.choice.error` (L295-L295) - Method
  - `src.infrastructure.config.fields.text` (L329-L335) - Function
  - `src.infrastructure.config.fields.text.transform() callback` (L332-L332) - Function
  - `src.infrastructure.config.fields.email` (L344-L349) - Function
  - `src.infrastructure.config.fields.timeZone` (L384-L396) - Function
  - `src.infrastructure.config.fields.timeZone.transform() callback` (L388-L393) - Function
  - `src.infrastructure.config.fields.currency` (L406-L418) - Function
  - `src.infrastructure.config.fields.currency.transform() callback` (L410-L415) - Function
  - `src.infrastructure.config.fields.country` (L432-L441) - Class
  - `src.infrastructure.config.fields.country.transform() callback` (L434-L439) - Function
  - `src.infrastructure.config.fields.locale.transform() callback` (L458-L462) - Function
  - `src.infrastructure.config.fields.locales` (L473-L480) - Class
  - `src.infrastructure.config.fields.locales.superRefine() callback` (L475-L478) - Function
  - `src.infrastructure.config.fields.locales.superRefine() callback.members.every() callback` (L476-L476) - Function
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
  - `src.infrastructure.config.fields.versionedKeyRing` (L570-L574) - Class
  - `src.infrastructure.config.fields.versionedKeyRing.transform() callback` (L572-L572) - Function
- `src/infrastructure/http/config.ts`
  - `src.infrastructure.http.config.rateLimitBudgetConfig.shape.budgets.map() callback` (L117-L120) - Function
- `src/infrastructure/http/middlewares/idempotency-model.ts`
  - `src.infrastructure.http.middlewares.idempotency-model.IdempotencyRecordDocument` (L28-L43) - Interface
- `src/infrastructure/observability/tracer.ts`
  - `src.infrastructure.observability.tracer.withSpan` (L42-L83) - Class
  - `src.infrastructure.observability.tracer.withSpan.tracer.startActiveSpan() callback` (L49-L82) - Function
  - `src.infrastructure.observability.tracer.tracer.startActiveSpan() callback.then() callback` (L60-L60) - Function
  - `src.infrastructure.observability.tracer.withSpan.tracer.startActiveSpan() callback.then() callback` (L71-L80) - Function
- `src/infrastructure/persistence/search.ts`
  - `src.infrastructure.persistence.search.PaginationInput` (L11-L19) - Interface
  - `src.infrastructure.persistence.search.PaginationResult` (L22-L26) - Interface
  - `src.infrastructure.persistence.search.PaginatedMeta` (L29-L34) - Interface
  - `src.infrastructure.persistence.search.SortSchema` (L220-L223) - Interface
- `src/infrastructure/security/reencrypt.ts`
  - `src.infrastructure.security.reencrypt.EncryptedField` (L32-L41) - Interface
  - `src.infrastructure.security.reencrypt.ReencryptReport` (L47-L54) - Interface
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
- `src/infrastructure/security/versioned-secret.ts`
  - `src.infrastructure.security.versioned-secret.VersionedKey` (L20-L25) - Interface
  - `src.infrastructure.security.versioned-secret.parseVersionedKeyRing` (L44-L51) - Class
  - `src.infrastructure.security.versioned-secret.parseVersionedKeyRing.filter() callback` (L47-L47) - Function
  - `src.infrastructure.security.versioned-secret.parseVersionedKeyRing.map() callback` (L48-L51) - Function
  - `src.infrastructure.security.versioned-secret.SecretBinding` (L67-L70) - Interface
  - `src.infrastructure.security.versioned-secret.decryptVersionedSecret.configured` (L129-L129) - Class
  - `src.infrastructure.security.versioned-secret.decryptVersionedSecret.configured.ring.find() callback` (L129-L129) - Function
- `src/kernel/events.ts`
  - `src.kernel.events.DomainEventMeta` (L30-L40) - Interface
- `src/modules/notes/services/crud.ts`
  - `src.modules.notes.services.crud.found.then() callback` (L179-L192) - Function

### Media Storage & Outbound-Fetch Adapters
The infrastructure adapter group that owns durable media handling and the one safe outbound path. The ImageStore port is the single seam between an upload and wherever bytes live (local disk or an S3-compatible bucket), keeping imageUrl an opaque handle so callers never spell a filesystem path; the digest pipeline quarantines, re-encodes, and promotes originals/thumbnails by content-derived names. pinnedHttpsRequest is the single outbound path for a user- or provider-supplied URL — SSRF-checked, DNS-pinned, never redirected — and remote-image re-hosts a remote picture through it and the same digest pipeline so no third-party URL is ever stored. The queue adapter (RabbitMQ/AMQP) degrades to no-ops when unconfigured, and job-drain is the worker's durable fallback loop that claims held jobs and runs them through the same handler/schema the broker consumer uses.

**Related Classes/Methods**:

- `src.infrastructure.adapters.pinned-https.pinnedHttpsRequest`:41-72

**Source Files:**

- `src/infrastructure/adapters/filesystem.ts`
  - `src.infrastructure.adapters.filesystem.ReapResult` (L138-L141) - Interface
  - `src.infrastructure.adapters.filesystem.pruneUnreferenced.then() callback.orphaned` (L217-L217) - Class
  - `src.infrastructure.adapters.filesystem.pruneUnreferenced.then() callback.orphaned.entries.filter() callback` (L217-L217) - Function
  - `src.infrastructure.adapters.filesystem.pruneUnreferenced.then() callback.orphaned.map() callback` (L220-L245) - Function
  - `src.infrastructure.adapters.filesystem.then() callback.orphaned.map() callback.then() callback` (L223-L232) - Function
  - `src.infrastructure.adapters.filesystem.pruneUnreferenced.then() callback.orphaned.map() callback.then() callback` (L233-L243) - Function
- `src/infrastructure/adapters/image-signatures.ts`
  - `src.infrastructure.adapters.image-signatures.CANONICAL_MIME_BY_ALIAS` (L63-L67) - Class
  - `src.infrastructure.adapters.image-signatures.CANONICAL_MIME_BY_ALIAS.SUPPORTED_IMAGE_FORMATS.flatMap() callback` (L64-L65) - Function
  - `src.infrastructure.adapters.image-signatures.CANONICAL_MIME_BY_ALIAS.SUPPORTED_IMAGE_FORMATS.flatMap() callback.map() callback` (L65-L65) - Function
- `src/infrastructure/adapters/image-store.ts`
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep.then() callback.doomed` (L417-L423) - Class
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep.then() callback.doomed.objects.filter() callback` (L418-L422) - Function
- `src/infrastructure/adapters/job-drain.ts`
  - `src.infrastructure.adapters.job-drain.then() callback.then() callback` (L151-L151) - Function
  - `src.infrastructure.adapters.job-drain.turn.running.then() callback` (L184-L184) - Function
  - `src.infrastructure.adapters.job-drain.loop.turn.running.then() callback.timer` (L192-L198) - Class
  - `src.infrastructure.adapters.job-drain.loop.turn.running.then() callback.timer.setTimeout() callback` (L193-L196) - Function
  - `src.infrastructure.adapters.job-drain.startJobDrain.urgent` (L222-L222) - Class
  - `src.infrastructure.adapters.job-drain.startJobDrain.urgent.served.filter() callback` (L222-L222) - Function
  - `src.infrastructure.adapters.job-drain.startJobDrain.urgent.map() callback` (L227-L227) - Function
- `src/infrastructure/adapters/log-scrub.ts`
  - `src.infrastructure.adapters.log-scrub.SENSITIVE_KEYS` (L71-L71) - Class
  - `src.infrastructure.adapters.log-scrub.SENSITIVE_KEYS.map() callback` (L71-L71) - Function
  - `src.infrastructure.adapters.log-scrub.isSensitiveKey` (L78-L80) - Class
  - `src.infrastructure.adapters.log-scrub.isSensitiveKey.SENSITIVE_KEY_FRAGMENTS.some() callback` (L80-L80) - Function
  - `src.infrastructure.adapters.log-scrub.scrubError.frames` (L127-L130) - Class
  - `src.infrastructure.adapters.log-scrub.scrubError.frames.filter() callback` (L129-L129) - Function
- `src/infrastructure/adapters/logger.ts`
  - `src.infrastructure.adapters.logger.traceContextFormat` (L296-L301) - Class
  - `src.infrastructure.adapters.logger.traceContextFormat.winston.format() callback` (L296-L301) - Function
  - `src.infrastructure.adapters.logger.redactFormat` (L341-L379) - Class
  - `src.infrastructure.adapters.logger.redactFormat.winston.format() callback` (L341-L379) - Function
  - `src.infrastructure.adapters.logger.semanticNamesFormat` (L389-L393) - Class
  - `src.infrastructure.adapters.logger.semanticNamesFormat.winston.format() callback` (L389-L393) - Function
  - `src.infrastructure.adapters.logger.prettyFormat` (L429-L446) - Class
  - `src.infrastructure.adapters.logger.prettyFormat.winston.format.printf() callback` (L437-L445) - Function
- `src/infrastructure/adapters/pinned-https.ts`
  - `src.infrastructure.adapters.pinned-https.PinnedHttpsRequestOptions` (L17-L26) - Interface
  - `src.infrastructure.adapters.pinned-https.pinnedHttpsRequest` (L41-L72) - Class
  - `src.infrastructure.adapters.pinned-https.pinnedHttpsRequest.then() callback` (L46-L71) - Function
  - `src.infrastructure.adapters.pinned-https.pinnedHttpsRequest.then() callback.<function>` (L47-L71) - Function
- `src/infrastructure/adapters/queue.ts`
  - `src.infrastructure.adapters.queue.publishToQueue.then() callback.<function>.timer` (L719-L723) - Class
  - `src.infrastructure.adapters.queue.publishToQueue.then() callback.<function>.timer.setTimeout() callback` (L719-L723) - Function
- `src/infrastructure/adapters/remote-image.ts`
  - `src.infrastructure.adapters.remote-image.download` (L37-L47) - Class
  - `src.infrastructure.adapters.remote-image.download.then() callback` (L41-L47) - Function
- `src/infrastructure/adapters/ssrf-guard.ts`
  - `src.infrastructure.adapters.ssrf-guard.SsrfRefusedError` (L30-L43) - Class
  - `src.infrastructure.adapters.ssrf-guard.SsrfRefusedError.constructor` (L38-L42) - Constructor
  - `src.infrastructure.adapters.ssrf-guard.resolveAllAddresses.lookup` (L172-L182) - Class
  - `src.infrastructure.adapters.ssrf-guard.resolveAllAddresses.lookup.then() callback` (L172-L182) - Function
  - `src.infrastructure.adapters.ssrf-guard.rejectOnAbort` (L217-L225) - Class
  - `src.infrastructure.adapters.ssrf-guard.rejectOnAbort.<function>` (L218-L225) - Function
  - `src.infrastructure.adapters.ssrf-guard.rejectOnAbort.<function>.signal.addEventListener('abort') callback` (L224-L224) - Function
  - `src.infrastructure.adapters.ssrf-guard.buildPinnedLookup` (L238-L251) - Class
  - `src.infrastructure.adapters.ssrf-guard.buildPinnedLookup.<function>` (L240-L250) - Function
  - `src.infrastructure.adapters.ssrf-guard.resolveSafeOutboundTarget` (L272-L315) - Class
  - `src.infrastructure.adapters.ssrf-guard.resolveSafeOutboundTarget.then() callback` (L291-L314) - Function
  - `src.infrastructure.adapters.ssrf-guard.resolveSafeOutboundTarget.then() callback.then() callback` (L292-L314) - Function

### Human-Challenge (Anti-Bot) Provider Port & HTTP Hardening
Rung 3 of the anti-automation ladder — the human-challenge port and its pluggable implementations. The HumanChallengeProvider interface (publicParameters / issueChallenge / verify) is a deployment decision selected by NODE_ANTIBOT_PROVIDER via a provider registry; the boilerplate ships none (no-op) and altcha (self-hosted proof-of-work, issued and verified in-process with single-use claim), with turnstile as the vendor-hosted option. resolveHumanChallengeProvider reads the configured provider fresh per call and throws on an unknown name so a typo never silently degrades protection. Alongside the port, this cluster carries the HTTP hardening helpers the ladder and other request paths rely on: read-capped-body (readCappedJson/readCappedText) bounds untrusted request/response bodies, and response.retryAfterOf shapes 429/503 retry semantics.

**Related Classes/Methods**:

- `src.infrastructure.adapters.antibot-providers.index.HumanChallengeProvider`:55-87
- `src.infrastructure.adapters.antibot-providers.altcha.altchaProvider`:135-151
- `src.infrastructure.http.read-capped-body.readCappedJson`:67-68
- `src.infrastructure.http.response.retryAfterOf`:339-342

**Source Files:**

- `src/infrastructure/adapters/antibot-providers/altcha.ts`
  - `src.infrastructure.adapters.antibot-providers.altcha.then() callback` (L122-L127) - Function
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
- `src/infrastructure/adapters/job-drain.ts`
  - `src.infrastructure.adapters.job-drain.startJobDrain.rest` (L223-L223) - Class
  - `src.infrastructure.adapters.job-drain.startJobDrain.rest.served.filter() callback` (L223-L223) - Function
  - `src.infrastructure.adapters.job-drain.startJobDrain.rest.map() callback` (L233-L233) - Function
  - `src.infrastructure.adapters.job-drain.startJobDrain.rest.flatMap() callback` (L235-L235) - Function
- `src/infrastructure/adapters/log-scrub.ts`
  - `src.infrastructure.adapters.log-scrub.maskMessage` (L176-L177) - Class
  - `src.infrastructure.adapters.log-scrub.maskMessage.text.replaceAll() callback` (L177-L177) - Function
  - `src.infrastructure.adapters.log-scrub.maskCredentialShapes` (L199-L200) - Class
  - `src.infrastructure.adapters.log-scrub.maskCredentialShapes.text.replaceAll() callback` (L200-L200) - Function
- `src/infrastructure/adapters/logger.ts`
  - `src.infrastructure.adapters.logger.redactWalk.result` (L174-L176) - Class
  - `src.infrastructure.adapters.logger.redactWalk.result.input.map() callback` (L175-L175) - Function
- `src/infrastructure/http/middlewares/human-challenge.ts`
  - `src.infrastructure.http.middlewares.human-challenge.humanChallengeGate` (L36-L64) - Class
  - `src.infrastructure.http.middlewares.human-challenge.humanChallengeGate.then() callback` (L55-L61) - Function
  - `src.infrastructure.http.middlewares.human-challenge.humanChallengeGate.catch() callback` (L63-L63) - Function
- `src/infrastructure/http/middlewares/idempotency.ts`
  - `src.infrastructure.http.middlewares.idempotency.replayedHeadersOf` (L226-L232) - Class
  - `src.infrastructure.http.middlewares.idempotency.replayedHeadersOf.REPLAYED_HEADERS.flatMap() callback` (L228-L231) - Function
  - `src.infrastructure.http.middlewares.idempotency.armOutcomeCapture.record.write` (L421-L453) - Class
  - `src.infrastructure.http.middlewares.idempotency.armOutcomeCapture.record.write.then() callback` (L438-L438) - Function
  - `src.infrastructure.http.middlewares.idempotency.armOutcomeCapture.record.write.catch() callback` (L439-L453) - Function
- `src/infrastructure/http/middlewares/locale.ts`
  - `src.infrastructure.http.middlewares.locale.setLanguageNeutralReads` (L68-L72) - Class
  - `src.infrastructure.http.middlewares.locale.setLanguageNeutralReads.map() callback` (L70-L70) - Function
- `src/infrastructure/http/middlewares/method-not-allowed.ts`
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.matching` (L38-L40) - Class
  - `src.infrastructure.http.middlewares.method-not-allowed.allowedMethods.matching.routes.filter() callback` (L39-L39) - Function
- `src/infrastructure/http/middlewares/upload.ts`
  - `src.infrastructure.http.middlewares.upload.resolveUploadDestination` (L72-L94) - Class
  - `src.infrastructure.http.middlewares.upload.resolveUploadDestination.then() callback` (L92-L92) - Function
  - `src.infrastructure.http.middlewares.upload.resolveUploadDestination.catch() callback` (L93-L93) - Function
  - `src.infrastructure.http.middlewares.upload.quarantineUploadedImages.then() callback.keys` (L463-L469) - Class
  - `src.infrastructure.http.middlewares.upload.quarantineUploadedImages.then() callback.keys.results.map() callback` (L468-L468) - Function
- `src/infrastructure/http/read-capped-body.ts`
  - `src.infrastructure.http.read-capped-body.readCappedText` (L51-L57) - Class
  - `src.infrastructure.http.read-capped-body.readCappedText.then() callback` (L54-L55) - Function
  - `src.infrastructure.http.read-capped-body.readCappedJson` (L67-L68) - Class
  - `src.infrastructure.http.read-capped-body.readCappedJson.then() callback` (L68-L68) - Function
- `src/infrastructure/http/request.ts`
  - `src.infrastructure.http.request.parseFormCsvList.tokens` (L79-L82) - Class
  - `src.infrastructure.http.request.parseFormCsvList.tokens.entries.flatMap() callback` (L80-L80) - Function
  - `src.infrastructure.http.request.parseFormCsvList.tokens.map() callback` (L81-L81) - Function
  - `src.infrastructure.http.request.parseFormCsvList.tokens.filter() callback` (L82-L82) - Function
  - `src.infrastructure.http.request.readInput.undecoded` (L309-L309) - Class
  - `src.infrastructure.http.request.readInput.undecoded.stated.find() callback` (L309-L309) - Function
- `src/infrastructure/http/response.ts`
  - `src.infrastructure.http.response.retryAfterOf` (L339-L342) - Class
  - `src.infrastructure.http.response.retryAfterOf.rejection.errors.map() callback` (L341-L341) - Function
  - `src.infrastructure.http.response.retryAfterOf.find() callback` (L342-L342) - Function
- `src/infrastructure/runtime/otel-sdk.ts`
  - `src.infrastructure.runtime.otel-sdk.redactQueryPair.masked.maskMessage() callback` (L141-L142) - Function
  - `src.infrastructure.runtime.otel-sdk.redactQueryPair.masked` (L141-L143) - Class
