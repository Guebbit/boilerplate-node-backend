---
tags:
  - 2brain
  - 2brain/arch
  - project/target-repo
type: architecture
component: Infrastructure_Adapters_HTTP_Surface
---

```mermaid
graph LR
    HTTP_Controller_Surface_Request_Response_Primitives["HTTP Controller Surface & Request/Response Primitives"]
    Live_Runtime_Adapters_Redis_SSE_Streaming_Observability_Readback["Live Runtime Adapters — Redis, SSE Streaming & Observability Readback"]
    Kernel_Ports_Cross_Cutting_HTTP_Middlewares["Kernel Ports & Cross-Cutting HTTP Middlewares"]
    Kernel_Ports_Cross_Cutting_HTTP_Middlewares -- "Middleware chain gates and enriches the request before the controller surface processes it" --> HTTP_Controller_Surface_Request_Response_Primitives
    Kernel_Ports_Cross_Cutting_HTTP_Middlewares -- "Redis-backed middlewares delegate connection lifecycle to the shared Redis adapter" --> Live_Runtime_Adapters_Redis_SSE_Streaming_Observability_Readback
```

## Details

The ports-and-adapters layer that the domain modules call into — Redis cache, HTTP controller/ids/schemas/SSE/upload primitives, and the kernel's registry/translation ports. This is the runtime substrate that the contract's request/response schemas and content-type generation describe; the generated Zod schemas and x- extensions in the OpenAPI bundle mirror the shapes defined here.

### HTTP Controller Surface & Request/Response Primitives
The shared HTTP surface every domain controller is built from. It provides the four-step controller contract (read input, validate, call one service method, branch on result, catch) as reusable helpers, plus the ID, schema, and upload primitives that shape request parsing and response envelopes. On top of these primitives, the surfaces/ controller factories generate the standard CRUD/search handlers for a module's entity. This is the layer whose request/response shapes the generated Zod schemas and OpenAPI bundle mirror.

**Related Classes/Methods**:

- `src.infrastructure.http.controller.namedHandler`:46-56
- `src.infrastructure.http.ids.RequiredId`:53-65
- `src.infrastructure.http.uploads.writeWithUploadedImage`:146-161
- `src.infrastructure.surfaces.create-item-controller.createItemController`:42-63

**Source Files:**

- `src/infrastructure/http/controller.ts`
  - `src.infrastructure.http.controller.namedHandler` (L46-L56) - Class
  - `src.infrastructure.http.controller.namedHandler.[operation]` (L54-L54) - Method
- `src/infrastructure/http/ids.ts`
  - `src.infrastructure.http.ids.RequiredId` (L53-L65) - Interface
- `src/infrastructure/http/schemas.ts`
  - `src.infrastructure.http.schemas.wellFormedLocale` (L77-L81) - Class
  - `src.infrastructure.http.schemas.wellFormedLocale.field.refine() callback` (L81-L81) - Function
- `src/infrastructure/http/uploads.ts`
  - `src.infrastructure.http.uploads.writeWithUploadedImage` (L146-L161) - Class
  - `src.infrastructure.http.uploads.writeWithUploadedImage.then() callback` (L157-L160) - Function
- `src/infrastructure/surfaces/create-delete-controller.ts`
  - `src.infrastructure.surfaces.create-delete-controller.DeleteControllerSpec` (L27-L44) - Interface
  - `src.infrastructure.surfaces.create-delete-controller.createDeleteController` (L52-L88) - Class
  - `src.infrastructure.surfaces.create-delete-controller.createDeleteController.namedHandler() callback` (L56-L87) - Function
  - `src.infrastructure.surfaces.create-delete-controller.createDeleteController.namedHandler() callback.withIfMatch() callback` (L79-L79) - Function
  - `src.infrastructure.surfaces.create-delete-controller.createDeleteController.namedHandler() callback.then() callback` (L80-L85) - Function
- `src/infrastructure/surfaces/create-item-controller.ts`
  - `src.infrastructure.surfaces.create-item-controller.ItemControllerSpec` (L18-L34) - Interface
  - `src.infrastructure.surfaces.create-item-controller.createItemController` (L42-L63) - Class
  - `src.infrastructure.surfaces.create-item-controller.createItemController.namedHandler() callback` (L46-L62) - Function
  - `src.infrastructure.surfaces.create-item-controller.createItemController.namedHandler() callback.then() callback` (L52-L60) - Function
- `src/infrastructure/surfaces/create-list-controller.ts`
  - `src.infrastructure.surfaces.create-list-controller.ListControllerSpec` (L17-L41) - Interface
  - `src.infrastructure.surfaces.create-list-controller.createListController` (L49-L78) - Class
  - `src.infrastructure.surfaces.create-list-controller.createListController.namedHandler() callback` (L58-L77) - Function
  - `src.infrastructure.surfaces.create-list-controller.createListController.namedHandler() callback.then() callback` (L73-L75) - Function
- `src/infrastructure/surfaces/create-restore-controller.ts`
  - `src.infrastructure.surfaces.create-restore-controller.RestoreControllerSpec` (L23-L44) - Interface
  - `src.infrastructure.surfaces.create-restore-controller.createRestoreController` (L52-L79) - Class
  - `src.infrastructure.surfaces.create-restore-controller.createRestoreController.namedHandler() callback` (L61-L78) - Function
  - `src.infrastructure.surfaces.create-restore-controller.createRestoreController.namedHandler() callback.then() callback` (L67-L76) - Function
  - `src.infrastructure.surfaces.create-restore-controller.createRestoreController.namedHandler() callback.then() callback.then() callback` (L71-L75) - Function
- `src/infrastructure/surfaces/create-search-controller.ts`
  - `src.infrastructure.surfaces.create-search-controller.SearchControllerSpec` (L17-L34) - Interface
  - `src.infrastructure.surfaces.create-search-controller.createSearchController` (L78-L104) - Class
  - `src.infrastructure.surfaces.create-search-controller.createSearchController.namedHandler() callback` (L87-L103) - Function
  - `src.infrastructure.surfaces.create-search-controller.createSearchController.namedHandler() callback.then() callback` (L99-L101) - Function
- `src/infrastructure/surfaces/create-update-controller.ts`
  - `src.infrastructure.surfaces.create-update-controller.clearableFields` (L115-L119) - Class
  - `src.infrastructure.surfaces.create-update-controller.clearableFields.filter() callback` (L118-L118) - Function
  - `src.infrastructure.surfaces.create-update-controller.clearableFields.map() callback` (L119-L119) - Function
  - `src.infrastructure.surfaces.create-update-controller.pipelineOf` (L141-L204) - Class
  - `src.infrastructure.surfaces.create-update-controller.pipelineOf.<function>` (L143-L204) - Function
  - `src.infrastructure.surfaces.create-update-controller.pipelineOf.<function>.<function>` (L149-L204) - Function
  - `src.infrastructure.surfaces.create-update-controller.<function>.<function>.then() callback` (L184-L187) - Function
  - `src.infrastructure.surfaces.create-update-controller.pipelineOf.<function>.<function>.then() callback.withIfMatch() callback` (L186-L186) - Function
  - `src.infrastructure.surfaces.create-update-controller.pipelineOf.<function>.<function>.then() callback` (L189-L201) - Function
  - `src.infrastructure.surfaces.create-update-controller.pipelineOf.<function>.<function>.then() callback.then() callback` (L198-L200) - Function
  - `src.infrastructure.surfaces.create-update-controller.createUpdateController.replaceFills` (L236-L238) - Class
  - `src.infrastructure.surfaces.create-update-controller.createUpdateController.replaceFills.filter() callback` (L237-L237) - Function
- `src/modules/account/controllers/delete-session.ts`
  - `src.modules.account.controllers.delete-session.deleteSession` (L25-L49) - Class
  - `src.modules.account.controllers.delete-session.deleteSession.then() callback` (L36-L47) - Function
- `src/modules/account/controllers/get-session.ts`
  - `src.modules.account.controllers.get-session.getSession` (L19-L38) - Class
  - `src.modules.account.controllers.get-session.getSession.then() callback` (L30-L36) - Function
- `src/modules/api-keys/controllers/delete-api-key.ts`
  - `src.modules.api-keys.controllers.delete-api-key.revokeApiKey` (L20-L32) - Class
  - `src.modules.api-keys.controllers.delete-api-key.revokeApiKey.then() callback` (L27-L30) - Function
- `src/modules/api-keys/controllers/get-api-key.ts`
  - `src.modules.api-keys.controllers.get-api-key.getApiKey` (L19-L30) - Class
  - `src.modules.api-keys.controllers.get-api-key.getApiKey.then() callback` (L25-L28) - Function
- `src/modules/api-keys/controllers/get-api-keys.ts`
  - `src.modules.api-keys.controllers.get-api-keys.listApiKeys` (L17-L27) - Class
  - `src.modules.api-keys.controllers.get-api-keys.listApiKeys.runList` (L25-L26) - Method
- `src/modules/api-keys/controllers/post-api-key.ts`
  - `src.modules.api-keys.controllers.post-api-key.mintApiKey` (L19-L37) - Class
  - `src.modules.api-keys.controllers.post-api-key.mintApiKey.then() callback` (L28-L35) - Function
- `src/modules/audit-logs/controllers/get-account-consultations.ts`
  - `src.modules.audit-logs.controllers.get-account-consultations.getAccountConsultations` (L16-L26) - Class
  - `src.modules.audit-logs.controllers.get-account-consultations.getAccountConsultations.runList` (L24-L25) - Method
- `src/modules/audit-logs/controllers/get-audit.ts`
  - `src.modules.audit-logs.controllers.get-audit.getAudit` (L17-L34) - Class
  - `src.modules.audit-logs.controllers.get-audit.getAudit.runList` (L28-L33) - Method
- `src/modules/locales/controllers/delete-locale-entry.ts`
  - `src.modules.locales.controllers.delete-locale-entry.deleteLocaleEntry` (L20-L38) - Class
  - `src.modules.locales.controllers.delete-locale-entry.deleteLocaleEntry.then() callback` (L32-L36) - Function
- `src/modules/locales/controllers/delete-locale.ts`
  - `src.modules.locales.controllers.delete-locale.deleteLocale` (L19-L27) - Class
  - `src.modules.locales.controllers.delete-locale.deleteLocale.then() callback` (L22-L26) - Function
- `src/modules/locales/controllers/get-entity-translations.ts`
  - `src.modules.locales.controllers.get-entity-translations.getEntityTranslations` (L19-L39) - Class
  - `src.modules.locales.controllers.get-entity-translations.getEntityTranslations.id` (L24-L26) - Class
  - `src.modules.locales.controllers.get-entity-translations.getEntityTranslations.id.notFound` (L25-L25) - Method
  - `src.modules.locales.controllers.get-entity-translations.getEntityTranslations.then() callback` (L31-L37) - Function
- `src/modules/locales/controllers/get-locale-entries.ts`
  - `src.modules.locales.controllers.get-locale-entries.listEntries` (L53-L80) - Class
  - `src.modules.locales.controllers.get-locale-entries.listEntries.then() callback` (L68-L78) - Function
  - `src.modules.locales.controllers.get-locale-entries.getLocaleEntry` (L108-L125) - Class
  - `src.modules.locales.controllers.get-locale-entries.getLocaleEntry.then() callback` (L120-L123) - Function
- `src/modules/locales/controllers/get-locale-messages.ts`
  - `src.modules.locales.controllers.get-locale-messages.getLocaleMessages` (L21-L49) - Class
  - `src.modules.locales.controllers.get-locale-messages.getLocaleMessages.then() callback` (L41-L46) - Function
- `src/modules/locales/controllers/get-locales.ts`
  - `src.modules.locales.controllers.get-locales.getLocales` (L27-L35) - Class
  - `src.modules.locales.controllers.get-locales.getLocales.then() callback` (L34-L34) - Function
  - `src.modules.locales.controllers.get-locales.getLocale` (L41-L55) - Class
  - `src.modules.locales.controllers.get-locales.getLocale.then() callback` (L48-L54) - Function
- `src/modules/locales/controllers/post-locale-activation.ts`
  - `src.modules.locales.controllers.post-locale-activation.switchLanguage` (L24-L39) - Class
  - `src.modules.locales.controllers.post-locale-activation.switchLanguage.<function>` (L26-L39) - Function
  - `src.modules.locales.controllers.post-locale-activation.switchLanguage.<function>.then() callback` (L28-L38) - Function
  - `src.modules.locales.controllers.post-locale-activation.switchLanguage.<function>.then() callback.then() callback` (L33-L37) - Function
- `src/modules/locales/controllers/post-locale-entry.ts`
  - `src.modules.locales.controllers.post-locale-entry.createLocaleEntry` (L25-L45) - Class
  - `src.modules.locales.controllers.post-locale-entry.createLocaleEntry.then() callback` (L34-L43) - Function
- `src/modules/locales/controllers/post-locale.ts`
  - `src.modules.locales.controllers.post-locale.createLocale` (L26-L59) - Class
  - `src.modules.locales.controllers.post-locale.createLocale.then() callback` (L43-L57) - Function
  - `src.modules.locales.controllers.post-locale.createLocale.then() callback.then() callback` (L48-L56) - Function
- `src/modules/locales/controllers/put-locale-entry.ts`
  - `src.modules.locales.controllers.put-locale-entry.replaceLocaleEntry` (L23-L54) - Class
  - `src.modules.locales.controllers.put-locale-entry.replaceLocaleEntry.then() callback` (L48-L52) - Function
- `src/modules/locales/controllers/update-entity-translations.ts`
  - `src.modules.locales.controllers.update-entity-translations.writeEntityTranslations` (L37-L74) - Class
  - `src.modules.locales.controllers.update-entity-translations.writeEntityTranslations.<function>` (L48-L74) - Function
  - `src.modules.locales.controllers.update-entity-translations.writeEntityTranslations.<function>.id` (L57-L59) - Class
  - `src.modules.locales.controllers.update-entity-translations.writeEntityTranslations.<function>.id.notFound` (L58-L58) - Method
  - `src.modules.locales.controllers.update-entity-translations.writeEntityTranslations.<function>.withIfMatch() callback` (L65-L65) - Function
  - `src.modules.locales.controllers.update-entity-translations.writeEntityTranslations.<function>.then() callback` (L66-L72) - Function
- `src/modules/locales/controllers/update-locale-entries.ts`
  - `src.modules.locales.controllers.update-locale-entries.importEntries` (L30-L68) - Class
  - `src.modules.locales.controllers.update-locale-entries.importEntries.<function>` (L32-L68) - Function
  - `src.modules.locales.controllers.update-locale-entries.importEntries.<function>.withIfMatch() callback` (L46-L53) - Function
  - `src.modules.locales.controllers.update-locale-entries.importEntries.<function>.then() callback` (L55-L64) - Function
- `src/modules/notes/controllers/delete-note.ts`
  - `src.modules.notes.controllers.delete-note.deleteNote` (L23-L33) - Class
  - `src.modules.notes.controllers.delete-note.deleteNote.withIfMatch() callback` (L27-L27) - Function
  - `src.modules.notes.controllers.delete-note.deleteNote.then() callback` (L28-L31) - Function
- `src/modules/notes/controllers/get-note.ts`
  - `src.modules.notes.controllers.get-note.getNote` (L15-L19) - Class
  - `src.modules.notes.controllers.get-note.getNote.fetch` (L18-L18) - Method
- `src/modules/notes/controllers/get-notes.ts`
  - `src.modules.notes.controllers.get-notes.getNotes` (L27-L31) - Class
  - `src.modules.notes.controllers.get-notes.getNotes.runSearch` (L30-L30) - Method
- `src/modules/notes/controllers/post-note-event.ts`
  - `src.modules.notes.controllers.post-note-event.eventHandler` (L30-L43) - Class
  - `src.modules.notes.controllers.post-note-event.eventHandler.namedHandler() callback` (L31-L43) - Function
  - `src.modules.notes.controllers.post-note-event.eventHandler.namedHandler() callback.then() callback` (L36-L41) - Function
- `src/modules/notes/controllers/post-note.ts`
  - `src.modules.notes.controllers.post-note.postNote` (L25-L39) - Class
  - `src.modules.notes.controllers.post-note.postNote.namedHandler('postNote') callback` (L25-L39) - Function
  - `src.modules.notes.controllers.post-note.postNote.namedHandler('postNote') callback.then() callback` (L31-L37) - Function
- `src/modules/notes/controllers/put-note-cover.ts`
  - `src.modules.notes.controllers.put-note-cover.putNoteCover` (L23-L47) - Class
  - `src.modules.notes.controllers.put-note-cover.putNoteCover.namedHandler('putNoteCover') callback` (L23-L47) - Function
  - `src.modules.notes.controllers.put-note-cover.putNoteCover.namedHandler('putNoteCover') callback.then() callback` (L41-L45) - Function
- `src/modules/observability/controllers/get-observability-audit.ts`
  - `src.modules.observability.controllers.get-observability-audit.getObservabilityAuditLogs` (L21-L38) - Class
  - `src.modules.observability.controllers.get-observability-audit.getObservabilityAuditLogs.runList` (L32-L37) - Method
- `src/modules/users/controllers/delete-users.ts`
  - `src.modules.users.controllers.delete-users.deleteUsers` (L24-L29) - Class
  - `src.modules.users.controllers.delete-users.deleteUsers.remove` (L26-L27) - Method
- `src/modules/users/controllers/get-user.ts`
  - `src.modules.users.controllers.get-user.getUserItem` (L22-L37) - Class
  - `src.modules.users.controllers.get-user.getUserItem.fetch` (L25-L36) - Method
  - `src.modules.users.controllers.get-user.getUserItem.fetch.then() callback` (L26-L36) - Function
- `src/modules/users/controllers/get-users.ts`
  - `src.modules.users.controllers.get-users.getUsers` (L37-L48) - Class
  - `src.modules.users.controllers.get-users.getUsers.runSearch` (L40-L47) - Method
  - `src.modules.users.controllers.get-users.getUsers.runSearch.then() callback` (L43-L46) - Function
  - `src.modules.users.controllers.get-users.getUsers.runSearch.then() callback.then() callback` (L46-L46) - Function
- `src/modules/users/controllers/post-user-activation.ts`
  - `src.modules.users.controllers.post-user-activation.switchHandler` (L24-L41) - Class
  - `src.modules.users.controllers.post-user-activation.switchHandler.namedHandler() callback` (L25-L41) - Function
  - `src.modules.users.controllers.post-user-activation.switchHandler.namedHandler() callback.then() callback` (L31-L39) - Function
  - `src.modules.users.controllers.post-user-activation.switchHandler.namedHandler() callback.then() callback.then() callback` (L34-L38) - Function
  - `src.modules.users.controllers.post-user-activation.postActivate.switchHandler('activateUserById') callback` (L44-L45) - Function
  - `src.modules.users.controllers.post-user-activation.postActivate` (L44-L46) - Class
  - `src.modules.users.controllers.post-user-activation.postDeactivate.switchHandler('deactivateUserById') callback` (L49-L50) - Function
  - `src.modules.users.controllers.post-user-activation.postDeactivate` (L49-L51) - Class
- `src/modules/users/controllers/post-user-restore.ts`
  - `src.modules.users.controllers.post-user-restore.restoreUsers` (L16-L22) - Class
  - `src.modules.users.controllers.post-user-restore.restoreUsers.restore` (L18-L18) - Method
  - `src.modules.users.controllers.post-user-restore.restoreUsers.present` (L19-L19) - Method
- `src/modules/users/controllers/post-user-role.ts`
  - `src.modules.users.controllers.post-user-role.answer` (L27-L45) - Class
  - `src.modules.users.controllers.post-user-role.answer.done.then() callback` (L34-L44) - Function
  - `src.modules.users.controllers.post-user-role.answer.done.then() callback.then() callback` (L39-L43) - Function
  - `src.modules.users.controllers.post-user-role.postAssignRole` (L48-L64) - Class
  - `src.modules.users.controllers.post-user-role.postAssignRole.namedHandler('assignUserRole') callback` (L50-L63) - Function
  - `src.modules.users.controllers.post-user-role.postRevokeRole` (L67-L80) - Class
  - `src.modules.users.controllers.post-user-role.postRevokeRole.namedHandler('revokeUserRole') callback` (L69-L79) - Function
- `src/modules/users/controllers/post-user.ts`
  - `src.modules.users.controllers.post-user.createUser` (L23-L83) - Class
  - `src.modules.users.controllers.post-user.createUser.writeWithUploadedImage() callback` (L58-L59) - Function
  - `src.modules.users.controllers.post-user.createUser.then() callback` (L61-L79) - Function
  - `src.modules.users.controllers.post-user.createUser.then() callback.then() callback` (L73-L78) - Function
  - `src.modules.users.controllers.post-user.createUser.catch() callback` (L80-L82) - Function
- `src/modules/users/model.ts`
  - `src.modules.users.model.DeliveredCodeState` (L199-L211) - Interface
  - `src.modules.users.model.TwoFactorMethodRecord` (L227-L242) - Interface
- `src/modules/users/services/credentials.ts`
  - `src.modules.users.services.credentials.mirrorSpentCode.entry` (L363-L363) - Class
  - `src.modules.users.services.credentials.mirrorSpentCode.entry.user.twoFactorMethods.find() callback` (L363-L363) - Function
- `src/modules/users/services/read.ts`
  - `src.modules.users.services.read.getById` (L33-L36) - Class
  - `src.modules.users.services.read.getById.then() callback` (L35-L35) - Function
- `src/modules/users/two-factor-write.ts`
  - `src.modules.users.two-factor-write.methodsAfter.addedMethods` (L280-L280) - Class
  - `src.modules.users.two-factor-write.methodsAfter.addedMethods.write.added.map() callback` (L280-L280) - Function
- `src/modules/webhooks/controllers/delete-subscription-secret.ts`
  - `src.modules.webhooks.controllers.delete-subscription-secret.deleteWebhookSubscriptionSecret` (L19-L34) - Class
  - `src.modules.webhooks.controllers.delete-subscription-secret.deleteWebhookSubscriptionSecret.then() callback` (L29-L32) - Function
- `src/modules/webhooks/controllers/delete-subscription.ts`
  - `src.modules.webhooks.controllers.delete-subscription.deleteWebhookSubscription` (L21-L34) - Class
  - `src.modules.webhooks.controllers.delete-subscription.deleteWebhookSubscription.withIfMatch() callback` (L26-L27) - Function
  - `src.modules.webhooks.controllers.delete-subscription.deleteWebhookSubscription.then() callback` (L29-L32) - Function
- `src/modules/webhooks/controllers/get-deliveries.ts`
  - `src.modules.webhooks.controllers.get-deliveries.listWebhookDeliveries` (L17-L30) - Class
  - `src.modules.webhooks.controllers.get-deliveries.listWebhookDeliveries.runList` (L28-L29) - Method
- `src/modules/webhooks/controllers/get-delivery.ts`
  - `src.modules.webhooks.controllers.get-delivery.getWebhookDelivery` (L18-L29) - Class
  - `src.modules.webhooks.controllers.get-delivery.getWebhookDelivery.then() callback` (L24-L27) - Function
- `src/modules/webhooks/controllers/get-subscription.ts`
  - `src.modules.webhooks.controllers.get-subscription.getWebhookSubscription` (L15-L19) - Class
  - `src.modules.webhooks.controllers.get-subscription.getWebhookSubscription.fetch` (L18-L18) - Method
- `src/modules/webhooks/controllers/get-subscriptions.ts`
  - `src.modules.webhooks.controllers.get-subscriptions.listWebhookSubscriptions` (L17-L31) - Class
  - `src.modules.webhooks.controllers.get-subscriptions.listWebhookSubscriptions.runList` (L29-L30) - Method
- `src/modules/webhooks/controllers/post-delivery-replay.ts`
  - `src.modules.webhooks.controllers.post-delivery-replay.replayWebhookDelivery` (L20-L32) - Class
  - `src.modules.webhooks.controllers.post-delivery-replay.replayWebhookDelivery.then() callback` (L27-L30) - Function
- `src/modules/webhooks/controllers/post-subscription-disable.ts`
  - `src.modules.webhooks.controllers.post-subscription-disable.disableWebhookSubscription` (L20-L38) - Class
  - `src.modules.webhooks.controllers.post-subscription-disable.disableWebhookSubscription.then() callback` (L30-L36) - Function
- `src/modules/webhooks/controllers/post-subscription-enable.ts`
  - `src.modules.webhooks.controllers.post-subscription-enable.enableWebhookSubscription` (L20-L35) - Class
  - `src.modules.webhooks.controllers.post-subscription-enable.enableWebhookSubscription.then() callback` (L27-L33) - Function
- `src/modules/webhooks/controllers/post-subscription-secret.ts`
  - `src.modules.webhooks.controllers.post-subscription-secret.createWebhookSubscriptionSecret` (L21-L45) - Class
  - `src.modules.webhooks.controllers.post-subscription-secret.createWebhookSubscriptionSecret.then() callback` (L31-L43) - Function
- `src/modules/webhooks/controllers/post-subscription.ts`
  - `src.modules.webhooks.controllers.post-subscription.createWebhookSubscription` (L24-L50) - Class
  - `src.modules.webhooks.controllers.post-subscription.createWebhookSubscription.then() callback` (L34-L48) - Function

### Live Runtime Adapters — Redis, SSE Streaming & Observability Readback
The live runtime substrate that keeps a request or stream alive and observable. It owns the Redis connection lifecycle (client construction, timeouts, graceful close, and connection-error classification), the SSE streaming primitive (per-user admission caps, header setup, periodic re-verification of access, and drain-time teardown), the authorization re-verification hook that re-checks a caller's rule via cookie, and the observability metric readback (request counters, latency percentiles, metric summation) that the contract's content-type and x-extensions describe at runtime.

**Related Classes/Methods**:

- `src.infrastructure.adapters.redis.isRedisConnectionError`:153-154
- `src.infrastructure.http.sse.openSseStream`:107-173
- `src.infrastructure.http.sse.SseStream`:81-94
- `src.kernel.middlewares.authorizations.stillHoldsRuleViaCookie`:981-989
- `src.modules.observability.http-readback.getLatencyPercentiles`:135-144

**Source Files:**

- `src/infrastructure/adapters/redis.ts`
  - `src.infrastructure.adapters.redis.isRedisConnectionError` (L153-L154) - Class
  - `src.infrastructure.adapters.redis.isRedisConnectionError.REDIS_CONNECTION_ERRORS.some() callback` (L154-L154) - Function
- `src/infrastructure/http/ids.ts`
  - `src.infrastructure.http.ids.storedAt` (L239-L248) - Class
  - `src.infrastructure.http.ids.storedAt.value.map() callback` (L244-L244) - Function
- `src/infrastructure/http/sse.ts`
  - `src.infrastructure.http.sse.SseStream` (L81-L94) - Interface
  - `src.infrastructure.http.sse.openSseStream` (L107-L173) - Class
  - `src.infrastructure.http.sse.openSseStream.onClose` (L168-L170) - Method
- `src/kernel/middlewares/authorizations.ts`
  - `src.kernel.middlewares.authorizations.stillHoldsRuleViaCookie` (L981-L989) - Class
  - `src.kernel.middlewares.authorizations.stillHoldsRuleViaCookie.then() callback` (L988-L988) - Function
- `src/modules/observability/controllers/get-observability-events.ts`
  - `src.modules.observability.controllers.get-observability-events.getObservabilityEvents` (L23-L40) - Class
  - `src.modules.observability.controllers.get-observability-events.getObservabilityEvents.observabilityService.streamObservabilityMetrics() callback` (L37-L38) - Function
- `src/modules/observability/controllers/get-observability-health.ts`
  - `src.modules.observability.controllers.get-observability-health.getObservabilityHealth` (L24-L30) - Class
  - `src.modules.observability.controllers.get-observability-health.getObservabilityHealth.then() callback` (L27-L29) - Function
- `src/modules/observability/controllers/get-observability-metrics-overview.ts`
  - `src.modules.observability.controllers.get-observability-metrics-overview.MetricSample` (L20-L23) - Interface
  - `src.modules.observability.controllers.get-observability-metrics-overview.readCounter` (L35-L47) - Class
  - `src.modules.observability.controllers.get-observability-metrics-overview.readCounter.then() callback` (L40-L45) - Function
  - `src.modules.observability.controllers.get-observability-metrics-overview.histogramCounts` (L53-L54) - Class
  - `src.modules.observability.controllers.get-observability-metrics-overview.histogramCounts.values.filter() callback` (L54-L54) - Function
  - `src.modules.observability.controllers.get-observability-metrics-overview.sumByLabels` (L59-L62) - Class
  - `src.modules.observability.controllers.get-observability-metrics-overview.sumByLabels.values.filter() callback` (L61-L61) - Function
  - `src.modules.observability.controllers.get-observability-metrics-overview.sumByLabels.values.filter() callback.every() callback` (L61-L61) - Function
  - `src.modules.observability.controllers.get-observability-metrics-overview.sumByLabels.reduce() callback` (L62-L62) - Function
  - `src.modules.observability.controllers.get-observability-metrics-overview.getObservabilityMetricsOverview` (L69-L124) - Class
  - `src.modules.observability.controllers.get-observability-metrics-overview.getObservabilityMetricsOverview.then() callback` (L80-L122) - Function
  - `src.modules.observability.controllers.get-observability-metrics-overview.getObservabilityMetricsOverview.then() callback.data.database.errorsTotal.databaseCommands.filter() callback` (L111-L111) - Function
- `src/modules/observability/http-readback.ts`
  - `src.modules.observability.http-readback.sumMetricValues` (L23-L24) - Class
  - `src.modules.observability.http-readback.sumMetricValues.values.reduce() callback` (L24-L24) - Function
  - `src.modules.observability.http-readback.LatencyBucket` (L27-L31) - Interface
  - `src.modules.observability.http-readback.aggregateLatencyBuckets.buckets.toSorted() callback` (L77-L77) - Function
  - `src.modules.observability.http-readback.aggregateLatencyBuckets.buckets.map() callback` (L78-L78) - Function
  - `src.modules.observability.http-readback.getHttpRequestCounters` (L119-L125) - Class
  - `src.modules.observability.http-readback.getHttpRequestCounters.then() callback` (L121-L124) - Function
  - `src.modules.observability.http-readback.getLatencyPercentiles` (L135-L144) - Class
  - `src.modules.observability.http-readback.getLatencyPercentiles.then() callback` (L136-L144) - Function
- `src/modules/observability/services/stream.ts`
  - `src.modules.observability.services.stream.buildObservabilityPayload` (L60-L91) - Class
  - `src.modules.observability.services.stream.buildObservabilityPayload.then() callback` (L66-L90) - Function
  - `src.modules.observability.services.stream.metricsPusher` (L102-L127) - Class
  - `src.modules.observability.services.stream.metricsPusher.<function>` (L105-L126) - Function
  - `src.modules.observability.services.stream.metricsPusher.<function>.then() callback` (L113-L121) - Function
  - `src.modules.observability.services.stream.metricsPusher.<function>.catch() callback` (L125-L125) - Function
  - `src.modules.observability.services.stream.streamObservabilityMetrics` (L140-L181) - Class
  - `src.modules.observability.services.stream.streamObservabilityMetrics.stream.onClose() callback` (L176-L180) - Function

### Kernel Ports & Cross-Cutting HTTP Middlewares
The ports-and-adapters boundary that lets the kernel and infrastructure resolve module-declared capabilities without importing src/modules/* (preserving the strict one-way layering invariant), plus the cross-cutting HTTP middlewares that gate every request. The kernel registry flattens each module's declared targets into lookups keyed by entity type, collection, or event name, and the translation port defines how a read path resolves user-authored content into the caller's language. The HTTP middlewares (environment cache, idempotency key claiming/reclaim, locale resolution, upload handling) are the request-gating layer that sits in front of the controller surface.

**Related Classes/Methods**:

- `src.kernel.registry.resolveTranslatables`:690-700
- `src.kernel.registry.resolveLanguageNeutralReads`:787-795
- `src.kernel.translation.TranslationPort`:66-175
- `src.infrastructure.http.middlewares.idempotency.claimIdempotencyKey`:595-620
- `src.infrastructure.http.middlewares.cache.environmentCache`:732-736

**Source Files:**

- `src/infrastructure/http/middlewares/cache.ts`
  - `src.infrastructure.http.middlewares.cache.CacheOptions` (L202-L287) - Interface
  - `src.infrastructure.http.middlewares.cache.environmentCache` (L732-L736) - Class
  - `src.infrastructure.http.middlewares.cache.environmentCache.scopeKey` (L735-L735) - Method
- `src/infrastructure/http/middlewares/idempotency.ts`
  - `src.infrastructure.http.middlewares.idempotency.hasPrototypeKey` (L71-L76) - Class
  - `src.infrastructure.http.middlewares.idempotency.hasPrototypeKey.value.some() callback` (L72-L72) - Function
  - `src.infrastructure.http.middlewares.idempotency.hasPrototypeKey.some() callback` (L75-L75) - Function
  - `src.infrastructure.http.middlewares.idempotency.tellStaffOutcomeUnknown` (L289-L324) - Class
  - `src.infrastructure.http.middlewares.idempotency.tellStaffOutcomeUnknown.then() callback` (L309-L315) - Function
  - `src.infrastructure.http.middlewares.idempotency.tellStaffOutcomeUnknown.catch() callback` (L317-L323) - Function
  - `src.infrastructure.http.middlewares.idempotency.reclaimAbandoned` (L336-L370) - Class
  - `src.infrastructure.http.middlewares.idempotency.reclaimAbandoned.then() callback` (L354-L370) - Function
  - `src.infrastructure.http.middlewares.idempotency.onDuplicateKey` (L542-L588) - Class
  - `src.infrastructure.http.middlewares.idempotency.onDuplicateKey.then() callback` (L552-L579) - Function
  - `src.infrastructure.http.middlewares.idempotency.onDuplicateKey.catch() callback` (L580-L588) - Function
  - `src.infrastructure.http.middlewares.idempotency.claimIdempotencyKey` (L595-L620) - Class
  - `src.infrastructure.http.middlewares.idempotency.claimIdempotencyKey.then() callback` (L608-L611) - Function
  - `src.infrastructure.http.middlewares.idempotency.claimIdempotencyKey.catch() callback` (L612-L619) - Function
  - `src.infrastructure.http.middlewares.idempotency.requireIdempotencyKey` (L724-L739) - Class
  - `src.infrastructure.http.middlewares.idempotency.requireIdempotencyKey.requireIdempotencyKey` (L725-L739) - Function
- `src/infrastructure/http/middlewares/locale.ts`
  - `src.infrastructure.http.middlewares.locale.setLanguageNeutralReads` (L68-L72) - Class
  - `src.infrastructure.http.middlewares.locale.setLanguageNeutralReads.map() callback` (L70-L70) - Function
  - `src.infrastructure.http.middlewares.locale.isLanguageNeutral` (L83-L87) - Class
  - `src.infrastructure.http.middlewares.locale.isLanguageNeutral.languageNeutralPatterns.some() callback` (L86-L86) - Function
- `src/infrastructure/http/middlewares/upload.ts`
  - `src.infrastructure.http.middlewares.upload.withLocaleRestored` (L222-L229) - Class
  - `src.infrastructure.http.middlewares.upload.withLocaleRestored.<function>` (L224-L229) - Function
  - `src.infrastructure.http.middlewares.upload.withLocaleRestored.<function>.middleware() callback` (L225-L229) - Function
  - `src.infrastructure.http.middlewares.upload.upload` (L540-L542) - Class
  - `src.infrastructure.http.middlewares.upload.upload.image` (L541-L541) - Method
- `src/kernel/registry.ts`
  - `src.kernel.registry.resolveTranslatables` (L690-L700) - Class
  - `src.kernel.registry.resolveTranslatables.appModules.flatMap() callback` (L698-L698) - Function
  - `src.kernel.registry.resolveLanguageNeutralReads` (L787-L795) - Class
  - `src.kernel.registry.resolveLanguageNeutralReads.appModules.flatMap() callback` (L790-L791) - Function
  - `src.kernel.registry.resolveLanguageNeutralReads.appModules.flatMap() callback.map() callback` (L791-L791) - Function
- `src/kernel/translation.ts`
  - `src.kernel.translation.TranslationPort` (L66-L175) - Interface
- `src/modules/locales/module.ts`
  - `src.modules.locales.module.onRegistered` (L40-L80) - Class
  - `src.modules.locales.module.onRegistered.registerLocaleOverrideProvider() callback` (L47-L47) - Function
  - `src.modules.locales.module.onRegistered.readAll` (L64-L67) - Method
  - `src.modules.locales.module.onRegistered.readAll.then() callback` (L67-L67) - Function
  - `src.modules.locales.module.onRegistered.readAll.then() callback.rows.map() callback` (L67-L67) - Function
  - `src.modules.locales.module.onRegistered.canPreviewDrafts` (L69-L69) - Method
  - `src.modules.locales.module.onRegistered.readServed` (L70-L73) - Method
  - `src.modules.locales.module.onRegistered.readServed.then() callback` (L73-L73) - Function
  - `src.modules.locales.module.onRegistered.readServed.then() callback.rows.map() callback` (L73-L73) - Function
- `src/modules/locales/routes.ts`
  - `src.modules.locales.routes.messagesCache` (L93-L99) - Class
  - `src.modules.locales.routes.messagesCache.scopeKey` (L98-L98) - Method
  - `src.modules.locales.routes.publicLocaleCache` (L113-L121) - Class
  - `src.modules.locales.routes.publicLocaleCache.scopeKey` (L119-L120) - Method
- `src/modules/locales/services/translations.ts`
  - `src.modules.locales.services.translations.clearOmittedInPayload` (L438-L449) - Class
  - `src.modules.locales.services.translations.clearOmittedInPayload.map() callback` (L443-L448) - Function
