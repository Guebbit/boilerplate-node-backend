/**
 * `search()` gives a text filter matched whole the same rule in the page and in the total, and
 * that rule is case-blind only when the list is ordered by text. A scratch model with one free
 * text column, one enum text column and one date, so the property is the factory's, not any one
 * module's.
 *
 * @see docs/reference/sorting.md#the-rule
 */
import { model, Schema, type Document } from 'mongoose';
import { setupTestDb } from '@tests/setup-test-db';
import { createRepository, type Wire } from '@infrastructure/persistence/create-repository';

setupTestDb();

/** The columns the cases order and filter by. */
interface Probe extends Document {
    /** Free text: ordering by it is where case is ignored. */
    name: string;
    /** Text with a closed set of values: ordering by it shows no case. */
    kind: string;
    /** Text matched whole by the filter under test. */
    code: string;
    /** A date, never text. */
    at: Date;
}

/** A throwaway model, so the persistence helper is tested without a module. */
const probeModel = model<Probe>(
    'SearchCollationProbe',
    new Schema<Probe>({
        name: String,
        kind: { type: String, enum: ['a', 'b'] },
        code: String,
        at: Date
    })
);

/** A throwaway repository: `code` is the whole-match filter, the rest are the sorts. */
const probes = createRepository<Probe, Wire<Probe>>(probeModel, {
    transform: (item: Record<string, unknown>) => item,
    searchable: { exact: { code: 'code' }, sortable: { name: 'name', kind: 'kind', at: 'at' } }
});

/** One stored row whose `code` is lower case, so `ABC` is the wrong case for it. */
const storeRow = () =>
    probeModel.create({ name: 'x', kind: 'a', code: 'abc', at: new Date('2031-01-01') });

/** What the filter `code: 'ABC'` finds under a given sort: [rows in the page, the total]. */
const found = async (sort?: string[], explicit?: Record<string, 1 | -1>) => {
    const result = await probes.search({ code: 'ABC', ...(sort ? { sort } : {}) }, {}, explicit);
    return [result.items.length, result.meta.totalItems];
};

describe('a text filter under a sort', () => {
    beforeEach(async () => {
        await storeRow();
    });

    it('is case-blind in the page and the total when the sort is free text', async () => {
        expect(await found(['name'])).toEqual([1, 1]);
    });

    it('is case-blind when the sort is an enum followed by free text', async () => {
        expect(await found(['kind', 'name'])).toEqual([1, 1]);
    });

    it('is exact in both when the sort is an enum column', async () => {
        expect(await found(['kind'])).toEqual([0, 0]);
    });

    it('is exact in both when the sort is a date', async () => {
        expect(await found(['at'])).toEqual([0, 0]);
    });

    it('is exact in both when the sort is an explicit date order', async () => {
        expect(await found(undefined, { at: -1 })).toEqual([0, 0]);
    });

    it('is case-blind in both when the sort is an explicit text order', async () => {
        expect(await found(undefined, { name: 1 })).toEqual([1, 1]);
    });

    it('is exact in both when there is no sort', async () => {
        expect(await found()).toEqual([0, 0]);
    });

    it('is exact in the public count', async () => {
        expect(await probes.count({ code: 'ABC' })).toBe(0);
    });

    it('treats an accented letter as another letter than the plain one', async () => {
        await probeModel.create({ name: 'y', kind: 'a', code: 'e', at: new Date('2031-01-01') });

        const result = await probes.search({ code: 'é', sort: ['name'] }, {});

        expect([result.items.length, result.meta.totalItems]).toEqual([0, 0]);
    });
});

describe('the order of a text sort', () => {
    it('files "apple" before "Banana"', async () => {
        await probeModel.create({ name: 'Banana', kind: 'a', code: '1', at: new Date() });
        await probeModel.create({ name: 'apple', kind: 'a', code: '2', at: new Date() });

        const result = await probes.search({ sort: ['name'] }, {});

        expect(result.items.map((item) => item.name)).toEqual(['apple', 'Banana']);
    });
});
