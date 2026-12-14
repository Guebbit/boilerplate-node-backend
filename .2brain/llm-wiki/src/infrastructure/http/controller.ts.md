---
source: src/infrastructure/http/controller.ts
source_sha256: 3e6e4acd4bf149a65e040d401869839ec1e0b023750b05b3f5221b19c323868b
context_sha256: c650a6bdaca23287643032ace36879847dc633a705c13cf408a1a0fcea146945
generated_at: 2026-12-14T07:49:29.384199+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/controller.ts

## Purpose
Shared helpers for the steps every Express controller repeats: read input, validate it, call one service method, branch on the result, and catch errors. They are plain helpers and not a `defineController()` wrapper. A wrapper would add a stack frame, push the service result through a generic, and hide the `.catch()` call that the `controller-chain-must-catch` rule looks for in the AST.

## Key elements
- **`operationName(verb, entity, suffix?)`** builds the handler or operation name from the verb, the entity with its first letter capitalized, and an optional suffix. The suffix distinguishes an operation that would otherwise collide with another on the same entity. This is the single formula the controller factories under `infrastructure/surfaces/` use.
- **`namedHandler(operation, handler)`** returns a handler that carries `operation` as its function name. This name appears in stack traces, request log lines, and the generated `docs/modules/` tables. It wraps the handler in a function literal at a computed property key, which avoids `Object.defineProperty`.
- **`ServiceResult<TData>`** is the type `ResponseSuccess<TData> | ResponseReject`, the union of what `generateSuccess` and `generateReject` produce.
- **`refused(response, result)`** sends the rejection (`rejectResponse` with the result's status and errors) if the service refused, and returns `true`. It is a type predicate, so after `if (refused(...)) return;` the remaining `result` is narrowed to the success type with no cast. It covers only the refusal side. Success handling differs between controllers, so it is left to each one.
- **`catchAs(response, context)`** returns the error callback to pass to `.catch(...)`. It calls `rejectDatabaseError(response, context, error)`. The literal `.catch(` stays at the call site.
- **`parseBody(schema, body, response)`** runs `safeParse` on the generated Zod schema. On failure it responds 422 and returns `undefined`. On success it returns the data with ids converted to their stored form.

## Relationships
- **`src/infrastructure/http/response.ts`**: provides `rejectResponse`, `validationErrors`, and the `ResponseSuccess` and `ResponseReject` types. `refused` and `parseBody` use them to send 422 and service rejections.
- **`src/infrastructure/http/errors.ts`**: `catchAs` delegates to `rejectDatabaseError`.
- **`src/infrastructure/http/ids.ts`**: `parseBody` uses `malformedIdIssues` to flag malformed ids and `withStoredIds` to normalize ids in the parsed data.
- **`src/infrastructure/surfaces/` controller factories** (`create-delete-controller.ts`, `create-item-controller.ts`, `create-list-controller.ts`, `create-restore-controller.ts`, `create-search-controller.ts`, `create-update-controller.ts`): the factories derive their handler names from `operationName`. The doc comments name them as the consumers of this formula.
- **`src/modules/notes/controllers/`** (`delete-note.ts`, `post-note.ts`, `post-note-event.ts`, `put-note-cover.ts`), **`src/app/config-routes.ts`**, and **`src/infrastructure/adapters/logger.ts`**: these are graph neighbors of this file. The file does not show how they use these helpers.

## Notes
- `parseBody` both responds and extracts. When it returns `undefined`, a 422 has already been sent, so the caller must return immediately: `const body = parseBody(...); if (!body) return;`
- A bad id in the body is reported in the same 422, under the same `details.field`, as any other invalid field, so it never turns into a database error. The path-id counterpart is `requireId`, which lives elsewhere.
- Wrapping a handler to rename it is deliberate. A function stored under a computed key keeps its own name, so only a function literal takes the key's name.
- `./response` is imported directly because it is a sibling file, not a module.
