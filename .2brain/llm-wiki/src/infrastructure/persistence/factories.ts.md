---
source: src/infrastructure/persistence/factories.ts
source_sha256: c1ab18dff7e4b44e1f65268c7e8fd4fb1325861119260c90f9b6a44fa01fa576
context_sha256: 0df2973033f4a9b87af94be4790b3721efef530b0c9621bde40ae313eb60f9da
generated_at: 2026-12-14T08:00:39.180441+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/factories.ts

## Purpose
Shared helpers for building test/seed factories across modules. It centralizes the repeated parts of a factory: an `_id`, a `createdAt`/`updatedAt` pair, and the type of the overrides bag. Because schemas use `timestamps: true`, a supplied `createdAt` is kept on insert, and `updatedAt` matches it unless also supplied. Dates therefore reach a written document exactly as given.

## Key elements
- **`FactoryIdentity`**: interface with optional `id` (24-char hex), `createdAt` and `updatedAt` (`Date | string`). These are accepted by every factory on top of its own fields.
- **`OverridesFor<TEntity>`**: overrides type derived from a contract entity. It is `FactoryIdentity` plus `Partial` of the entity minus `id`/`createdAt`/`updatedAt`/`deletedAt`, plus `deletedAt?: Date | string`. A field renamed in `openapi.yaml` turns stale call sites red at `tsc` time.
- **`toDate(value)`**: converts a wire date (ISO string or `Date`) to a `Date`, and passes `undefined` through unchanged.
- **`toObjectId(id?)`**: returns a fresh `Types.ObjectId` when `id` is omitted, otherwise an ObjectId built from the given string.
- **`identityOf({ id, createdAt, updatedAt })`**: returns `{ _id, createdAt, updatedAt }`.
  - `createdAt` defaults to the ObjectId's embedded timestamp.
  - `updatedAt` defaults to `createdAt`.

## Relationships
- `tests/unit/infrastructure/persistence/factories.test.ts` is the unit test for these helpers.
- The docs say each module's `factories.ts` would otherwise repeat this logic, so module factories are the intended consumers. None are listed among the graph neighbors.
- `toDate` is meant to be paired with `stripUndefined` from `@infrastructure/object-guards`. An absent date then leaves no key behind, so `deletedAt` is either present or missing, never present-and-undefined.
- The file depends on `mongoose` (`Types`).

## Notes
- `getTimestamp()` has one-second granularity. Rows built in the same second share an identical `createdAt` by default. Tests that sort or paginate by it must pass their own dates.
- The module does not check that `createdAt`, `updatedAt` and `deletedAt` are consistent with each other. A test that cares about ordering must state them.
- `id` is typically omitted outside the seed dataset, so a fresh id is generated.
