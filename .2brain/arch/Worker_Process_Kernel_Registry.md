---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Worker_Process_Kernel_Registry
---

```mermaid
graph LR
    Image_Storage_Digest_Pipeline["Image Storage & Digest Pipeline"]
    Storage_I_O_Adapter_Layer["Storage & I/O Adapter Layer"]
    Job_Dispatch_Consumer_Resolution["Job Dispatch & Consumer Resolution"]
    Image_Storage_Digest_Pipeline -- "Uses filesystem primitives as durable-bytes I/O backend" --> Storage_I_O_Adapter_Layer
    Image_Storage_Digest_Pipeline -- "Enqueues digest jobs via dispatch primitive on the no-broker inline path" --> Job_Dispatch_Consumer_Resolution
    Storage_I_O_Adapter_Layer -- "Delegates upload lifecycle and byte-digest to ImageStore port and shared pipeline" --> Image_Storage_Digest_Pipeline
    Job_Dispatch_Consumer_Resolution -- "Wires digest pipeline as IMAGE_QUEUE consumer and installs inverted writeback resolver at boot" --> Image_Storage_Digest_Pipeline
    Job_Dispatch_Consumer_Resolution -- "Settles writeback cleanup after inline digest completes" --> Storage_I_O_Adapter_Layer
```

## Details

The background-process half of the subsystem and the kernel registry that the demo's job dispatch consumes. src/worker.ts is the worker entry point (the second runtime process, distinct from the HTTP server); src/app/workers.registerWorkers wires the module-declared workers into the in-process app. src/kernel/registry is the shared kernel contract that both the demo control surface and the worker rely on: AppModule, RouteMount, ModuleConsumer, resolveConsumers, ImageTarget, PersonalDataSection/PersonalDataSubject, PublicEventProjection, SitemapEntry, TranslatableTarget — the typed surface through which modules expose their capabilities to the app shell without src/ importing any module directly. The demo's resolveJobs(enabledModules) call is the registry's job-dispatch projection, and job-dispatch.ts / job-drain.ts are the worker-side primitives that actually run those jobs. This is the background + contract node in the flow.

### Image Storage & Digest Pipeline
The image-processing half of the worker: the ImageStore port (local + S3 backends) that owns the quarantine → promote → putDerivative lifecycle, the byte-level format detection (image-signatures), and the shared digest pipeline (image.worker.ts) that both the queued worker and the no-broker inline path run. This is the CPU-bound heavy job the worker exists to offload from request threads.

**Related Classes/Methods**:

- `src.infrastructure.adapters.image-store.createS3ImageStore`:347-502
- `src.infrastructure.adapters.image-signatures.identifyImage`:94-99

**Source Files:**

- `src/infrastructure/adapters/image-signatures.ts`
  - `src.infrastructure.adapters.image-signatures.ImageFormat` (L21-L34) - Interface
  - `src.infrastructure.adapters.image-signatures.hasMarker` (L84-L86) - Class
  - `src.infrastructure.adapters.image-signatures.hasMarker.marker.bytes.every() callback` (L86-L86) - Function
  - `src.infrastructure.adapters.image-signatures.identifyImage` (L94-L99) - Class
  - `src.infrastructure.adapters.image-signatures.identifyImage.SUPPORTED_IMAGE_FORMATS.find() callback` (L96-L98) - Function
  - `src.infrastructure.adapters.image-signatures.identifyImage.SUPPORTED_IMAGE_FORMATS.find() callback.every() callback` (L98-L98) - Function
- `src/infrastructure/adapters/image-store.ts`
  - `src.infrastructure.adapters.image-store.ReapedImages` (L39-L44) - Interface
  - `src.infrastructure.adapters.image-store.ImageStore` (L51-L141) - Interface
  - `src.infrastructure.adapters.image-store.ImageStore.promote` (L102-L102) - Method
  - `src.infrastructure.adapters.image-store.ImageStore.putDerivative` (L116-L116) - Method
  - `src.infrastructure.adapters.image-store.ImageStore.remove` (L128-L128) - Method
  - `src.infrastructure.adapters.image-store.ImageStore.reapUnreferenced` (L140-L140) - Method
  - `src.infrastructure.adapters.image-store.writeAtomically` (L223-L224) - Class
  - `src.infrastructure.adapters.image-store.writeAtomically.writeFileAtomically() callback` (L224-L224) - Function
  - `src.infrastructure.adapters.image-store.filesystemImageStore` (L230-L305) - Class
  - `src.infrastructure.adapters.image-store.filesystemImageStore.readQuarantined` (L243-L243) - Method
  - `src.infrastructure.adapters.image-store.filesystemImageStore.promote` (L247-L259) - Method
  - `src.infrastructure.adapters.image-store.filesystemImageStore.putDerivative` (L261-L268) - Method
  - `src.infrastructure.adapters.image-store.filesystemImageStore.remove` (L270-L296) - Method
  - `src.infrastructure.adapters.image-store.filesystemImageStore.remove.then() callback` (L294-L294) - Function
  - `src.infrastructure.adapters.image-store.filesystemImageStore.reapUnreferenced` (L298-L304) - Method
  - `src.infrastructure.adapters.image-store.filesystemImageStore.reapUnreferenced.then() callback` (L303-L303) - Function
  - `src.infrastructure.adapters.image-store.S3MediaSettings` (L308-L314) - Interface
  - `src.infrastructure.adapters.image-store.createS3ImageStore` (L347-L502) - Class
  - `src.infrastructure.adapters.image-store.createS3ImageStore.put` (L358-L369) - Class
  - `src.infrastructure.adapters.image-store.createS3ImageStore.put.then() callback` (L369-L369) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.deleteIfPresent` (L376-L386) - Class
  - `src.infrastructure.adapters.image-store.deleteIfPresent.then() callback` (L380-L380) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.deleteIfPresent.then() callback` (L386-L386) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep` (L394-L456) - Class
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep.then() callback` (L411-L456) - Function
  - `src.infrastructure.adapters.image-store.sweep.then() callback.failed.then() callback` (L441-L449) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.readQuarantined` (L460-L460) - Method
  - `src.infrastructure.adapters.image-store.createS3ImageStore.promote` (L463-L468) - Method
  - `src.infrastructure.adapters.image-store.createS3ImageStore.promote.then() callback` (L466-L466) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.putDerivative` (L470-L475) - Method
  - `src.infrastructure.adapters.image-store.createS3ImageStore.putDerivative.then() callback` (L473-L473) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.remove` (L477-L494) - Method
  - `src.infrastructure.adapters.image-store.createS3ImageStore.remove.then() callback` (L489-L489) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.remove.catch() callback` (L490-L493) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.reapUnreferenced` (L496-L500) - Method
  - `src.infrastructure.adapters.image-store.createS3ImageStore.reapUnreferenced.then() callback` (L500-L500) - Function
  - `src.infrastructure.adapters.image-store.imageStore` (L599-L607) - Class
  - `src.infrastructure.adapters.image-store.imageStore.readQuarantined` (L601-L601) - Method
  - `src.infrastructure.adapters.image-store.imageStore.promote` (L603-L603) - Method
  - `src.infrastructure.adapters.image-store.imageStore.putDerivative` (L604-L604) - Method
  - `src.infrastructure.adapters.image-store.imageStore.remove` (L605-L605) - Method
  - `src.infrastructure.adapters.image-store.imageStore.reapUnreferenced` (L606-L606) - Method
- `src/infrastructure/adapters/image.worker.ts`
  - `src.infrastructure.adapters.image.worker.UnsupportedImageFormatError` (L47-L50) - Class
  - `src.infrastructure.adapters.image.worker.QuarantineGoneError` (L58-L61) - Class
  - `src.infrastructure.adapters.image.worker.digestQuarantinedImage` (L149-L194) - Class
  - `src.infrastructure.adapters.image.worker.digestQuarantinedImage.catch() callback` (L152-L159) - Function
  - `src.infrastructure.adapters.image.worker.digestQuarantinedImage.then() callback` (L160-L194) - Function
  - `src.infrastructure.adapters.image.worker.digestQuarantinedImage.then() callback.then() callback.then() callback` (L173-L173) - Function
  - `src.infrastructure.adapters.image.worker.digestQuarantinedImage.then() callback.catch() callback` (L175-L185) - Function
  - `src.infrastructure.adapters.image.worker.digestQuarantinedImage.then() callback.then() callback` (L193-L193) - Function
- `src/infrastructure/http/uploads.ts`
  - `src.infrastructure.http.uploads.readUploadedImage.deleteUpload` (L115-L115) - Method
- `src/modules/notes/services/cover.ts`
  - `src.modules.notes.services.cover.applyCover` (L45-L82) - Class
  - `src.modules.notes.services.cover.applyCover.then() callback.afterCommit('image enqueue') callback` (L62-L67) - Function
  - `src.modules.notes.services.cover.applyCover.then() callback.then() callback` (L72-L72) - Function
  - `src.modules.notes.services.cover.applyCover.then() callback` (L73-L81) - Function
- `src/modules/notes/services/crud.ts`
  - `src.modules.notes.services.crud.applyUpdate` (L213-L238) - Class
  - `src.modules.notes.services.crud.applyUpdate.then() callback` (L228-L237) - Function
  - `src.modules.notes.services.crud.deleteLoaded` (L273-L293) - Class
  - `src.modules.notes.services.crud.deleteLoaded.withTransaction() callback` (L277-L283) - Function
  - `src.modules.notes.services.crud.deleteLoaded.withTransaction() callback.then() callback` (L282-L282) - Function
  - `src.modules.notes.services.crud.deleteLoaded.then() callback` (L285-L293) - Function
- `src/modules/notes/services/personal-data.ts`
  - `src.modules.notes.services.personal-data.eraseForUser` (L95-L106) - Class
  - `src.modules.notes.services.personal-data.eraseForUser.then() callback.then() callback` (L99-L99) - Function
  - `src.modules.notes.services.personal-data.eraseForUser.then() callback` (L102-L105) - Function
  - `src.modules.notes.services.personal-data.eraseForUser.then() callback.<function>` (L102-L105) - Function
  - `src.modules.notes.services.personal-data.eraseForUser.then() callback.<function>.imageUrls.map() callback` (L103-L103) - Function
  - `src.modules.notes.services.personal-data.eraseForUser.then() callback.<function>.then() callback` (L104-L104) - Function

### Storage & I/O Adapter Layer
The low-level I/O adapters the image pipeline and uploads depend on: filesystem primitives (atomic write, move, prune), remote-image byte handling, the HTTP upload intake (getFormFiles/deleteUpload), and the cache + rate-limit stores. This is the durable-bytes and request-intake substrate beneath the digest pipeline.

**Related Classes/Methods**:

- `src.infrastructure.http.uploads.getFormFiles`:24-26
- `src.infrastructure.adapters.remote-image.digestBytes`:54-71

**Source Files:**

- `src/infrastructure/adapters/filesystem.ts`
  - `src.infrastructure.adapters.filesystem.deleteFile` (L52-L64) - Class
  - `src.infrastructure.adapters.filesystem.deleteFile.toolkitDeleteFile() callback` (L54-L63) - Function
- `src/infrastructure/adapters/image-store.ts`
  - `src.infrastructure.adapters.image-store.ImageStore.quarantine` (L61-L61) - Method
  - `src.infrastructure.adapters.image-store.ImageStore.readQuarantined` (L70-L70) - Method
  - `src.infrastructure.adapters.image-store.ImageStore.removeQuarantined` (L81-L81) - Method
  - `src.infrastructure.adapters.image-store.filesystemImageStore.quarantine` (L231-L241) - Method
  - `src.infrastructure.adapters.image-store.filesystemImageStore.removeQuarantined` (L245-L245) - Method
  - `src.infrastructure.adapters.image-store.createS3ImageStore.quarantine` (L459-L459) - Method
  - `src.infrastructure.adapters.image-store.createS3ImageStore.removeQuarantined` (L461-L461) - Method
  - `src.infrastructure.adapters.image-store.imageStore.quarantine` (L600-L600) - Method
  - `src.infrastructure.adapters.image-store.imageStore.removeQuarantined` (L602-L602) - Method
- `src/infrastructure/adapters/image.worker.ts`
  - `src.infrastructure.adapters.image.worker.settleWriteback` (L216-L248) - Class
  - `src.infrastructure.adapters.image.worker.settleWriteback.then() callback` (L223-L248) - Function
  - `src.infrastructure.adapters.image.worker.settleWriteback.then() callback.then() callback` (L244-L244) - Function
  - `src.infrastructure.adapters.image.worker.settleWriteback.then() callback.clearQuarantine.then() callback` (L247-L247) - Function
  - `src.infrastructure.adapters.image.worker.handleImageDigestJob` (L261-L316) - Class
  - `src.infrastructure.adapters.image.worker.handleImageDigestJob.then() callback` (L282-L283) - Function
  - `src.infrastructure.adapters.image.worker.handleImageDigestJob.then() callback.then() callback` (L283-L283) - Function
  - `src.infrastructure.adapters.image.worker.handleImageDigestJob.catch() callback` (L285-L315) - Function
  - `src.infrastructure.adapters.image.worker.handleImageDigestJob.catch() callback.then() callback` (L304-L304) - Function
- `src/infrastructure/adapters/media-bucket.ts`
  - `src.infrastructure.adapters.media-bucket.syncFixtureImages.present` (L96-L102) - Class
  - `src.infrastructure.adapters.media-bucket.syncFixtureImages.present.then() callback` (L98-L101) - Function
- `src/infrastructure/adapters/remote-image.ts`
  - `src.infrastructure.adapters.remote-image.digestBytes` (L54-L71) - Class
  - `src.infrastructure.adapters.remote-image.digestBytes.then() callback` (L60-L64) - Function
  - `src.infrastructure.adapters.remote-image.digestBytes.then() callback.finally() callback` (L62-L63) - Function
  - `src.infrastructure.adapters.remote-image.digestBytes.catch() callback` (L66-L69) - Function
  - `src.infrastructure.adapters.remote-image.digestBytes.catch() callback.then() callback` (L67-L69) - Function
- `src/infrastructure/http/middlewares/cache.ts`
  - `src.infrastructure.http.middlewares.cache.CacheOptions` (L202-L287) - Interface
  - `src.infrastructure.http.middlewares.cache.environmentCache` (L732-L736) - Class
  - `src.infrastructure.http.middlewares.cache.environmentCache.scopeKey` (L735-L735) - Method
- `src/infrastructure/http/middlewares/rate-limit-store.ts`
  - `src.infrastructure.http.middlewares.rate-limit-store.route.then() callback` (L144-L144) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.Escalation` (L221-L226) - Interface
  - `src.infrastructure.http.middlewares.rate-limit-store.escalatingStore.levels.Array.from() callback` (L249-L250) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.escalatingStore.levels` (L249-L251) - Class
  - `src.infrastructure.http.middlewares.rate-limit-store.then() callback` (L356-L356) - Function
- `src/infrastructure/http/middlewares/upload.ts`
  - `src.infrastructure.http.middlewares.upload.validateUploadedImages` (L293-L340) - Class
  - `src.infrastructure.http.middlewares.upload.validateUploadedImages.paths.map() callback` (L309-L309) - Function
  - `src.infrastructure.http.middlewares.upload.validateUploadedImages.then() callback` (L310-L338) - Function
  - `src.infrastructure.http.middlewares.upload.validateUploadedImages.then() callback.then() callback` (L335-L337) - Function
  - `src.infrastructure.http.middlewares.upload.validateUploadedImages.catch() callback` (L339-L339) - Function
  - `src.infrastructure.http.middlewares.upload.cleanupAfterPartialQuarantine` (L352-L361) - Class
  - `src.infrastructure.http.middlewares.upload.cleanupAfterPartialQuarantine.staged.map() callback` (L357-L357) - Function
  - `src.infrastructure.http.middlewares.upload.cleanupAfterPartialQuarantine.results.filter() callback` (L359-L359) - Function
  - `src.infrastructure.http.middlewares.upload.cleanupAfterPartialQuarantine.map() callback` (L360-L360) - Function
  - `src.infrastructure.http.middlewares.upload.releaseUnclaimedUpload` (L373-L383) - Class
  - `src.infrastructure.http.middlewares.upload.releaseUnclaimedUpload.response.once('close') callback` (L374-L382) - Function
  - `src.infrastructure.http.middlewares.upload.digestQuarantinedKeysInline` (L396-L428) - Class
  - `src.infrastructure.http.middlewares.upload.digestQuarantinedKeysInline.keys.map() callback` (L410-L410) - Function
  - `src.infrastructure.http.middlewares.upload.digestQuarantinedKeysInline.then() callback` (L412-L423) - Function
  - `src.infrastructure.http.middlewares.upload.then() callback.digested.map() callback` (L413-L413) - Function
  - `src.infrastructure.http.middlewares.upload.digestQuarantinedKeysInline.then() callback.digested.map() callback` (L414-L414) - Function
  - `src.infrastructure.http.middlewares.upload.digestQuarantinedKeysInline.then() callback.keys.map() callback` (L420-L420) - Function
  - `src.infrastructure.http.middlewares.upload.digestQuarantinedKeysInline.then() callback.then() callback` (L420-L421) - Function
  - `src.infrastructure.http.middlewares.upload.digestQuarantinedKeysInline.catch() callback` (L424-L427) - Function
  - `src.infrastructure.http.middlewares.upload.digestQuarantinedKeysInline.catch() callback.keys.map() callback` (L425-L425) - Function
  - `src.infrastructure.http.middlewares.upload.digestQuarantinedKeysInline.catch() callback.then() callback` (L425-L426) - Function
  - `src.infrastructure.http.middlewares.upload.quarantineUploadedImages` (L442-L517) - Class
  - `src.infrastructure.http.middlewares.upload.quarantineUploadedImages.staged.map() callback` (L454-L454) - Function
  - `src.infrastructure.http.middlewares.upload.quarantineUploadedImages.then() callback` (L456-L509) - Function
  - `src.infrastructure.http.middlewares.upload.quarantineUploadedImages.then() callback.then() callback` (L459-L460) - Function
  - `src.infrastructure.http.middlewares.upload.quarantineUploadedImages.catch() callback` (L516-L516) - Function
- `src/infrastructure/http/uploads.ts`
  - `src.infrastructure.http.uploads.getFormFiles` (L24-L26) - Function
  - `src.infrastructure.http.uploads.RequestImage` (L29-L58) - Interface
  - `src.infrastructure.http.uploads.deleteUpload` (L88-L88) - Method

### Job Dispatch & Consumer Resolution
The worker-side execution primitives and the kernel registry's consumer-resolution contract. registerWorkers (app/workers.ts) wires module-declared consumers into the in-process app and starts the durable drain; resolveConsumers (kernel/registry.ts) is the registry's job-dispatch projection that maps enabled modules to their typed handlers; dispatchJob (job-dispatch.ts) and startJobDrain (job-drain.ts) are the worker-side primitives that actually execute the jobs. The registry types (AppModule, ModuleConsumer, ImageTarget, PersonalDataSection/Subject, PublicEventProjection, SitemapEntry, TranslatableTarget, RouteMount) form the typed surface through which modules expose capabilities without src/ importing any module directly.

**Related Classes/Methods**:

- `src.app.workers.registerWorkers`:95-124
- `src.kernel.registry.resolveConsumers`:674-675
- `src.infrastructure.adapters.job-dispatch.dispatchJob`:36-56
- `src.infrastructure.adapters.job-drain.startJobDrain`:215-237

**Source Files:**

- `src/app/workers.ts`
  - `src.app.workers.registerWorkers` (L95-L124) - Class
  - `src.app.workers.registerWorkers.consumers.filter() callback` (L108-L108) - Function
  - `src.app.workers.registerWorkers.map() callback` (L109-L116) - Function
  - `src.app.workers.registerWorkers.map() callback.handler` (L113-L113) - Method
  - `src.app.workers.registerWorkers.then() callback` (L118-L123) - Function
- `src/infrastructure/adapters/image-signatures.ts`
  - `src.infrastructure.adapters.image-signatures.extensionForImage` (L142-L143) - Class
  - `src.infrastructure.adapters.image-signatures.extensionForImage.SUPPORTED_IMAGE_FORMATS.find() callback` (L143-L143) - Function
- `src/infrastructure/adapters/image.worker.ts`
  - `src.infrastructure.adapters.image.worker.enqueueImageDigest` (L334-L363) - Class
  - `src.infrastructure.adapters.image.worker.enqueueImageDigest.runInline` (L338-L347) - Class
  - `src.infrastructure.adapters.image.worker.enqueueImageDigest.runInline.then() callback` (L339-L346) - Function
  - `src.infrastructure.adapters.image.worker.enqueueImageDigest.runInline.then() callback.then() callback` (L346-L346) - Function
  - `src.infrastructure.adapters.image.worker.enqueueImageDigest.then() callback` (L357-L362) - Function
  - `src.infrastructure.adapters.image.worker.enqueueIfImagePending` (L383-L407) - Class
  - `src.infrastructure.adapters.image.worker.enqueueIfImagePending.then() callback` (L399-L406) - Function
- `src/infrastructure/adapters/job-dispatch.ts`
  - `src.infrastructure.adapters.job-dispatch.dispatchJob` (L36-L56) - Class
  - `src.infrastructure.adapters.job-dispatch.dispatchJob.then() callback` (L39-L56) - Function
  - `src.infrastructure.adapters.job-dispatch.then() callback.then() callback` (L45-L45) - Function
  - `src.infrastructure.adapters.job-dispatch.dispatchJob.then() callback.then() callback` (L46-L54) - Function
- `src/infrastructure/adapters/job-drain.ts`
  - `src.infrastructure.adapters.job-drain.startJobDrain` (L215-L237) - Class
  - `src.infrastructure.adapters.job-drain.startJobDrain.served` (L217-L217) - Class
  - `src.infrastructure.adapters.job-drain.startJobDrain.served.consumers.filter() callback` (L217-L217) - Function
- `src/infrastructure/adapters/logger.ts`
  - `src.infrastructure.adapters.logger.Logger.debug` (L47-L47) - Method
- `src/infrastructure/adapters/mailer.ts`
  - `src.infrastructure.adapters.mailer.withSpan('email.send') callback.then() callback` (L153-L159) - Function
  - `src.infrastructure.adapters.mailer.EmailContent` (L184-L196) - Interface
  - `src.infrastructure.adapters.mailer.enqueueEmail.dispatch` (L233-L254) - Class
  - `src.infrastructure.adapters.mailer.enqueueEmail.dispatch.then() callback` (L240-L254) - Function
  - `src.infrastructure.adapters.mailer.enqueueEmail.dispatch.catch() callback` (L262-L270) - Function
- `src/infrastructure/adapters/media-bucket.ts`
  - `src.infrastructure.adapters.media-bucket.fixtureFiles` (L48-L74) - Class
  - `src.infrastructure.adapters.media-bucket.fixtureFiles.FIXTURE_FOLDERS.map() callback` (L50-L72) - Function
  - `src.infrastructure.adapters.media-bucket.fixtureFiles.FIXTURE_FOLDERS.map() callback.then() callback.entries.filter() callback` (L58-L58) - Function
  - `src.infrastructure.adapters.media-bucket.fixtureFiles.FIXTURE_FOLDERS.map() callback.then() callback.map() callback` (L60-L65) - Function
  - `src.infrastructure.adapters.media-bucket.fixtureFiles.FIXTURE_FOLDERS.map() callback.then() callback` (L66-L71) - Function
  - `src.infrastructure.adapters.media-bucket.fixtureFiles.then() callback` (L74-L74) - Function
- `src/infrastructure/adapters/queue.ts`
  - `src.infrastructure.adapters.queue.parkedCounts` (L535-L559) - Class
  - `src.infrastructure.adapters.queue.parkedCounts.then() callback` (L541-L556) - Function
  - `src.infrastructure.adapters.queue.parkedCounts.then() callback.map() callback` (L543-L546) - Function
  - `src.infrastructure.adapters.queue.parkedCounts.then() callback.map() callback.then() callback` (L546-L546) - Function
  - `src.infrastructure.adapters.queue.parkedCounts.then() callback.then() callback` (L549-L552) - Function
  - `src.infrastructure.adapters.queue.parkedCounts.then() callback.then() callback.results.flatMap() callback` (L550-L551) - Function
  - `src.infrastructure.adapters.queue.parkedCounts.then() callback.finally() callback` (L554-L556) - Function
  - `src.infrastructure.adapters.queue.parkedCounts.then() callback.finally() callback.catch() callback` (L555-L555) - Function
  - `src.infrastructure.adapters.queue.parkedCounts.catch() callback` (L558-L558) - Function
  - `src.infrastructure.adapters.queue.assertJobQueue` (L616-L662) - Class
  - `src.infrastructure.adapters.queue.then() callback` (L630-L630) - Function
  - `src.infrastructure.adapters.queue.assertJobQueue.then() callback` (L661-L661) - Function
  - `src.infrastructure.adapters.queue.PublishOptions` (L667-L672) - Interface
  - `src.infrastructure.adapters.queue.publishToQueue` (L706-L757) - Class
  - `src.infrastructure.adapters.queue.publishToQueue.then() callback` (L716-L751) - Function
  - `src.infrastructure.adapters.queue.publishToQueue.then() callback.<function>` (L717-L751) - Function
  - `src.infrastructure.adapters.queue.publishToQueue.then() callback.<function>.ch.sendToQueue() callback` (L744-L749) - Function
  - `src.infrastructure.adapters.queue.publishToQueue.catch() callback` (L753-L756) - Function
  - `src.infrastructure.adapters.queue.ConsumeOptions` (L762-L779) - Interface
  - `src.infrastructure.adapters.queue.handleDelivery.issues.verdict.error.issues.map() callback` (L958-L958) - Function
  - `src.infrastructure.adapters.queue.settled.then() callback` (L975-L975) - Function
  - `src.infrastructure.adapters.queue.bindConsumer` (L1030-L1070) - Class
  - `src.infrastructure.adapters.queue.bindConsumer.then() callback.ch.consume() callback` (L1055-L1063) - Function
  - `src.infrastructure.adapters.queue.bindConsumer.then() callback` (L1066-L1068) - Function
  - `src.infrastructure.adapters.queue.consumeFromQueue` (L1106-L1112) - Class
  - `src.infrastructure.adapters.queue.consumeFromQueue.consumerBindings.set() callback` (L1109-L1109) - Function
- `src/infrastructure/config/store.ts`
  - `src.infrastructure.config.store.StoreState` (L24-L37) - Interface
  - `src.infrastructure.config.store.overrideEnvironment` (L115-L131) - Class
  - `src.infrastructure.config.store.overrideEnvironment.<function>` (L124-L130) - Function
- `src/infrastructure/persistence/job-store.ts`
  - `src.infrastructure.persistence.job-store.JobDocument` (L39-L57) - Interface
  - `src.infrastructure.persistence.job-store.holdJob` (L110-L115) - Class
  - `src.infrastructure.persistence.job-store.holdJob.then() callback` (L114-L114) - Function
  - `src.infrastructure.persistence.job-store.parkJob` (L198-L212) - Class
  - `src.infrastructure.persistence.job-store.parkJob.then() callback` (L212-L212) - Function
- `src/kernel/registry.ts`
  - `src.kernel.registry.ImageTarget` (L32-L50) - Interface
  - `src.kernel.registry.ModuleConsumer` (L66-L98) - Interface
  - `src.kernel.registry.ModuleConsumer.handler` (L79-L79) - Method
  - `src.kernel.registry.TranslatableTarget` (L110-L173) - Interface
  - `src.kernel.registry.PublicEventProjection` (L181-L187) - Interface
  - `src.kernel.registry.SitemapEntry` (L217-L222) - Interface
  - `src.kernel.registry.PersonalDataSubject` (L248-L276) - Interface
  - `src.kernel.registry.PersonalDataSection` (L332-L363) - Interface
  - `src.kernel.registry.RouteMount` (L387-L393) - Interface
  - `src.kernel.registry.AppModule` (L405-L616) - Interface
  - `src.kernel.registry.resolveConsumers` (L674-L675) - Class
  - `src.kernel.registry.resolveConsumers.appModules.flatMap() callback` (L675-L675) - Function
