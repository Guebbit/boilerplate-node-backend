---
source: src/infrastructure/http/ids.ts
source_sha256: 6b1a9e97be2fbc79e1a9c0bbe91994c961afcca052989328a86577a3cbe4eaf8
context_sha256: 5a826a26d1500ca67c321344fc5eb02ba398bac1932e0cd3b105b5f2a4eeba8b
generated_at: 2026-12-14T10:41:10.316286+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/ids.ts

## Purpose
Gives a malformed id one answer per position in a request. A malformed id in the URL path gets a 404, the same as a well-formed unknown id. A malformed id in a body field or query filter gets a 422 `VALIDATION_ERROR` that names the field. Well-formed ids are returned in their stored, lower-case spelling. "Malformed" means not this backend's own id, which is 24 hex characters. The contract's shared `Id` is looser, so a value can pass the schema and still be rejected here.

## Key elements
- `CONTRACT_ID_PATTERN`: the contract's shared `Id` regex source (`^[0-9A-Za-z_-]+$`). A string field carrying this pattern is recognised as an id when a schema is walked.
- `requireId(request, response, { notFound, name = 'id', surface = 'path' })`: reads one id through `readInput`.
  - It returns the id in stored spelling when valid.
  - Otherwise it sends the refusal itself and returns `undefined`.
  - The refusal is a 404 when `request.params` holds `name`, and a 422 naming the field when it does not.
- `RequiredId`: the options type for `requireId`.
  - `notFound` is an i18n key, a function returning a string or error item, or `null` for a bare 404 envelope.
  - `name` and `surface` default to `id` and `path`.
- `withStoredIds(schema, data)`: returns a copy of parsed body or query data with every schema-declared id converted to its stored spelling. It never mutates the request's own objects and never touches text outside id paths.
- `malformedIdIssues(schema, input, flagged?)`: returns 422 error items for id fields that are strings but not valid object-id strings. Missing or mistyped fields are left to the schema's own findings, and fields in `flagged` are skipped to avoid duplicate items.
- Internal helpers:
  - `collectIdPaths` walks a Zod schema through `_zod.def`. It follows objects, arrays (path segment `'*'`), the transparent wrappers (`optional`, `nullable`, `default`, `prefault`, `nonoptional`, `readonly`), pipes, unions and intersections.
  - `idPathsOf` caches each schema's id paths in a `WeakMap`.
  - `carriedAt` and `storedAt` apply those paths to concrete input.
  - `fieldIdIssue` builds the error item.

## Relationships
- Reads input through `readInput` and `RequestSurface` in `request.ts`.
- Sends refusals through `rejectResponse`, `fieldError` and `ResponseErrorItem` from `response.ts`.
- Builds attribute names for messages with `attributeOf` from `validation-messages.ts`.
- Translates messages with `t` from `i18n`.
- Uses `isPlainObject` from `object-guards.ts`.
- Uses `isObjectIdString` and `toStoredId` from `src/infrastructure/persistence/create-repository.ts` to define and normalise ids.
- The neighbouring surface controllers, `controller.ts` and the module controllers are likely callers of `requireId`, `withStoredIds` and `malformedIdIssues`. This page's source does not show those call sites.

## Notes
- Position is decided by `Object.hasOwn(request.params, name)`: a matched route template is the only way `params` holds the name.
- `notFound` copy should match the module's own unknown-id answer so the two cases cannot be told apart.
- A missing value (`undefined`) yields `validation.required`. Any other bad value yields `validation.invalid-format`.
- The Zod schema walk relies on Zod 4's `_zod.def` internals. `tests/cross-cutting/contract-scalars.test.ts` checks that `CONTRACT_ID_PATTERN` still equals the one in `openapi.yaml`.
