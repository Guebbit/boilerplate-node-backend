---
source: src/infrastructure/http/controller.ts
generated_at: 2026-12-24T23:43:07.373198+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/controller.ts

## Purpose
Shared helpers for the steps every HTTP controller repeats: validate input, call one service method, branch on the result, and catch errors. They are written as plain helpers instead of a `defineController()` wrapper. A wrapper would add a stack frame pointing at the wrapper instead of the handler, force the service result through a generic, and hide the `.catch()` call that the `controller-chain-must-catch` AST rule looks for.

## Key elements
- **`operationName(verb, entity, suffix = '')`** builds the operation name from a lower-case verb, an entity name and an optional suffix. The first letter of `entity` is capitalized, so `'delete'` and `'account'` give `deleteAccount`. The name appears in stack traces, log lines and the generated `docs/modules/` tables.
- **`namedHandler(operation, handler)`** returns a forwarding function named `operation`. It uses a computed property key, which gives a function literal the key's name without `Object.defineProperty`. The return type is cast back to the handler's own type.
- **`ServiceResult<TData>`** is the type `ResponseSuccess<TData> | ResponseReject`, which is what a service returns.
- **`refused(response, result)`** sends the rejection and returns `true` if the service refused. It is a type predicate, so after `if (refused(...)) return;` the result narrows to a success. It covers only the refusal, because success handling differs between controllers.
- **`catchAs(response, context)`** returns a callback for `.catch(...)`. The callback forwards to `rejectDatabaseError(response, context, error)`.
- **`parseBody(schema, body, response)`** runs `schema.safeParse` and also checks for malformed ids. On failure it sends a 422 and returns `undefined`. On success it returns the parsed data with ids converted to their stored, lower-case form.

## Relationships
- `./response` supplies `rejectResponse`, `validationErrors`, and the `ResponseSuccess`/`ResponseReject` types. `refused` and `parseBody` use them to build error responses.
- `./errors` supplies `rejectDatabaseError`, which `catchAs` calls.
- `./ids` supplies `malformedIdIssues` and `withStoredIds`, which `parseBody` uses for id validation and normalization. The file's own comments refer to a separate `requireId` for path ids.
- The factories in `src/infrastructure/surfaces/` (`create-delete-controller`, `create-item-controller`, `create-list-controller`, `create-restore-controller`, `create-search-controller`, `create-update-controller`) derive handler names with `operationName`, as the file's comments state.
- The account controllers (`delete-account`, `delete-email-change`, `delete-oauth-link`, `delete-session`) and `src/app/config-routes.ts` are related through the dependency graph. The file does not show how they use these helpers.
- `src/infrastructure/adapters/logger.ts` is a graph neighbor. This file does not import it directly, so any link goes through `rejectDatabaseError`.

## Notes
- `parseBody` sends the 422 response itself. Callers must return immediately when it gives back `undefined`, for example `const body = parseBody(...); if (!body) return;`.
- `catchAs` exists so the literal `.catch(` stays at the call site. Keep that shape so `controller-chain-must-catch` still matches.
- `parseBody` merges Zod validation errors and malformed-id issues into one 422. They share the same `details.field` format, so a bad id is reported like any other bad field and never reaches the database.
