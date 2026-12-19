---
source: src/infrastructure/http/controller.ts
generated_at: 2026-12-19T06:13:12.484762+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/controller.ts

## Purpose
Shared helpers for the steps every Express controller repeats: read input, validate it, call one service method, branch on the result, and catch errors. They are plain helper functions instead of a `defineController()` wrapper. A wrapper would add a stack frame that points at the wrapper rather than the handler, push the service result through a generic, and hide the `.catch()` call that the `controller-chain-must-catch` AST rule looks for.

## Key elements
- `operationName(verb, entity, suffix = '')`: builds the handler name `verb + Capitalized(entity) + suffix`. For example, verb `'delete'` and entity `'account'` give `deleteAccount`. The surface controller factories use it. The name appears in stack traces, log lines and the generated `docs/modules/` tables.
- `namedHandler(operation, handler)`: returns a forwarding function whose `name` is `operation`. It does this with a computed property key, so it needs no `Object.defineProperty`. The return type is the same as the handler's type.
- `ServiceResult<TData>`: type alias for `ResponseSuccess<TData> | ResponseReject`, the envelope a service returns.
- `refused(response, result)`: if the result is a failure, it sends the rejection with `rejectResponse` and returns `true`. It is a type predicate, so after `if (refused(...)) return;` the result is narrowed to the success type. It handles only the refusal side. Success handling differs between controllers, so it is left to each one.
- `catchAs(response, context)`: returns an error callback that calls `rejectDatabaseError(response, context, error)`. It is meant to be passed to a `.catch(...)` written at the call site.
- `parseBody(schema, body, response)`: runs `schema.safeParse` on the body or query. It also checks any id fields the schema declares for being this backend's own id format. On failure it sends a 422 that combines the Zod validation errors with the malformed-id issues, then returns `undefined`. On success it returns the parsed data with ids converted to their stored, lower-case form (via `withStoredIds`).

## Relationships
- `src/infrastructure/http/response.ts`: supplies `rejectResponse`, `validationErrors` and the `ResponseSuccess` and `ResponseReject` types. `refused` and `parseBody` use them to send 422 and other rejections.
- `src/infrastructure/http/errors.ts`: supplies `rejectDatabaseError`, which `catchAs` delegates to.
- `src/infrastructure/http/ids.ts`: supplies `malformedIdIssues` and `withStoredIds`, which `parseBody` uses to reject bad ids and normalize good ones. The path-id counterpart, `requireId`, is mentioned in the doc comment as the other half of this rule and is not in this file.
- `src/infrastructure/surfaces/create-delete-controller.ts`, `create-item-controller.ts`, `create-list-controller.ts`, `create-restore-controller.ts`, `create-search-controller.ts` and `create-update-controller.ts`: the controller factories that, according to the `operationName` doc comment, derive handler names from it.
- `src/modules/account/controllers/delete-account.ts`, `delete-email-change.ts`, `delete-oauth-link.ts` and `delete-session.ts`: module controllers that are neighbors in the dependency graph. The file content does not show how they use these helpers.
- `src/app/config-routes.ts` and `src/infrastructure/adapters/logger.ts` are graph neighbors. This file does not import them or show any interaction with them.

## Notes
- `parseBody` sends the response itself. When it returns `undefined`, the caller must return immediately and not touch the response again: `const body = parseBody(...); if (!body) return;`.
- `catchAs` exists so the literal `.catch(` stays visible in each controller. This keeps the `controller-chain-must-catch` lint rule working.
- The id check in `parseBody` reports its issues under the same `details.field` as the Zod errors. It skips fields Zod has already flagged, so a bad id is reported as one more bad field and not as a database error.
