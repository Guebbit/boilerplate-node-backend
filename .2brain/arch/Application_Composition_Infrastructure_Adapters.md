---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Application_Composition_Infrastructure_Adapters
---

```mermaid
graph LR
    Background_Job_Pipeline_Upload_Lifecycle["Background Job Pipeline & Upload Lifecycle"]
    Image_Storage_Identification_Core["Image Storage & Identification Core"]
    HTTP_Composition_Request_Pipeline["HTTP Composition & Request Pipeline"]
    Background_Job_Pipeline_Upload_Lifecycle -- "Drains broker queue and executes image digest pipeline" --> Image_Storage_Identification_Core
    Background_Job_Pipeline_Upload_Lifecycle -- "calls" --> HTTP_Composition_Request_Pipeline
    Image_Storage_Identification_Core -- "calls" --> Background_Job_Pipeline_Upload_Lifecycle
    Image_Storage_Identification_Core -- "calls" --> HTTP_Composition_Request_Pipeline
    HTTP_Composition_Request_Pipeline -- "Dispatches image processing work (inline or async)" --> Background_Job_Pipeline_Upload_Lifecycle
    HTTP_Composition_Request_Pipeline -- "Admits, classifies, and quarantines uploaded image bytes" --> Image_Storage_Identification_Core
```

## Details

The application composition layer that the scenario runtime boots into: route installation (installRoutes), security middleware (installSecurity, installRequestParsing, origin checks, raw-body path detection), and the infrastructure adapters the app depends on at runtime — filesystem operations, image-signature identification, the ImageStore adapter, the image worker, and the job-dispatch / job-drain pipeline. This group is the target of bootAppInProcess: once the app is booted, these are the routes, guards, and adapters that handle requests and background work.

### Background Job Pipeline & Upload Lifecycle
The asynchronous work backbone. dispatchJob enqueues image-processing tasks onto the broker; the job-store provides state transitions (holdJob, parkJob) that implement the transactional outbox pattern — a job is held until the originating transaction commits, then released for the worker to drain. readUploadedImage and deleteUpload manage the ephemeral upload lifecycle (read the staged file, clean up after processing). listenOn and the server-lifecycle hooks coordinate graceful startup/shutdown of the worker process. The S3 store's deleteIfPresent / remove operations handle cleanup of failed or superseded derivatives. In the flow diagram this is the rightmost node: it receives dispatched work, executes it, and reports completion or failure back to the job store.

**Related Classes/Methods**:

- `src.infrastructure.adapters.job-dispatch.dispatchJob`:36-56
- `src.infrastructure.persistence.job-store.holdJob`:110-115
- `src.infrastructure.http.uploads.readUploadedImage`:68-117
- `src.infrastructure.runtime.server-lifecycle.listenOn`:49-59
- `src.infrastructure.adapters.image-store.createS3ImageStore.deleteIfPresent`:376-386

**Source Files:**

- `src/infrastructure/adapters/image-store.ts`
  - `src.infrastructure.adapters.image-store.ImageStore.remove` (L128-L128) - Method
  - `src.infrastructure.adapters.image-store.filesystemImageStore.remove` (L270-L296) - Method
  - `src.infrastructure.adapters.image-store.createS3ImageStore.deleteIfPresent` (L376-L386) - Class
  - `src.infrastructure.adapters.image-store.createS3ImageStore.deleteIfPresent.then() callback` (L386-L386) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.remove` (L477-L494) - Method
  - `src.infrastructure.adapters.image-store.imageStore.remove` (L605-L605) - Method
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
- `src/infrastructure/adapters/logger.ts`
  - `src.infrastructure.adapters.logger.Logger` (L45-L60) - Interface
  - `src.infrastructure.adapters.logger.Logger.debug` (L47-L47) - Method
  - `src.infrastructure.adapters.logger.Logger.log` (L59-L59) - Method
- `src/infrastructure/adapters/mailer.ts`
  - `src.infrastructure.adapters.mailer.enqueueEmail.dispatch` (L233-L254) - Class
  - `src.infrastructure.adapters.mailer.enqueueEmail.dispatch.then() callback` (L240-L254) - Function
  - `src.infrastructure.adapters.mailer.enqueueEmail.dispatch.catch() callback` (L262-L270) - Function
- `src/infrastructure/http/middlewares/request-logger.ts`
  - `src.infrastructure.http.middlewares.request-logger.requestLogger` (L16-L43) - Class
  - `src.infrastructure.http.middlewares.request-logger.requestLogger.response.once('finish') callback` (L20-L40) - Function
- `src/infrastructure/http/middlewares/upload.ts`
  - `src.infrastructure.http.middlewares.upload.releaseUnclaimedUpload` (L373-L383) - Class
  - `src.infrastructure.http.middlewares.upload.releaseUnclaimedUpload.response.once('close') callback` (L374-L382) - Function
- `src/infrastructure/http/uploads.ts`
  - `src.infrastructure.http.uploads.RequestImage` (L29-L58) - Interface
  - `src.infrastructure.http.uploads.readUploadedImage` (L68-L117) - Class
  - `src.infrastructure.http.uploads.deleteUpload` (L88-L88) - Method
  - `src.infrastructure.http.uploads.readUploadedImage.deleteUpload` (L115-L115) - Method
- `src/infrastructure/persistence/job-store.ts`
  - `src.infrastructure.persistence.job-store.holdJob` (L110-L115) - Class
  - `src.infrastructure.persistence.job-store.holdJob.then() callback` (L114-L114) - Function
  - `src.infrastructure.persistence.job-store.parkJob` (L198-L212) - Class
  - `src.infrastructure.persistence.job-store.parkJob.then() callback` (L212-L212) - Function
- `src/infrastructure/runtime/after-commit.ts`
  - `src.infrastructure.runtime.after-commit.afterCommit` (L20-L31) - Class
  - `src.infrastructure.runtime.after-commit.afterCommit.catch() callback` (L28-L31) - Function
- `src/infrastructure/runtime/server-lifecycle.ts`
  - `src.infrastructure.runtime.server-lifecycle.listenOn` (L49-L59) - Class
  - `src.infrastructure.runtime.server-lifecycle.listenOn.<function>` (L50-L59) - Function
  - `src.infrastructure.runtime.server-lifecycle.closeServer.<function>.cutTimer` (L123-L126) - Class
  - `src.infrastructure.runtime.server-lifecycle.closeServer.<function>.cutTimer.setTimeout() callback` (L124-L124) - Function
- `src/modules/account/scripts/refresh-breached-passwords.ts`
  - `src.modules.account.scripts.refresh-breached-passwords.downloadCorpus` (L76-L85) - Class
  - `src.modules.account.scripts.refresh-breached-passwords.downloadCorpus.map() callback` (L84-L84) - Function
  - `src.modules.account.scripts.refresh-breached-passwords.runScript() callback` (L120-L120) - Function
- `src/modules/account/services/erasure-ledger.ts`
  - `src.modules.account.services.erasure-ledger.reapplyOne` (L166-L190) - Class
  - `src.modules.account.services.erasure-ledger.reapplyOne.then() callback` (L185-L189) - Function
- `src/modules/account/services/export-rows.ts`
  - `src.modules.account.services.export-rows.removeRow` (L20-L21) - Class
  - `src.modules.account.services.export-rows.removeRow.then() callback` (L21-L21) - Function
  - `src.modules.account.services.export-rows.reapExpiredExports` (L32-L44) - Class
  - `src.modules.account.services.export-rows.reapExpiredExports.drain` (L33-L39) - Class
  - `src.modules.account.services.export-rows.reapExpiredExports.drain.then() callback` (L34-L39) - Function
  - `src.modules.account.services.export-rows.reapExpiredExports.drain.then() callback.due.map() callback` (L36-L36) - Function
  - `src.modules.account.services.export-rows.reapExpiredExports.drain.then() callback.then() callback` (L36-L37) - Function
  - `src.modules.account.services.export-rows.reapExpiredExports.then() callback` (L41-L42) - Function
  - `src.modules.account.services.export-rows.reapExpiredExports.then() callback.then() callback` (L42-L42) - Function
- `src/modules/account/services/export-store.ts`
  - `src.modules.account.services.export-store.openExport` (L103-L115) - Class
  - `src.modules.account.services.export-store.openExport.then() callback` (L109-L113) - Function
- `src/modules/account/services/export.ts`
  - `src.modules.account.services.export.insertRow` (L84-L107) - Class
  - `src.modules.account.services.export.insertRow.then() callback` (L98-L105) - Function
  - `src.modules.account.services.export.insertRow.then() callback.then() callback` (L100-L104) - Function
  - `src.modules.account.services.export.dispatch` (L115-L136) - Class
  - `src.modules.account.services.export.dispatch.then() callback` (L119-L136) - Function
  - `src.modules.account.services.export.rowOrRefusal` (L155-L170) - Class
  - `src.modules.account.services.export.rowOrRefusal.then() callback` (L160-L170) - Function
  - `src.modules.account.services.export.rowOrRefusal.then() callback.then() callback` (L166-L168) - Function
  - `src.modules.account.services.export.rowOrRefusal.then() callback.then() callback.then() callback` (L168-L168) - Function
  - `src.modules.account.services.export.readOwnExport` (L229-L237) - Class
  - `src.modules.account.services.export.readOwnExport.then() callback` (L230-L237) - Function
  - `src.modules.account.services.export.openOwnExport` (L249-L267) - Class
  - `src.modules.account.services.export.openOwnExport.then() callback` (L253-L267) - Function
  - `src.modules.account.services.export.openOwnExport.then() callback.then() callback` (L256-L266) - Function
- `src/modules/account/services/oauth.ts`
  - `src.modules.account.services.oauth.discardAvatar` (L256-L259) - Class
  - `src.modules.account.services.oauth.discardAvatar.then() callback` (L257-L259) - Function
- `src/modules/account/services/previous-email-cleanup.ts`
  - `src.modules.account.services.previous-email-cleanup.reapLapsedPreviousEmails` (L22-L25) - Class
  - `src.modules.account.services.previous-email-cleanup.reapLapsedPreviousEmails.then() callback` (L25-L25) - Function
- `src/modules/notes/services/cover.ts`
  - `src.modules.notes.services.cover.applyCover` (L45-L82) - Class
  - `src.modules.notes.services.cover.applyCover.then() callback.afterCommit('image enqueue') callback` (L62-L67) - Function
  - `src.modules.notes.services.cover.applyCover.then() callback.then() callback` (L72-L72) - Function
  - `src.modules.notes.services.cover.applyCover.then() callback` (L73-L81) - Function
- `src/modules/notes/services/crud.ts`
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
- `src/modules/users/services/image.ts`
  - `src.modules.users.services.image.enqueueIfPending` (L19-L25) - Class
  - `src.modules.users.services.image.enqueueIfPending.afterCommit('image enqueue') callback` (L22-L22) - Function
- `src/modules/users/services/own-account.ts`
  - `src.modules.users.services.own-account.eraseScheduledDeletion` (L155-L160) - Class
  - `src.modules.users.services.own-account.eraseScheduledDeletion.erase() callback` (L160-L160) - Function
- `src/modules/users/services/remove.ts`
  - `src.modules.users.services.remove.erase` (L98-L125) - Class
  - `src.modules.users.services.remove.erase.withTransaction() callback` (L104-L107) - Function
  - `src.modules.users.services.remove.erase.withTransaction() callback.then() callback` (L105-L106) - Function
  - `src.modules.users.services.remove.erase.then() callback` (L108-L125) - Function
  - `src.modules.users.services.remove.erase.then() callback.then() callback` (L124-L124) - Function
- `src/modules/users/services/update.ts`
  - `src.modules.users.services.update.saveThenClean` (L187-L199) - Class
  - `src.modules.users.services.update.saveThenClean.then() callback` (L192-L199) - Function

### Image Storage & Identification Core
The core storage and identification engine. identifyImage inspects magic-byte markers to classify uploaded bytes as PNG, JPEG, WebP, etc. The ImageStore interface (with putDerivative, promote, remove) is implemented by two adapters: createS3ImageStore (remote object storage) and filesystemImageStore (local disk), both writing via writeAtomically to prevent partial files. The queue adapter (parkedCounts) and job-drain pipeline provide the back-pressure mechanism that ensures the worker processes images at a sustainable rate. Media-bucket configuration and the config store parameterize which adapter is active. In the flow diagram this is the central processing node: it receives classified bytes, persists them, and emits derivative artifacts.

**Related Classes/Methods**:

- `src.infrastructure.adapters.image-signatures.identifyImage`:94-99
- `src.infrastructure.adapters.image-store.ImageStore`:51-141
- `src.infrastructure.adapters.image-store.createS3ImageStore`:347-502
- `src.infrastructure.adapters.image-store.writeAtomically`:223-224
- `src.infrastructure.adapters.queue.parkedCounts`:535-559

**Source Files:**

- `src/infrastructure/adapters/image-signatures.ts`
  - `src.infrastructure.adapters.image-signatures.hasMarker` (L84-L86) - Class
  - `src.infrastructure.adapters.image-signatures.hasMarker.marker.bytes.every() callback` (L86-L86) - Function
  - `src.infrastructure.adapters.image-signatures.identifyImage` (L94-L99) - Class
  - `src.infrastructure.adapters.image-signatures.identifyImage.SUPPORTED_IMAGE_FORMATS.find() callback` (L96-L98) - Function
  - `src.infrastructure.adapters.image-signatures.identifyImage.SUPPORTED_IMAGE_FORMATS.find() callback.every() callback` (L98-L98) - Function
  - `src.infrastructure.adapters.image-signatures.extensionForImage` (L142-L143) - Class
  - `src.infrastructure.adapters.image-signatures.extensionForImage.SUPPORTED_IMAGE_FORMATS.find() callback` (L143-L143) - Function
- `src/infrastructure/adapters/image-store.ts`
  - `src.infrastructure.adapters.image-store.ImageStore` (L51-L141) - Interface
  - `src.infrastructure.adapters.image-store.ImageStore.promote` (L102-L102) - Method
  - `src.infrastructure.adapters.image-store.ImageStore.putDerivative` (L116-L116) - Method
  - `src.infrastructure.adapters.image-store.ImageStore.reapUnreferenced` (L140-L140) - Method
  - `src.infrastructure.adapters.image-store.writeAtomically` (L223-L224) - Class
  - `src.infrastructure.adapters.image-store.writeAtomically.writeFileAtomically() callback` (L224-L224) - Function
  - `src.infrastructure.adapters.image-store.filesystemImageStore` (L230-L305) - Class
  - `src.infrastructure.adapters.image-store.filesystemImageStore.readQuarantined` (L243-L243) - Method
  - `src.infrastructure.adapters.image-store.filesystemImageStore.promote` (L247-L259) - Method
  - `src.infrastructure.adapters.image-store.filesystemImageStore.putDerivative` (L261-L268) - Method
  - `src.infrastructure.adapters.image-store.filesystemImageStore.remove.then() callback` (L294-L294) - Function
  - `src.infrastructure.adapters.image-store.filesystemImageStore.reapUnreferenced` (L298-L304) - Method
  - `src.infrastructure.adapters.image-store.filesystemImageStore.reapUnreferenced.then() callback` (L303-L303) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore` (L347-L502) - Class
  - `src.infrastructure.adapters.image-store.createS3ImageStore.put` (L358-L369) - Class
  - `src.infrastructure.adapters.image-store.createS3ImageStore.put.then() callback` (L369-L369) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep` (L394-L456) - Class
  - `src.infrastructure.adapters.image-store.createS3ImageStore.sweep.then() callback` (L411-L456) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.readQuarantined` (L460-L460) - Method
  - `src.infrastructure.adapters.image-store.createS3ImageStore.promote` (L463-L468) - Method
  - `src.infrastructure.adapters.image-store.createS3ImageStore.promote.then() callback` (L466-L466) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.putDerivative` (L470-L475) - Method
  - `src.infrastructure.adapters.image-store.createS3ImageStore.putDerivative.then() callback` (L473-L473) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.remove.then() callback` (L489-L489) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.remove.catch() callback` (L490-L493) - Function
  - `src.infrastructure.adapters.image-store.createS3ImageStore.reapUnreferenced` (L496-L500) - Method
  - `src.infrastructure.adapters.image-store.createS3ImageStore.reapUnreferenced.then() callback` (L500-L500) - Function
  - `src.infrastructure.adapters.image-store.imageStore` (L599-L607) - Class
  - `src.infrastructure.adapters.image-store.imageStore.readQuarantined` (L601-L601) - Method
  - `src.infrastructure.adapters.image-store.imageStore.promote` (L603-L603) - Method
  - `src.infrastructure.adapters.image-store.imageStore.putDerivative` (L604-L604) - Method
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
- `src/infrastructure/adapters/job-drain.ts`
  - `src.infrastructure.adapters.job-drain.startJobDrain.served` (L217-L217) - Class
  - `src.infrastructure.adapters.job-drain.startJobDrain.served.consumers.filter() callback` (L217-L217) - Function
- `src/infrastructure/adapters/media-bucket.ts`
  - `src.infrastructure.adapters.media-bucket.syncFixtureImages.present` (L96-L102) - Class
  - `src.infrastructure.adapters.media-bucket.syncFixtureImages.present.then() callback` (L98-L101) - Function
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
- `src/infrastructure/config/store.ts`
  - `src.infrastructure.config.store.overrideEnvironment` (L115-L131) - Class
  - `src.infrastructure.config.store.overrideEnvironment.<function>` (L124-L130) - Function

### HTTP Composition & Request Pipeline
The composition entry point that wires the Express application into a request-handling pipeline. installRoutes registers all domain routes and mounts middleware callbacks. installSecurity installs origin-check guards, CORS enforcement, and raw-body path detection so that binary image uploads bypass JSON parsing. installRequestParsing configures the JSON parser and content-type negotiation. This sub-component is the first hop in every request flow: it decides whether a request is admitted, how its body is parsed, and which route handler receives it. It also includes the filesystem adapter (deleteFile) and remote-image digest utilities that the route handlers invoke synchronously during request processing.

**Related Classes/Methods**:

- `src.app.routes.installRoutes`:27-83
- `src.app.security.installSecurity`:103-248
- `src.app.security.installRequestParsing`:256-332
- `src.app.security.isRawBodyPath`:51-57

**Source Files:**

- `src/app/routes.ts`
  - `src.app.routes.installRoutes` (L27-L83) - Class
  - `src.app.routes.app.use() callback` (L39-L42) - Function
  - `src.app.routes.installRoutes.app.use() callback` (L80-L82) - Function
- `src/app/security.ts`
  - `src.app.security.isRawBodyPath` (L51-L57) - Class
  - `src.app.security.isRawBodyPath.RAW_BODY_PATHS.some() callback` (L54-L55) - Function
  - `src.app.security.installSecurity` (L103-L248) - Class
  - `src.app.security.installSecurity.app.use() callback` (L149-L152) - Function
  - `src.app.security.installSecurity.origin` (L163-L182) - Method
  - `src.app.security.installRequestParsing` (L256-L332) - Class
  - `src.app.security.installRequestParsing.jsonParser` (L275-L297) - Class
  - `src.app.security.installRequestParsing.jsonParser.verify` (L288-L296) - Method
  - `src.app.security.installRequestParsing.app.use() callback` (L323-L324) - Function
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
  - `src.infrastructure.adapters.media-bucket.fixtureFiles` (L48-L74) - Class
  - `src.infrastructure.adapters.media-bucket.fixtureFiles.FIXTURE_FOLDERS.map() callback` (L50-L72) - Function
  - `src.infrastructure.adapters.media-bucket.fixtureFiles.FIXTURE_FOLDERS.map() callback.then() callback.entries.filter() callback` (L58-L58) - Function
  - `src.infrastructure.adapters.media-bucket.fixtureFiles.FIXTURE_FOLDERS.map() callback.then() callback.map() callback` (L60-L65) - Function
  - `src.infrastructure.adapters.media-bucket.fixtureFiles.FIXTURE_FOLDERS.map() callback.then() callback` (L66-L71) - Function
  - `src.infrastructure.adapters.media-bucket.fixtureFiles.then() callback` (L74-L74) - Function
- `src/infrastructure/adapters/remote-image.ts`
  - `src.infrastructure.adapters.remote-image.digestBytes` (L54-L71) - Class
  - `src.infrastructure.adapters.remote-image.digestBytes.then() callback` (L60-L64) - Function
  - `src.infrastructure.adapters.remote-image.digestBytes.then() callback.finally() callback` (L62-L63) - Function
  - `src.infrastructure.adapters.remote-image.digestBytes.catch() callback` (L66-L69) - Function
  - `src.infrastructure.adapters.remote-image.digestBytes.catch() callback.then() callback` (L67-L69) - Function
- `src/infrastructure/http/middlewares/content-type.ts`
  - `src.infrastructure.http.middlewares.content-type.declaredOperation` (L49-L54) - Class
  - `src.infrastructure.http.middlewares.content-type.declaredOperation.operations.find() callback` (L54-L54) - Function
  - `src.infrastructure.http.middlewares.content-type.requireDeclaredContentType` (L68-L101) - Class
  - `src.infrastructure.http.middlewares.content-type.requireDeclaredContentType.<function>` (L71-L100) - Function
- `src/infrastructure/http/middlewares/method-not-allowed.ts`
  - `src.infrastructure.http.middlewares.method-not-allowed.methodNotAllowed` (L69-L90) - Class
  - `src.infrastructure.http.middlewares.method-not-allowed.methodNotAllowed.<function>` (L74-L89) - Function
  - `src.infrastructure.http.middlewares.method-not-allowed.answerOptions` (L130-L160) - Class
  - `src.infrastructure.http.middlewares.method-not-allowed.answerOptions.<function>` (L135-L159) - Function
- `src/infrastructure/http/middlewares/rate-limit-store.ts`
  - `src.infrastructure.http.middlewares.rate-limit-store.route.then() callback` (L144-L144) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.Escalation` (L221-L226) - Interface
  - `src.infrastructure.http.middlewares.rate-limit-store.escalatingStore.levels.Array.from() callback` (L249-L250) - Function
  - `src.infrastructure.http.middlewares.rate-limit-store.escalatingStore.levels` (L249-L251) - Class
  - `src.infrastructure.http.middlewares.rate-limit-store.then() callback` (L356-L356) - Function
- `src/infrastructure/http/middlewares/upload.ts`
  - `src.infrastructure.http.middlewares.upload.cleanupAfterPartialQuarantine` (L352-L361) - Class
  - `src.infrastructure.http.middlewares.upload.cleanupAfterPartialQuarantine.staged.map() callback` (L357-L357) - Function
  - `src.infrastructure.http.middlewares.upload.cleanupAfterPartialQuarantine.results.filter() callback` (L359-L359) - Function
  - `src.infrastructure.http.middlewares.upload.cleanupAfterPartialQuarantine.map() callback` (L360-L360) - Function
  - `src.infrastructure.http.middlewares.upload.digestQuarantinedKeysInline` (L396-L428) - Class
  - `src.infrastructure.http.middlewares.upload.digestQuarantinedKeysInline.keys.map() callback` (L410-L410) - Function
  - `src.infrastructure.http.middlewares.upload.digestQuarantinedKeysInline.then() callback` (L412-L423) - Function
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
