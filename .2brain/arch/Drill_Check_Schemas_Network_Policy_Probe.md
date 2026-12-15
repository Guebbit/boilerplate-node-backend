---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Drill_Check_Schemas_Network_Policy_Probe
---

```mermaid
graph LR
    Outbound_Infrastructure_Adapters_Audit_Logs_Module["Outbound Infrastructure Adapters & Audit-Logs Module"]
    Image_Store_Pipeline_Domain_Primitives["Image Store Pipeline & Domain Primitives"]
    Rolling_Restart_Drill_Verdicts_NetworkPolicy_TCP_Probe["Rolling-Restart Drill Verdicts & NetworkPolicy TCP Probe"]
    Outbound_Infrastructure_Adapters_Audit_Logs_Module -- "feeds downloaded bytes into the image quarantine-and-digest pipeline" --> Image_Store_Pipeline_Domain_Primitives
    Rolling_Restart_Drill_Verdicts_NetworkPolicy_TCP_Probe -- "verifies egress is unblocked for webhook delivery and SSRF-guarded HTTPS" --> Outbound_Infrastructure_Adapters_Audit_Logs_Module
    Rolling_Restart_Drill_Verdicts_NetworkPolicy_TCP_Probe -- "verifies the media S3 port (3900) is reachable by app/worker/cron per NetworkPolicy" --> Image_Store_Pipeline_Domain_Primitives
```

## Details

Defines the specification layer of the Kubernetes drill: the Check verdict interface (name, ok, detail), the PodRecord accumulator (exitCode, exitAt, droppedAt, log), and the ProbeSpec / ProbeTiming types that parameterize the throwaway-pod TCP probes used for NetworkPolicy verification. The probeFrom function in probe.ts creates a detached pod with a node -e TCP-connect script, polls its phase, reads its log, and returns OPEN / TIMEOUT / ERROR <code> — the verdict the drill's checkNetworkPolicy step consumes. Also includes the drill's checkOldPods verdict logic (badExit, late), the cleanups registry, and the retryUntil callback that drives pod-phase polling. Supporting scripts (stale-generated-files, max-depth-through-closures, shallow-candidates) enforce the generated-artifact and dependency-depth invariants that the drill's infrastructure assumes.

### Outbound Infrastructure Adapters & Audit-Logs Module
The outbound network/queue/image adapter layer plus the audit-logs domain module. Provides SSRF-guarded pinned-HTTPS egress, the queue publish adapter, remote-image download, and the audit-logs repository/service (consultation/incident search). This is the outbound boundary the drill's infrastructure assumes — safe, pinned, SSRF-checked egress and the audit trail module.

**Related Classes/Methods**:

- `src.infrastructure.adapters.ssrf-guard.resolveSafeOutboundTarget`:272-315
- `src.infrastructure.adapters.pinned-https.pinnedHttpsRequest`:41-72
- `src.modules.audit-logs.service.findConsultationsOf`:219-225
- `src.modules.audit-logs.repository.ownEntriesPage`:169-190

**Source Files:**

- `src/infrastructure/adapters/log-scrub.ts`
  - `src.infrastructure.adapters.log-scrub.scrubError.frames` (L127-L130) - Class
  - `src.infrastructure.adapters.log-scrub.scrubError.frames.filter() callback` (L129-L129) - Function
- `src/infrastructure/adapters/logger.ts`
  - `src.infrastructure.adapters.logger.redactWalk.result` (L174-L176) - Class
  - `src.infrastructure.adapters.logger.redactWalk.result.input.map() callback` (L175-L175) - Function
- `src/infrastructure/adapters/pinned-https.ts`
  - `src.infrastructure.adapters.pinned-https.PinnedHttpsRequestOptions` (L17-L26) - Interface
  - `src.infrastructure.adapters.pinned-https.pinnedHttpsRequest` (L41-L72) - Class
  - `src.infrastructure.adapters.pinned-https.pinnedHttpsRequest.then() callback` (L46-L71) - Function
  - `src.infrastructure.adapters.pinned-https.pinnedHttpsRequest.then() callback.<function>` (L47-L71) - Function
- `src/infrastructure/adapters/queue.ts`
  - `src.infrastructure.adapters.queue.then() callback` (L630-L630) - Function
  - `src.infrastructure.adapters.queue.PublishOptions` (L667-L672) - Interface
  - `src.infrastructure.adapters.queue.publishToQueue.then() callback.<function>.timer` (L719-L723) - Class
  - `src.infrastructure.adapters.queue.publishToQueue.then() callback.<function>.timer.setTimeout() callback` (L719-L723) - Function
  - `src.infrastructure.adapters.queue.handleDelivery.issues.verdict.error.issues.map() callback` (L958-L958) - Function
  - `src.infrastructure.adapters.queue.settled.then() callback` (L975-L975) - Function
- `src/infrastructure/adapters/remote-image.ts`
  - `src.infrastructure.adapters.remote-image.download` (L37-L47) - Class
  - `src.infrastructure.adapters.remote-image.download.then() callback` (L41-L47) - Function
- `src/infrastructure/adapters/ssrf-guard.ts`
  - `src.infrastructure.adapters.ssrf-guard.SsrfRefusedError` (L30-L43) - Class
  - `src.infrastructure.adapters.ssrf-guard.SsrfRefusedError.constructor` (L38-L42) - Constructor
  - `src.infrastructure.adapters.ssrf-guard.SafeOutboundTarget` (L49-L62) - Interface
  - `src.infrastructure.adapters.ssrf-guard.resolveAllAddresses.lookup` (L172-L182) - Class
  - `src.infrastructure.adapters.ssrf-guard.resolveAllAddresses.lookup.then() callback` (L172-L182) - Function
  - `src.infrastructure.adapters.ssrf-guard.buildPinnedLookup` (L238-L251) - Class
  - `src.infrastructure.adapters.ssrf-guard.buildPinnedLookup.<function>` (L240-L250) - Function
  - `src.infrastructure.adapters.ssrf-guard.resolveSafeOutboundTarget` (L272-L315) - Class
  - `src.infrastructure.adapters.ssrf-guard.resolveSafeOutboundTarget.then() callback` (L291-L314) - Function
  - `src.infrastructure.adapters.ssrf-guard.resolveSafeOutboundTarget.then() callback.then() callback` (L292-L314) - Function
  - `src.infrastructure.adapters.ssrf-guard.resolveSafeOutboundTarget.then() callback.then() callback.unsafe` (L298-L300) - Class
  - `src.infrastructure.adapters.ssrf-guard.resolveSafeOutboundTarget.then() callback.then() callback.unsafe.addresses.find() callback` (L300-L300) - Function
- `src/modules/audit-logs/repository.ts`
  - `src.modules.audit-logs.repository.cursorAfter.atEdge` (L153-L153) - Class
  - `src.modules.audit-logs.repository.cursorAfter.atEdge.rows.filter() callback` (L153-L153) - Function
  - `src.modules.audit-logs.repository.ownEntriesPage` (L169-L190) - Class
  - `src.modules.audit-logs.repository.ownEntriesPage.then() callback` (L183-L190) - Function
- `src/modules/audit-logs/service.ts`
  - `src.modules.audit-logs.service.searchIncidents` (L117-L128) - Class
  - `src.modules.audit-logs.service.searchIncidents.then() callback` (L128-L128) - Function
  - `src.modules.audit-logs.service.searchIncidents.then() callback.items.page.items.map() callback` (L128-L128) - Function
  - `src.modules.audit-logs.service.findOwnAuditEntries.readFrom` (L144-L148) - Class
  - `src.modules.audit-logs.service.findOwnAuditEntries.readFrom.then() callback` (L145-L148) - Function
  - `src.modules.audit-logs.service.findConsultationsOf` (L219-L225) - Class
  - `src.modules.audit-logs.service.findConsultationsOf.then() callback` (L224-L224) - Function
  - `src.modules.audit-logs.service.findConsultationsOf.then() callback.entries.rows.map() callback` (L224-L224) - Function
- `src/modules/site/services/operator-identity.ts`
  - `src.modules.site.services.operator-identity.operatorIdentityIfSet` (L69-L72) - Class
  - `src.modules.site.services.operator-identity.operatorIdentityIfSet.REQUIRED.every() callback` (L71-L71) - Function
- `src/modules/users/model.ts`
  - `src.modules.users.model.UserRecord` (L26-L184) - Interface
  - `src.modules.users.model.PendingAuthenticator` (L249-L258) - Interface
  - `src.modules.users.model.MfaReservation` (L264-L270) - Interface
  - `src.modules.users.model.OAuthAccount` (L277-L284) - Interface
  - `src.modules.users.model.UserDocument` (L289-L299) - Interface
  - `src.modules.users.model.userSchema.pre('save') callback` (L729-L740) - Function
  - `src.modules.users.model.userSchema.pre('save') callback.then() callback` (L737-L739) - Function
- `src/modules/users/password-hash.ts`
  - `src.modules.users.password-hash.Derivation` (L37-L46) - Interface
  - `src.modules.users.password-hash.hashPassword` (L73-L84) - Class
  - `src.modules.users.password-hash.hashPassword.then() callback` (L81-L82) - Function
  - `src.modules.users.password-hash.verifyPassword` (L109-L124) - Class
  - `src.modules.users.password-hash.verifyPassword.then() callback` (L123-L123) - Function
- `src/modules/users/services/credentials.ts`
  - `src.modules.users.services.credentials.setPassword.isEdit` (L57-L57) - Class
  - `src.modules.users.services.credentials.setPassword.isEdit.some() callback` (L57-L57) - Function
- `src/modules/users/services/read.ts`
  - `src.modules.users.services.read.toUserListItems.ids` (L101-L101) - Class
  - `src.modules.users.services.read.toUserListItems.ids.rows.map() callback` (L101-L101) - Function
- `src/modules/users/services/reaper.ts`
  - `src.modules.users.services.reaper.customersOnly` (L19-L22) - Class
  - `src.modules.users.services.reaper.customersOnly.accounts.map() callback` (L21-L21) - Function
  - `src.modules.users.services.reaper.customersOnly.then() callback` (L22-L22) - Function
  - `src.modules.users.services.reaper.customersOnly.then() callback.accounts.filter() callback` (L22-L22) - Function
- `src/modules/users/two-factor-write.ts`
  - `src.modules.users.two-factor-write.accountChanges.paths` (L173-L178) - Class
  - `src.modules.users.two-factor-write.accountChanges.paths.filter() callback` (L176-L177) - Function
  - `src.modules.users.two-factor-write.patched.entry.$mergeObjects.map() callback` (L266-L266) - Function
  - `src.modules.users.two-factor-write.methodsAfter.patchedKept.$map.in.$switch.branches.write.changed.map() callback` (L301-L305) - Function
- `src/modules/webhooks/repository.ts`
  - `src.modules.webhooks.repository.forgetOwner` (L146-L150) - Class
  - `src.modules.webhooks.repository.forgetOwner.then() callback` (L150-L150) - Function
- `src/modules/webhooks/services/attempt.ts`
  - `src.modules.webhooks.services.attempt.recordSuccess` (L94-L116) - Class
  - `src.modules.webhooks.services.attempt.recordSuccess.then() callback` (L109-L114) - Function
  - `src.modules.webhooks.services.attempt.recordSuccess.then() callback.then() callback` (L113-L113) - Function
  - `src.modules.webhooks.services.attempt.recordExhaustion` (L124-L159) - Class
  - `src.modules.webhooks.services.attempt.recordExhaustion.then() callback` (L141-L158) - Function
  - `src.modules.webhooks.services.attempt.recordExhaustion.then() callback.then() callback` (L145-L157) - Function
  - `src.modules.webhooks.services.attempt.recordExhaustion.then() callback.then() callback.then() callback` (L152-L155) - Function
  - `src.modules.webhooks.services.attempt.recordExhaustion.then() callback.then() callback.then() callback.then() callback` (L154-L154) - Function
  - `src.modules.webhooks.services.attempt.attemptDelivery` (L207-L244) - Class
  - `src.modules.webhooks.services.attempt.attemptDelivery.then() callback` (L239-L242) - Function
  - `src.modules.webhooks.services.attempt.processDeliveryJob` (L265-L273) - Class
  - `src.modules.webhooks.services.attempt.processDeliveryJob.then() callback` (L266-L273) - Function
  - `src.modules.webhooks.services.attempt.processDeliveryJob.then() callback.then() callback` (L272-L272) - Function
- `src/modules/webhooks/services/catalog.ts`
  - `src.modules.webhooks.services.catalog.eventsOf` (L65-L79) - Class
  - `src.modules.webhooks.services.catalog.eventsOf.map() callback` (L70-L78) - Function
  - `src.modules.webhooks.services.catalog.registerWebhookCatalog` (L87-L89) - Class
  - `src.modules.webhooks.services.catalog.registerWebhookCatalog.moduleNames.flatMap() callback` (L88-L88) - Function
  - `src.modules.webhooks.services.catalog.unknownEventTypes` (L119-L122) - Class
  - `src.modules.webhooks.services.catalog.unknownEventTypes.filter() callback` (L121-L121) - Function
- `src/modules/webhooks/services/publish.ts`
  - `src.modules.webhooks.services.publish.fanOut.then() callback.matches.subscriptions.filter() callback` (L95-L96) - Function
  - `src.modules.webhooks.services.publish.fanOut.then() callback.matches` (L95-L97) - Class
  - `src.modules.webhooks.services.publish.fanOut.then() callback.matches.map() callback` (L99-L109) - Function
  - `src.modules.webhooks.services.publish.fanOut.then() callback.matches.map() callback.catch() callback` (L100-L109) - Function
- `src/modules/webhooks/services/sweep.ts`
  - `src.modules.webhooks.services.sweep.send` (L47-L48) - Class
  - `src.modules.webhooks.services.sweep.send.then() callback` (L48-L48) - Function
  - `src.modules.webhooks.services.sweep.then() callback.failed` (L77-L77) - Class
- `src/modules/webhooks/transport/webhook-delivery.ts`
  - `src.modules.webhooks.transport.webhook-delivery.WebhookDeliveryAttempt` (L29-L40) - Interface
  - `src.modules.webhooks.transport.webhook-delivery.WebhookDeliveryResult` (L43-L52) - Interface
  - `src.modules.webhooks.transport.webhook-delivery.deliverWebhook` (L109-L163) - Class
  - `src.modules.webhooks.transport.webhook-delivery.then() callback` (L119-L136) - Function
  - `src.modules.webhooks.transport.webhook-delivery.deliverWebhook.then() callback` (L137-L157) - Function
  - `src.modules.webhooks.transport.webhook-delivery.deliverWebhook.catch() callback` (L158-L162) - Function
- `src/modules/webhooks/transport/webhook-signing.ts`
  - `src.modules.webhooks.transport.webhook-signing.WebhookSignatureHeaders` (L30-L37) - Interface
  - `src.modules.webhooks.transport.webhook-signing.SignWebhookPayloadInput` (L40-L52) - Interface
  - `src.modules.webhooks.transport.webhook-signing.signWebhookPayload.signatures` (L118-L122) - Class
  - `src.modules.webhooks.transport.webhook-signing.signWebhookPayload.signatures.input.secrets.map() callback` (L119-L120) - Function

### Image Store Pipeline & Domain Primitives
The image upload/store pipeline and shared domain primitives. Covers image-signature sniffing (MIME canonicalization, magic-byte validation), the image-store adapter (extension mapping, S3-compatible store), the image worker, filesystem reaping, job-drain, and the money domain primitive (ISO-4217 exponents). This is the media/asset subsystem the drill's media.yaml deployment exercises.

**Related Classes/Methods**:

- `src.infrastructure.adapters.image-signatures.ACCEPTED_UPLOAD_MIMETYPES`:57-60
- `src.infrastructure.adapters.image-store.EXTENSION_OF`:178-180
- `src.domain-primitives.money.ISO_4217_EXPONENTS`:45-63

**Source Files:**

- `src/domain-primitives/money.ts`
  - `src.domain-primitives.money.ISO_4217_EXPONENTS` (L45-L63) - Class
  - `src.domain-primitives.money.ISO_4217_EXPONENTS.flatMap() callback` (L62-L62) - Function
  - `src.domain-primitives.money.ISO_4217_EXPONENTS.flatMap() callback.map() callback` (L62-L62) - Function
- `src/infrastructure/adapters/filesystem.ts`
  - `src.infrastructure.adapters.filesystem.ReapResult` (L138-L141) - Interface
  - `src.infrastructure.adapters.filesystem.pruneUnreferenced.then() callback.orphaned` (L217-L217) - Class
  - `src.infrastructure.adapters.filesystem.pruneUnreferenced.then() callback.orphaned.entries.filter() callback` (L217-L217) - Function
  - `src.infrastructure.adapters.filesystem.pruneUnreferenced.then() callback.orphaned.map() callback` (L220-L245) - Function
  - `src.infrastructure.adapters.filesystem.then() callback.orphaned.map() callback.then() callback` (L223-L232) - Function
  - `src.infrastructure.adapters.filesystem.pruneUnreferenced.then() callback.orphaned.map() callback.then() callback` (L233-L243) - Function
- `src/infrastructure/adapters/image-signatures.ts`
  - `src.infrastructure.adapters.image-signatures.ImageFormat` (L21-L34) - Interface
  - `src.infrastructure.adapters.image-signatures.ACCEPTED_UPLOAD_MIMETYPES` (L57-L60) - Class
  - `src.infrastructure.adapters.image-signatures.ACCEPTED_UPLOAD_MIMETYPES.SUPPORTED_IMAGE_FORMATS.flatMap() callback` (L59-L59) - Function
  - `src.infrastructure.adapters.image-signatures.CANONICAL_MIME_BY_ALIAS` (L63-L67) - Class
  - `src.infrastructure.adapters.image-signatures.CANONICAL_MIME_BY_ALIAS.SUPPORTED_IMAGE_FORMATS.flatMap() callback` (L64-L65) - Function
  - `src.infrastructure.adapters.image-signatures.CANONICAL_MIME_BY_ALIAS.SUPPORTED_IMAGE_FORMATS.flatMap() callback.map() callback` (L65-L65) - Function
  - `src.infrastructure.adapters.image-signatures.HEADER_LENGTH` (L70-L76) - Class
  - `src.infrastructure.adapters.image-signatures.HEADER_LENGTH.SUPPORTED_IMAGE_FORMATS.flatMap() callback` (L71-L74) - Function
  - `src.infrastructure.adapters.image-signatures.HEADER_LENGTH.SUPPORTED_IMAGE_FORMATS.flatMap() callback.map() callback` (L73-L73) - Function
- `src/infrastructure/adapters/image-store.ts`
  - `src.infrastructure.adapters.image-store.EXTENSION_OF` (L178-L180) - Class
  - `src.infrastructure.adapters.image-store.EXTENSION_OF.imageRuleData.formats.map() callback` (L179-L179) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep.then() callback.objects` (L412-L414) - Class
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep.then() callback.objects.filter() callback` (L413-L413) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep.then() callback.doomed` (L417-L423) - Class
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep.then() callback.doomed.objects.filter() callback` (L418-L422) - Function
- `src/infrastructure/adapters/image.worker.ts`
  - `src.infrastructure.adapters.image.worker.REENCODABLE_MIMES` (L29-L34) - Class
  - `src.infrastructure.adapters.image.worker.REENCODABLE_MIMES.filter() callback` (L32-L32) - Function
  - `src.infrastructure.adapters.image.worker.REENCODABLE_MIMES.map() callback` (L33-L33) - Function
  - `src.infrastructure.adapters.image.worker.DigestedImageUrls` (L89-L94) - Interface
  - `src.infrastructure.adapters.image.worker.then() callback.then() callback` (L172-L173) - Function
  - `src.infrastructure.adapters.image.worker.then() callback.clearQuarantine.then() callback` (L243-L243) - Function
- `src/infrastructure/adapters/job-drain.ts`
  - `src.infrastructure.adapters.job-drain.loop.turn.running.then() callback.timer` (L192-L198) - Class
  - `src.infrastructure.adapters.job-drain.loop.turn.running.then() callback.timer.setTimeout() callback` (L193-L196) - Function
  - `src.infrastructure.adapters.job-drain.startJobDrain.byChannel` (L221-L221) - Class
  - `src.infrastructure.adapters.job-drain.startJobDrain.byChannel.served.map() callback` (L221-L221) - Function
  - `src.infrastructure.adapters.job-drain.startJobDrain.urgent` (L222-L222) - Class
  - `src.infrastructure.adapters.job-drain.startJobDrain.urgent.served.filter() callback` (L222-L222) - Function
  - `src.infrastructure.adapters.job-drain.startJobDrain.rest` (L223-L223) - Class
  - `src.infrastructure.adapters.job-drain.startJobDrain.rest.served.filter() callback` (L223-L223) - Function
  - `src.infrastructure.adapters.job-drain.startJobDrain.urgent.map() callback` (L227-L227) - Function
  - `src.infrastructure.adapters.job-drain.startJobDrain.rest.map() callback` (L233-L233) - Function
  - `src.infrastructure.adapters.job-drain.startJobDrain.rest.flatMap() callback` (L235-L235) - Function
- `src/infrastructure/adapters/log-scrub.ts`
  - `src.infrastructure.adapters.log-scrub.SENSITIVE_FIELDS` (L41-L47) - Class
  - `src.infrastructure.adapters.log-scrub.SENSITIVE_FIELDS.filter() callback` (L45-L45) - Function
  - `src.infrastructure.adapters.log-scrub.SENSITIVE_FIELDS.map() callback` (L46-L46) - Function
  - `src.infrastructure.adapters.log-scrub.SENSITIVE_KEYS` (L71-L71) - Class
  - `src.infrastructure.adapters.log-scrub.SENSITIVE_KEYS.map() callback` (L71-L71) - Function
  - `src.infrastructure.adapters.log-scrub.isSensitiveKey` (L78-L80) - Class
  - `src.infrastructure.adapters.log-scrub.isSensitiveKey.SENSITIVE_KEY_FRAGMENTS.some() callback` (L80-L80) - Function
  - `src.infrastructure.adapters.log-scrub.ADDRESS` (L155-L164) - Class
  - `src.infrastructure.adapters.log-scrub.ADDRESS.<function>` (L155-L164) - Function
- `src/infrastructure/adapters/logger.ts`
  - `src.infrastructure.adapters.logger.traceContextFormat` (L296-L301) - Class
  - `src.infrastructure.adapters.logger.traceContextFormat.winston.format() callback` (L296-L301) - Function
  - `src.infrastructure.adapters.logger.redactFormat` (L341-L379) - Class
  - `src.infrastructure.adapters.logger.redactFormat.winston.format() callback` (L341-L379) - Function
  - `src.infrastructure.adapters.logger.semanticNamesFormat` (L389-L393) - Class
  - `src.infrastructure.adapters.logger.semanticNamesFormat.winston.format() callback` (L389-L393) - Function
  - `src.infrastructure.adapters.logger.prettyFormat` (L429-L446) - Class
  - `src.infrastructure.adapters.logger.prettyFormat.winston.format.printf() callback` (L437-L445) - Function
- `src/infrastructure/adapters/orphaned-images.ts`
  - `src.infrastructure.adapters.orphaned-images.referencedFilenames.rows` (L39-L46) - Class
  - `src.infrastructure.adapters.orphaned-images.referencedFilenames.rows.collections.map() callback` (L40-L44) - Function
  - `src.infrastructure.adapters.orphaned-images.OrphanSweep` (L57-L62) - Interface
- `src/infrastructure/adapters/ssrf-guard.ts`
  - `src.infrastructure.adapters.ssrf-guard.resolveAllAddresses.lookup.then() callback.addresses.results.flatMap() callback` (L173-L174) - Function
  - `src.infrastructure.adapters.ssrf-guard.resolveAllAddresses.lookup.then() callback.addresses` (L173-L175) - Class
  - `src.infrastructure.adapters.ssrf-guard.rejectOnAbort` (L217-L225) - Class
  - `src.infrastructure.adapters.ssrf-guard.rejectOnAbort.<function>` (L218-L225) - Function
  - `src.infrastructure.adapters.ssrf-guard.rejectOnAbort.<function>.signal.addEventListener('abort') callback` (L224-L224) - Function

### Rolling-Restart Drill Verdicts & NetworkPolicy TCP Probe
The specification and verification layer of the Kubernetes drill. Defines the Check verdict interface (name, ok, detail) and PodRecord accumulator (exitCode, exitAt, droppedAt, log), the ProbeSpec/ProbeTiming types that parameterize throwaway-pod TCP probes, and the probeFrom function that creates a detached pod, polls its phase, reads its log, and returns OPEN/TIMEOUT/ERROR. It also carries the checkNetworkPolicy and checkOldPods verdict logic, the cleanups registry, and the retryUntil polling callback that drives pod-phase polling. This is the drill's decision core: it turns raw kubectl observations and probe verdicts into pass/fail checks for the rolling-restart and NetworkPolicy invariants.

**Related Classes/Methods**: _None_

**Source Files:**

- `k8s/drill.ts`
  - `k8s.drill.Check` (L63-L70) - Interface
  - `k8s.drill.PodRecord` (L73-L82) - Interface
  - `k8s.drill.loop.then() callback` (L207-L207) - Function
  - `k8s.drill.sample.then() callback` (L269-L276) - Function
  - `k8s.drill.checkOldPods.badExit` (L297-L297) - Class
  - `k8s.drill.checkOldPods.badExit.map() callback` (L297-L297) - Function
  - `k8s.drill.checkOldPods.badExit.rows.filter() callback` (L297-L297) - Function
  - `k8s.drill.checkOldPods.late` (L305-L305) - Class
  - `k8s.drill.checkOldPods.late.gaps.filter() callback` (L305-L305) - Function
  - `k8s.drill.checkOldPods.detail.gaps.map() callback` (L323-L323) - Function
  - `k8s.drill.checkNetworkPolicy.image` (L335-L340) - Class
  - `k8s.drill.checkNetworkPolicy.image.then() callback` (L340-L340) - Function
  - `k8s.drill.cases.map() callback.then() callback` (L356-L360) - Function
  - `k8s.drill.finally() callback` (L401-L401) - Function
  - `k8s.drill.cleanups.push() callback` (L407-L410) - Function
  - `k8s.drill.retryUntil() callback` (L425-L432) - Function
  - `k8s.drill.catch() callback` (L485-L490) - Function
- `k8s/probe.ts`
  - `k8s.probe.ProbeTiming` (L20-L25) - Interface
  - `k8s.probe.ProbeSpec` (L31-L40) - Interface
  - `k8s.probe.probeFrom.ended` (L66-L71) - Class
  - `k8s.probe.probeFrom.ended.then() callback` (L67-L70) - Function
- `scripts/audit/code-shape/scripts/shallow-candidates.ts`
  - `scripts.audit.code-shape.scripts.shallow-candidates.optionalNeverPassed` (L431-L442) - Class
  - `scripts.audit.code-shape.scripts.shallow-candidates.optionalNeverPassed.declared.parameters.filter() callback` (L436-L439) - Function
  - `scripts.audit.code-shape.scripts.shallow-candidates.optionalNeverPassed.map() callback` (L441-L441) - Function
- `scripts/eslint/max-depth-through-closures.ts`
  - `scripts.eslint.max-depth-through-closures.RuleOptions` (L24-L27) - Interface
  - `scripts.eslint.max-depth-through-closures.maxDepthThroughClosures` (L131-L164) - Class
  - `scripts.eslint.max-depth-through-closures.maxDepthThroughClosures.create` (L149-L163) - Method
  - `scripts.eslint.max-depth-through-closures.maxDepthThroughClosures.create.map() callback` (L162-L162) - Function
- `scripts/eslint/no-persistence-imports.ts`
  - `scripts.eslint.no-persistence-imports.RuleOptions` (L20-L25) - Interface
  - `scripts.eslint.no-persistence-imports.noPersistenceImports` (L59-L122) - Class
  - `scripts.eslint.no-persistence-imports.noPersistenceImports.create` (L91-L121) - Method
  - `scripts.eslint.no-persistence-imports.noPersistenceImports.create.ImportDeclaration` (L97-L119) - Method
- `scripts/hooks/stale-generated-files.ts`
  - `scripts.hooks.stale-generated-files.paths` (L58-L58) - Class
  - `scripts.hooks.stale-generated-files.paths.filter() callback` (L58-L58) - Function
- `scripts/setup/environment-file.ts`
  - `scripts.setup.environment-file.readEnvironmentValue` (L51-L55) - Class
  - `scripts.setup.environment-file.readEnvironmentValue.find() callback` (L54-L54) - Function
- `src/app/config.ts`
  - `src.app.config.APP_CONFIG_SLICES` (L93-L123) - Class
  - `src.app.config.APP_CONFIG_SLICES.map() callback` (L123-L123) - Function
- `src/app/security-txt.ts`
  - `src.app.security-txt.SecurityTxtSettings` (L13-L22) - Interface
  - `src.app.security-txt.buildSecurityTxt` (L47-L73) - Class
  - `src.app.security-txt.buildSecurityTxt.filter() callback` (L70-L70) - Function
- `src/app/system-routes.ts`
  - `src.app.system-routes.router.get('/livez') callback` (L32-L34) - Function
  - `src.app.system-routes.router.get('/readyz') callback` (L41-L43) - Function
  - `src.app.system-routes.router.get('/.well-known/security.txt') callback` (L51-L59) - Function
- `src/domain-primitives/time.ts`
  - `src.domain-primitives.time.dayInZone.field` (L80-L81) - Class
  - `src.domain-primitives.time.dayInZone.field.parts.find() callback` (L81-L81) - Function
- `src/infrastructure/adapters/log-scrub.ts`
  - `src.infrastructure.adapters.log-scrub.maskMessage` (L176-L177) - Class
  - `src.infrastructure.adapters.log-scrub.maskMessage.text.replaceAll() callback` (L177-L177) - Function
  - `src.infrastructure.adapters.log-scrub.maskCredentialShapes` (L199-L200) - Class
  - `src.infrastructure.adapters.log-scrub.maskCredentialShapes.text.replaceAll() callback` (L200-L200) - Function
- `src/infrastructure/runtime/otel-sdk.ts`
  - `src.infrastructure.runtime.otel-sdk.redactQueryPair.masked.maskMessage() callback` (L141-L142) - Function
  - `src.infrastructure.runtime.otel-sdk.redactQueryPair.masked` (L141-L143) - Class
- `src/infrastructure/runtime/span-scrub.ts`
  - `src.infrastructure.runtime.span-scrub.scrubSpan` (L27-L58) - Class
  - `src.infrastructure.runtime.span-scrub.scrubSpan.get` (L48-L56) - Method
  - `src.infrastructure.runtime.span-scrub.scrubbingExporter` (L65-L74) - Class
  - `src.infrastructure.runtime.span-scrub.scrubbingExporter.export` (L66-L71) - Method
  - `src.infrastructure.runtime.span-scrub.scrubbingExporter.export.spans.map() callback` (L68-L68) - Function
  - `src.infrastructure.runtime.span-scrub.scrubbingExporter.shutdown` (L72-L72) - Method
  - `src.infrastructure.runtime.span-scrub.scrubbingExporter.forceFlush` (L73-L73) - Method
- `src/modules.ts`
  - `src.modules.servedModuleNames` (L24-L26) - Class
  - `src.modules.servedModuleNames.enabledModules.map() callback` (L25-L25) - Function
