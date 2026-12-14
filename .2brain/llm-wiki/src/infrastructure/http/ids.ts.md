---
source: src/infrastructure/http/ids.ts
source_sha256: 6b1a9e97be2fbc79e1a9c0bbe91994c961afcca052989328a86577a3cbe4eaf8
context_sha256: c432b0dc2cb7a2b32afde30cb8451c5683b3e6e6a29f43e5f5017f5c6f8c21f7
generated_at: 2026-12-14T07:50:24.624065+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/ids.ts

## Purpose
Gives a malformed id one answer per position in a request. An id in the URL path is refused with a 404, the same as an unknown id. An id in a body field or query filter is refused with a 422 `VALIDATION_ERROR` that names the field. A well-formed id is always returned in its lower-case stored spelling. "Malformed" means not this backend's own id (24 hex characters). The contract's shared `Id` schema is looser, so a value can pass it and still be rejected here.

## Key elements
- `CONTRACT_ID_PATTERN` – the regex source `^[0-9A-Za-z_-]+$` of the contract's shared `Id`. It is how id fields are recognised in a generated Zod schema. A test, `tests/cross-cutting/contract-scalars.test.ts`, checks it still matches `openapi.yaml`.
- `requireId(request, response, { notFound, name = 'id', surface = 'path' })` – reads one id through `readInput`.
  - A valid id is returned in stored form.
  - Otherwise it sends the refusal and returns `undefined`. The refusal is a 404 if `request.params` holds `name`, and a 422 field error if not.
- `RequiredId` – the options for `requireId`. `notFound` is an i18n key, a function returning a string or error item, or `null` for a bare 404 envelope. `name` and `surface` are optional.
- `withStoredIds(schema, data)` – returns a copy of parsed body or query data with every schema-declared id lower-cased into its stored spelling. It never mutates the request and never touches text outside id paths.
- `malformedIdIssues(schema, input, flagged?)` – returns 422 items for id fields in the raw input that are strings but not valid ids. It skips fields in `flagged`. It judges only strings, because a missing or mistyped field is the schema's own finding.
- Internal schema walk – `collectIdPaths` finds id locations by inspecting `_zod.def`. It follows objects, arrays (`'*'`), transparent wrappers, pipes, unions and intersections. `idPathsOf` caches the result per schema in a `WeakMap`. `carriedAt` and `storedAt` apply those paths to concrete input.
- `fieldIdIssue` – builds the 422 item. It uses `validation.required` when the value is `undefined` and `validation.invalid-format` otherwise.

## Relationships
- `src/infrastructure/http/request.ts` – supplies `readInput` and `RequestSurface`, which `requireId` uses to read the id.
- `src/infrastructure/http/response.ts` – supplies `rejectResponse`, `fieldError` and `ResponseErrorItem` for the refusals.
- `src/infrastructure/http/validation-messages.ts` – `attributeOf` supplies the field label used in the message.
- `src/infrastructure/i18n/index.ts` – `t` translates the messages and not-found copy. `src/infrastructure/i18n/context.ts` is a listed neighbor, but this file does not use it directly.
- `src/infrastructure/persistence/create-repository.ts` – supplies `isObjectIdString` and `toStoredId`, which define "well-formed" and the stored spelling.
- `src/infrastructure/object-guards.ts` – `isPlainObject` guards the object walks.
- `src/infrastructure/http/controller.ts`, the `src/infrastructure/surfaces/` controller factories (`create-delete-controller.ts`, `create-item-controller.ts`, `create-restore-controller.ts`, `create-update-controller.ts`) and the notes controllers (`delete-note.ts`, `post-note-event.ts`, `put-note-cover.ts`) – neighbors in the graph. The file shows no import links with them. Judging from their names, they are the likely callers of `requireId`, `withStoredIds` and `malformedIdIssues`.

## Notes
- A path id that is malformed is indistinguishable from a well-formed unknown id, because it gets the module's own not-found copy.
- Path versus body or query is decided by `Object.hasOwn(request.params, name)`. This is true only when a matched route template named the param.
- The schema is walked by reading Zod 4's `_zod.def`. A string field is treated as an id only if it carries a `string_format` check whose pattern source equals `CONTRACT_ID_PATTERN`.
- See `docs/understand/request-flow.md#a-malformed-id-has-one-answer-per-position`.
