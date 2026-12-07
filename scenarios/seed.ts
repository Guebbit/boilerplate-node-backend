/**
 * @module
 * The seeding primitive every scenario module writes fixtures through — just a repository shape
 * and a fixture with a fixed `_id`, nothing that knows about any one domain.
 */

import type { Types } from 'mongoose';

/** Whether a fixture was written or was already present. Counted by the runner. */
export type SeedOutcome = 'created' | 'skipped';

/**
 * The slice of a repository seeding needs. Structural, so every module's repository satisfies it.
 *
 * Generic over the fixture rather than `create: (data: never)` — `never` made every repository
 * assignable at the cost of an `as never` cast at the one call site that used it. Naming the type
 * checks the fixture against the repository that will actually store it.
 */
export interface SeedRepository<TFixture> {
    /** Looks the row up, to see whether it is already seeded. */
    findById: (id: string) => PromiseLike<unknown>;
    /** Writes the fixture. */
    create: (data: TFixture) => Promise<unknown>;
}

/**
 * Insert one fixture by its fixed `_id`, unless it is already there.
 *
 * `create()`/`save()` rather than `updateOne(..., { upsert: true })`, so pre-save hooks still run —
 * most importantly the password hash, which a raw driver write would skip. An existing row
 * is SKIPPED, never rewritten: re-running this does not repair a database seeded from older
 * fixtures — this never updates, which is why it is named "insert", not "upsert".
 *
 * @param repository - the owning module's repository
 * @param fixture - a document with a pinned `_id`
 */
export const insertIfAbsent = <TFixture extends { _id: Types.ObjectId }>(
    repository: SeedRepository<TFixture>,
    fixture: TFixture
): Promise<SeedOutcome> =>
    Promise.resolve(repository.findById(fixture._id.toString())).then((existing) =>
        existing ? 'skipped' : repository.create(fixture).then((): SeedOutcome => 'created')
    );
