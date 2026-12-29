---
source: src/infrastructure/http/controller.ts
source_sha256: 3e6e4acd4bf149a65e040d401869839ec1e0b023750b05b3f5221b19c323868b
context_sha256: 7898ff3ea91295086cf5be1d527c650b7ee4d95d14fb27fc14058ac456c42a03
generated_at: 2026-12-29T06:05:43.501677+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/controller.ts

## Purpose
Holds the small helpers that every Express controller repeats: naming the handler, rejecting a refused service result, catching errors, and validating the request body. They are plain helpers rather than a `defineController()` wrapper. A wrapper would add a stack frame, push the service result through a generic, and hide the `.catch()` call that the `controller-chain-must-catch` rule looks for in the AST.

## Key elements
- `operationName(verb, entity, suffix = '')` builds the operation name as `verb` + `entity` with its first letter capitalized + `suffix`. It does not change the case of `verb` (the caller passes it lower-case) or of the rest of `entity`. The controller factories use it to derive handler names.
- `namedHandler(operation, handler)` returns a forwarding function named `operation`, using a computed property key. Stack traces, the request log line, and the generated `docs/modules/` tables then show that name instead of an anonymous one. The return type stays the caller's `THandler`.
- `ServiceResult<TData>` is `ResponseSuccess<TData> | ResponseReject`, the union a service returns.
- `refused(response, result)` sends the rejection (status and errors) when the result is a failure and returns `true`. It is a type predicate, so after `if (refused(...)) return;` TypeScript treats `result` as the success type. It covers only the refusal side, because success handling differs between controllers.
- `catchAs(response, context)` returns an `(error) => void` callback for `.catch(...)`. It calls `rejectDatabaseError` with the context string. The literal `.catch(` stays at the call site.
- `parseBody(schema, body, response)` runs `safeParse` against a generated Zod schema. It also checks any id fields the schema declares for this backend's id format. On failure it sends a 422 combining the Zod validation errors and the malformed-id issues, then returns `undefined`. On success it returns the parsed data with ids in their stored, lower-case spelling.

## Relationships
- `./response` supplies `rejectResponse`, `validationErrors`, and the `ResponseSuccess` and `ResponseReject` types.
- `./errors` supplies `rejectDatabaseError`, which `catchAs` calls.
- `./ids` supplies `malformedIdIssues` and `withStoredIds`, which `parseBody` uses. The comments say the path-id counterpart is `requireId`.
- The factories in `src/infrastructure/surfaces/` (`create-delete-controller`, `create-item-controller`, `create-list-controller`, `create-restore-controller`, `create-search-controller`, `create-update-controller`) use these helpers. The comments say the factories derive handler names through `operationName`.
- The account controllers under `src/modules/account/controllers/` (`delete-account`, `delete-email-change`, `delete-oauth-link`, `delete-session`) are also neighbors in the dependency graph.
- `src/app/config-routes.ts` and `src/infrastructure/adapters/logger.ts` are neighbors in the graph, but this file does not import them.

## Notes
- `parseBody` both extracts and responds. The caller must return immediately on `undefined` and must not touch the response again: `const body = parseBody(...); if (!body) return;`.
- A bad id in the body is reported as one more 422 field error, under the same `details.field`. It is never allowed to reach the database and surface as a database error.
- `namedHandler` wraps the handler in a literal at the computed key because a function stored under a key keeps its own name.
- `./response` is imported directly, as a sibling file. The file's comments contrast this with `@infrastructure` reaching into `@modules`.
