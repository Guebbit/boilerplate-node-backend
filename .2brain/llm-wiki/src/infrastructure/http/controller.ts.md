---
source: src/infrastructure/http/controller.ts
generated_at: 2026-12-14T10:40:18.359226+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/controller.ts

## Purpose
Shared helpers for the steps every Express controller repeats: validate input, call one service method, branch on the result, and catch errors. It deliberately uses plain helpers instead of a `defineController()` wrapper. That keeps the stack frame pointing at the handler, avoids passing the service result through a generic, and leaves the `.catch()` call visible to the `controller-chain-must-catch` AST rule.

## Key elements
- `operationName(verb, entity, suffix = '')` builds a handler name by joining the verb, the entity with its first letter capitalized, and the suffix (for example `'get'` + `'account'` gives `getAccount`). The `suffix` separates operations that would otherwise collide, for example `'Item'` for a read-one. It is the single formula the controller factories use for names that appear in stack traces, log lines and the generated `docs/modules/` tables.
- `namedHandler(operation, handler)` returns a forwarding function whose `.name` is `operation`. It does this with a computed property key holding a function literal, not `Object.defineProperty`. The return type stays `THandler`.
- `ServiceResult<TData>` is `ResponseSuccess<TData> | ResponseReject`, the type for what a service returns.
- `refused(response, result)` is a type predicate. If the result is a failure, it sends the rejection with `rejectResponse` and returns `true`. After `if (refused(...)) return;`, TypeScript narrows `result` to the success type. It handles only the refusal side. The success side is left to each controller.
- `catchAs(response, context)` returns an `(error) => void` callback that calls `rejectDatabaseError(response, context, error)`. Use it as `.catch(catchAs(...))`.
- `parseBody(schema, body, response)` runs `safeParse` on a body or query. On failure it sends a 422 and returns `undefined`. The caller must return without touching the response again. On success it returns the parsed data with any ids normalized by `withStoredIds` to their stored lower-case form.

## Relationships
- `./response`: `rejectResponse` and `validationErrors` send and build the rejections. The `ResponseSuccess` and `ResponseReject` types define `ServiceResult`.
- `./errors`: `rejectDatabaseError` is what `catchAs` calls.
- `./ids`: `malformedIdIssues` and `withStoredIds` let `parseBody` refuse malformed ids and normalize valid ones. The file's doc comment says `requireId` is the path-id counterpart.
- `src/infrastructure/surfaces/create-delete-controller.ts`, `create-item-controller.ts`, `create-list-controller.ts`, `create-restore-controller.ts`, `create-search-controller.ts`, `create-update-controller.ts`: the file's docs say these controller factories derive handler names from `operationName`. The helpers here are the shared pieces the controllers use.
- `src/modules/account/controllers/delete-account.ts`, `delete-email-change.ts`, `delete-oauth-link.ts`, `delete-session.ts`: account controllers that sit in the same controller layer.
- `src/app/config-routes.ts` and `src/infrastructure/adapters/logger.ts` are graph neighbors. This file does not import them directly. The doc comments tie names and the log line to the handler name.

## Notes
- `parseBody` both extracts and responds. Always write `const body = parseBody(...); if (!body) return;`.
- A bad id in a body is reported as a 422 under the same `details.field` as other validation errors, not as a database error.
- The literal `.catch(` must stay at each controller's call site. That is why `catchAs` returns a callback and not a wrapper.
