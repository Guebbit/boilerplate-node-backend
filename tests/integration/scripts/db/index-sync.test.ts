/**
 * `db:sync` is the only thing that shapes the database, so it has to be exactly right.
 *
 * Gap:      every other suite runs on a fresh `mongodb-memory-server` where Mongoose's `autoIndex`
 *           builds each declared index unopposed, so none observes a database whose stored indexes
 *           DISAGREE with the schemas. That is the normal state of a real deployment: an index
 *           declared before the deploy ran, or deleted from a schema and still in the collection.
 *           This file builds both and asserts the reconciliation resolves them.
 * One author: `model.ts` declares an index and `db:sync` makes it so. A hand-written migration
 *           creating the same key under another name (breaking every boot on a migrated database)
 *           cannot be expressed here, so this does not test two authors agreeing.
 * Embedded: the one case still worth its own assertion. Mongoose copies an embedded schema's
 *           indexes onto the parent, so indexing the catalogue can silently index a frozen
 *           product snapshot inside every order. A schema-authoring mistake, shown here as an
 *           index nobody meant to declare.
 *
 * @see docs/reference/data.md#schema-db-sync
 */

import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { connect, disconnect } from '@tests/database';
import { MODULES_ROOT } from '@tests/paths';
import {
    applyIndexSync,
    findBlockingDuplicates,
    hasChanges,
    planIndexSync
} from '../../../../scripts/db/index-sync';
import { retireIndexes } from '@infrastructure/persistence/retired-indexes';
import { enabledModules } from '../../../../src/modules';

/**
 * The native handle, for the states only the driver can construct.
 * @throws {Error} when the test connection is not open
 */
const nativeDb = () => {
    const { db } = mongoose.connection;
    if (!db) throw new Error('no database handle — the test connection is not open');
    return db;
};

/** Wipe every index (except the undroppable `_id_`) so a starting state can be set up by hand. */
const dropAllIndexes = async () => {
    for (const collection of await nativeDb().collections())
        await collection.dropIndexes().catch(() => {});
};

/**
 * The parts of a registered model these cases read.
 *
 * Declared rather than imported for the same reason `scripts/db/index-sync.ts` declares one:
 * `mongoose.models` is a map of `Model<any>`, and reading through it would launder an `any` into
 * every assertion below.
 */
interface RegisteredModel {
    /** The live collection, for reading the indexes it has. */
    collection: {
        name: string;
        indexes: () => Promise<{ name?: string; key: Record<string, unknown> }[]>;
    };
    /** The indexes the schema declares: key spec, then options. */
    schema: { indexes: () => [Record<string, unknown>, Record<string, unknown>][] };
}

/**
 * Every index actually stored for a model, by key spec, `_id_` excluded. A collection that does not
 * exist (code 26, NamespaceNotFound) has none: an earlier case may have dropped it, and sync only
 * re-creates the collections whose schema declares an index.
 */
const storedKeys = async (model: RegisteredModel): Promise<Set<string>> => {
    const indexes = await model.collection.indexes().catch((error: unknown) => {
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 26)
            return [];
        throw error;
    });
    return new Set(
        indexes.filter((index) => index.name !== '_id_').map((index) => JSON.stringify(index.key))
    );
};

/** Every index a model's schema declares, by key spec. */
const declaredKeys = (model: RegisteredModel): Set<string> =>
    new Set(model.schema.indexes().map(([key]) => JSON.stringify(key)));

/** Every model the registry brought in, narrowed once so the cases below stay typed. */
const models = (): RegisteredModel[] => Object.values(mongoose.models);

beforeAll(connect);
afterAll(disconnect);

/**
 * Two throwaway models with one unique index each, so the test does not depend on which shipped
 * model declares one: `uniqueIndexes()` reads whatever is registered, and the pre-flight needs a
 * unique index to look at. `mongoose.models` is shared by the whole file, so each is registered once.
 */
const probe = (name: string, field: string) =>
    mongoose.models[name] ??
    mongoose.model(name, new mongoose.Schema({ [field]: { type: String, unique: true } }));

/** The two probe models, registered on first use and with their indexes built. */
const probeModels = async () => {
    const models = {
        first: probe('IndexSyncProbe', 'email'),
        second: probe('IndexSyncOther', 'tag')
    };
    // Mongoose builds the declared index in the background; wait, so a later drop is not raced by it.
    await Promise.all([models.first.init(), models.second.init()]);
    return models;
};

describe('db:sync', () => {
    it('registered a model from every enabled module that ships one', () => {
        /**
         * The canary for the registry walk, and the reason every assertion below means something.
         * `scripts/db/index-sync.ts` registers models by importing `enabledModules` and relying on each
         * `module.ts` to reach its own `model.ts`. A module that stopped doing so would drop out
         * silently: every case here would still pass, over one model fewer, and that domain's
         * indexes would quietly stop being built in production.
         *
         * Counted against the DISK rather than a literal. "Fourteen modules own a collection" is a
         * copy of `src/modules.ts` written as an integer, and it goes stale on the commit that
         * adds a domain rather than on the commit that breaks the walk.
         */
        const enabledNames = new Set(enabledModules.map(({ name }) => name));
        const owningACollection = fs
            .readdirSync(MODULES_ROOT)
            .filter((name) => enabledNames.has(name))
            .filter((name) => fs.existsSync(path.join(MODULES_ROOT, name, 'model.ts')));

        expect(owningACollection.length).toBeGreaterThan(0);
        expect(models().length).toBeGreaterThanOrEqual(owningACollection.length);
    });

    it('builds every index the schemas declare, from nothing', async () => {
        // The fresh-database case: `db:bootstrap` against an empty volume.
        await dropAllIndexes();
        await applyIndexSync();

        const missing: string[] = [];
        for (const model of models()) {
            const stored = await storedKeys(model);
            for (const key of declaredKeys(model))
                if (!stored.has(key)) missing.push(`${model.collection.name}: ${key}`);
        }

        expect(missing).toEqual([]);
    });

    it('leaves each collection holding EXACTLY what its schema declares', async () => {
        /**
         * The strongest statement available on a fresh database: every declared index exists and
         * no other does. (On a database that already holds an undeclared index the sync keeps it
         * unless pruning; see the cases below.)
         *
         * Compared by key rather than by name, so it does not depend on how a name was derived.
         */
        await dropAllIndexes();
        await applyIndexSync();

        const mismatches: string[] = [];
        for (const model of models()) {
            const declared = declaredKeys(model);
            const stored = await storedKeys(model);

            for (const key of stored)
                if (!declared.has(key))
                    mismatches.push(`${model.collection.name}: ${key} stored, declared by nobody`);
            for (const key of declared)
                if (!stored.has(key))
                    mismatches.push(`${model.collection.name}: ${key} declared, never created`);
        }

        expect(mismatches).toEqual([]);
    });

    it('keeps an index no schema declares, and says so', async () => {
        /**
         * Drift, constructed: an index created by hand, or left by a newer release this one is
         * rolling back from. Add-only means the sync must not take it away. A TTL index is kept
         * the same way as a plain one.
         */
        await dropAllIndexes();
        await applyIndexSync();
        await nativeDb()
            .collection('notes')
            .createIndex(
                { createdAt: -1 },
                { name: 'notes_orphan', expireAfterSeconds: 2_592_000 },
                undefined
            );

        const plan = await applyIndexSync();

        const stored = await nativeDb().collection('notes').indexes();
        expect(stored.map(({ name }) => name)).toContain('notes_orphan');
        expect(plan.find(({ collection }) => collection === 'notes')?.kept).toEqual([
            'notes_orphan'
        ]);
        // Kept is information, not work: `--check` must not exit non-zero for it.
        expect(plan.some((diff) => hasChanges(diff))).toBe(false);
    });

    it('drops an undeclared index when pruning', async () => {
        await dropAllIndexes();
        await applyIndexSync();
        await nativeDb()
            .collection('notes')
            .createIndex({ createdAt: -1 }, { name: 'notes_orphan' }, undefined);

        const plan = await planIndexSync({ prune: true });
        expect(plan.find(({ collection }) => collection === 'notes')).toMatchObject({
            toDropUndeclared: ['notes_orphan'],
            kept: []
        });

        await applyIndexSync({ prune: true });

        const stored = await nativeDb().collection('notes').indexes();
        expect(stored.map(({ name }) => name)).not.toContain('notes_orphan');
    });

    it('replaces a declared index whose options changed', async () => {
        /**
         * The TTL-window flow: Mongo refuses to change `expireAfterSeconds` in place, so the sync
         * drops the old index and builds the declared one. Constructed with `sparse`, which
         * `diffIndexes` treats as an options difference just the same.
         */
        await dropAllIndexes();
        await applyIndexSync();

        // Any model with a plain index will do: only the options of one index are altered.
        const target = models().find((model) =>
            model.schema
                .indexes()
                .some(([, options]) => !options.unique && !options.partialFilterExpression)
        );
        const declared = target?.schema
            .indexes()
            .find(([, options]) => !options.unique && !options.partialFilterExpression);
        if (!target || !declared) throw new Error('no model declares a plain index to alter');
        const [key, options] = declared;

        const collection = nativeDb().collection(target.collection.name);
        const built = await collection.indexes();
        const original = built.find((index) => JSON.stringify(index.key) === JSON.stringify(key));
        if (!original?.name) throw new Error('the declared index was not built');
        await collection.dropIndex(original.name);
        await collection.createIndex(
            key as Record<string, 1 | -1>,
            {
                ...options,
                name: original.name,
                sparse: true
            },
            undefined
        );

        const plan = await planIndexSync();
        expect(
            plan.find(({ collection: name }) => name === target.collection.name)?.toReplace
        ).toEqual([{ name: original.name, key }]);

        await applyIndexSync();

        const rebuilt = await collection.indexes();
        expect(rebuilt.find(({ name }) => name === original.name)?.sparse).toBeUndefined();
        await expect(planIndexSync()).resolves.toEqual([]);
    });

    it('drops a name its model retired, and only that name', async () => {
        await dropAllIndexes();
        await applyIndexSync();
        const notes = models().find(({ collection }) => collection.name === 'notes');
        if (!notes) throw new Error('no notes model registered');
        retireIndexes(notes.schema, 'notes_gone');
        await nativeDb()
            .collection('notes')
            .createIndex({ createdAt: -1 }, { name: 'notes_gone' }, undefined);
        await nativeDb()
            .collection('notes')
            .createIndex({ updatedAt: -1 }, { name: 'notes_stays' }, undefined);

        const plan = await planIndexSync();
        expect(plan.find(({ collection }) => collection === 'notes')).toMatchObject({
            toDropRetired: ['notes_gone'],
            kept: ['notes_stays']
        });

        await applyIndexSync();

        const stored = await nativeDb().collection('notes').indexes();
        const names = stored.map(({ name }) => name);
        expect(names).not.toContain('notes_gone');
        expect(names).toContain('notes_stays');
    });

    it('treats a retired name that is not stored as nothing to do', async () => {
        await dropAllIndexes();
        await applyIndexSync();
        const notes = models().find(({ collection }) => collection.name === 'notes');
        if (!notes) throw new Error('no notes model registered');
        retireIndexes(notes.schema, 'notes_never_existed');

        await expect(planIndexSync()).resolves.toEqual([]);
        await expect(applyIndexSync()).resolves.toEqual([]);
    });

    it('is a no-op the second time', async () => {
        /**
         * It runs on every boot (`db:bootstrap`), so a second pass with work left to do would mean
         * the first one did not converge.
         */
        await dropAllIndexes();
        await applyIndexSync();

        await expect(planIndexSync()).resolves.toEqual([]);
    });

    it('plans the work without doing it — `--check`', async () => {
        // The dry run an operator gets before letting this near a database they cannot rebuild.
        await dropAllIndexes();

        const plan = await planIndexSync();
        expect(plan.length).toBeGreaterThan(0);

        // Nothing was built, so the same plan is still pending.
        await expect(planIndexSync()).resolves.toEqual(plan);
    });

    it('scans only the unique indexes the plan would actually build', async () => {
        /**
         * The pre-flight is a grouping aggregation over a WHOLE collection, and `db:bootstrap` runs
         * it on every container boot. Scanning an index that already exists is a full pass over
         * production data to re-prove what that index is itself enforcing — so the scan is scoped
         * to what the plan would create.
         *
         * Two collections are given colliding rows and only one is named in the plan, so a scan
         * that quietly ignored its scope would report both and fail here.
         */
        const { first, second } = await probeModels();
        await dropAllIndexes();
        await nativeDb()
            .collection(first.collection.name)
            .insertMany([{ email: 'both@example.com' }, { email: 'both@example.com' }]);
        await nativeDb()
            .collection(second.collection.name)
            .insertMany([{ tag: 'dupe-tag' }, { tag: 'dupe-tag' }]);

        const firstOnly = [
            {
                collection: first.collection.name,
                toCreate: [{ email: 1 }],
                toReplace: [],
                toDropRetired: [],
                toDropUndeclared: [],
                kept: []
            }
        ];

        await expect(findBlockingDuplicates(firstOnly)).resolves.toEqual([
            expect.stringContaining('both@example.com')
        ]);

        /**
         * Unscoped, the same database reports the second collision too — so the scoping above is
         * what suppressed it, not an absence of anything to find.
         */
        await expect(findBlockingDuplicates()).resolves.toEqual(
            expect.arrayContaining([expect.stringContaining('dupe-tag')])
        );

        await nativeDb().collection(first.collection.name).deleteMany({});
        await nativeDb().collection(second.collection.name).deleteMany({});
    });

    it('refuses to build a unique index the existing rows already violate', async () => {
        /**
         * The failure that actually costs an evening. `createIndex` reports the FIRST colliding
         * value and nothing about the rest, so a naive run turns a data problem into a guessing
         * game — and which of two documents survives a merge is a product decision this script
         * does not get to make.
         *
         * Written through the driver rather than the model: the model's own unique index is
         * exactly what this case proves can be absent.
         */
        const { first } = await probeModels();
        await dropAllIndexes();
        await nativeDb()
            .collection(first.collection.name)
            .insertMany([{ email: 'clash@example.com' }, { email: 'clash@example.com' }]);

        await expect(findBlockingDuplicates()).resolves.toEqual([
            expect.stringContaining('clash@example.com')
        ]);
        await expect(applyIndexSync()).rejects.toThrow(/more than one document/);

        await nativeDb().collection(first.collection.name).deleteMany({});
    });

    it('plans and builds, pruning, against a database that has no collections yet', async () => {
        // `db:bootstrap` on a never-booted database: listing a missing collection's indexes throws.
        await nativeDb().dropDatabase();

        /**
         * With nothing stored the plan is exactly "create what the schemas declare": no replacement,
         * no retired name, no undeclared index to drop or keep.
         */
        const plan = await planIndexSync({ prune: true });
        for (const model of models().filter((candidate) => declaredKeys(candidate).size > 0)) {
            const diff = plan.find(({ collection }) => collection === model.collection.name);
            expect(new Set(diff?.toCreate.map((key) => JSON.stringify(key)))).toEqual(
                declaredKeys(model)
            );
            expect(diff).toMatchObject({
                toReplace: [],
                toDropRetired: [],
                toDropUndeclared: [],
                kept: []
            });
        }

        await applyIndexSync({ prune: true });

        // A model that declares no index gets no collection from a sync, so there is nothing to read.
        for (const model of models().filter((candidate) => declaredKeys(candidate).size > 0)) {
            expect(await storedKeys(model)).toEqual(declaredKeys(model));
        }
    });
});
