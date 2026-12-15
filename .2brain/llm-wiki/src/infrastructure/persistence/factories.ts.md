---
source: src/infrastructure/persistence/factories.ts
source_sha256: c1ab18dff7e4b44e1f65268c7e8fd4fb1325861119260c90f9b6a44fa01fa576
context_sha256: 0406290e387c6c25e5ccf233102db8ba8a843374729fe2a0eeb3c0227e055cfc
generated_at: 2026-12-14T10:51:59.454093+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/factories.ts

## Purpose
Shared helpers for building test/seed factories in each module's `factories.ts`. It centralizes the repeated parts: an `_id`, a pair of timestamps, and the type of the overrides bag. Because schemas use `timestamps: true`, which keeps a supplied `createdAt` on insert and sets `updatedAt` to match unless supplied, the values produced here reach a written document as given, not just a built one.

## Key elements
- **`FactoryIdentity`**: interface for the identity overrides every factory accepts. `id` is an optional 24-char hex string, and `createdAt` and `updatedAt` are optional `Date | string` values.
- **`OverridesFor<TEntity>`**: the overrides type, derived from the contract entity. It is `FactoryIdentity`, plus a `Partial` of the entity minus `id`/`createdAt`/`updatedAt`/`deletedAt`, plus `deletedAt?: Date | string`. A field renamed in `openapi.yaml` (the source of truth) breaks stale call sites at `tsc` time.
- **`toDate(value)`**: converts a `Date | string` to a `Date` and passes `undefined` through. Paired with `stripUndefined` (`@infrastructure/object-guards`), an absent date leaves no key behind, so `deletedAt` is either present or missing, never present-and-undefined.
- **`toObjectId(id?)`**: returns a fresh `Types.ObjectId` when `id` is `undefined`, otherwise one built from the given string.
- **`identityOf({ id, createdAt, updatedAt })`**: returns `{ _id, createdAt, updatedAt }`. `createdAt` defaults to the ObjectId's embedded timestamp, and `updatedAt` defaults to `createdAt`.

## Relationships
- `src/modules/locales/factories.ts` and `src/modules/users/factories.ts` are the module factories that this shared code exists for.
- `tests/unit/infrastructure/persistence/factories.test.ts` is the unit test for this module.

## Notes
- `getTimestamp()` has one-second granularity. Rows built in the same second share an identical `createdAt` unless the id differs in its leading bytes, so a test that sorts or paginates by `createdAt` must pass explicit dates.
- Nothing here checks that `createdAt`, `updatedAt` and `deletedAt` are consistent with each other. A test that cares about their ordering must state them.
- `id` is omitted outside the seed dataset, where a fresh id is what a test wants.
