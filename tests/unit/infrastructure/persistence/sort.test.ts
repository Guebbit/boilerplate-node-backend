/**
 * The repository half of the `sort` grammar: `resolveSort` turns the contract-validated token
 * array into a Mongo sort through a per-collection whitelist. The transport half (CSV in a query,
 * one token per body item) is `parseFormCsvList`, tested in `request.test.ts`.
 *
 * @see docs/reference/sorting.md#the-rule
 */
import { Schema } from 'mongoose';
import {
    resolveSort,
    sortCollation,
    SORT_COLLATION,
    sortOf,
    withTiebreaker
} from '@infrastructure/persistence/search';

/** The sortable fields and the columns they map to. */
const sortable = { price: 'price', title: 'titleColumn', createdAt: 'createdAt' };

describe('withTiebreaker', () => {
    it('ends a sort that is not total in _id', () => {
        expect(Object.entries(withTiebreaker({ key: 1 }))).toEqual([
            ['key', 1],
            ['_id', -1]
        ]);
    });

    it('leaves a sort that already names _id alone, direction included', () => {
        expect(withTiebreaker({ available: 1, _id: 1 })).toEqual({ available: 1, _id: 1 });
    });
});

describe('resolveSort', () => {
    it('ignores a non-string entry rather than throwing on it', () => {
        expect(resolveSort(['price', 7], sortable)).toEqual({ price: 1, _id: -1 });
    });

    it('maps wire fields to columns, ascending by default and descending with "-"', () => {
        expect(resolveSort(['-price', 'title'], sortable)).toEqual({
            price: -1,
            titleColumn: 1,
            _id: -1
        });
    });

    it('keeps the caller order, because earlier entries rank first', () => {
        expect(Object.keys(resolveSort(['title', '-price'], sortable) ?? {})).toEqual([
            'titleColumn',
            'price',
            '_id'
        ]);
    });

    it('always closes the order on _id so paging stays stable', () => {
        expect(resolveSort(['price'], sortable)).toHaveProperty('_id');
    });

    it('lets the first mention of a field win', () => {
        expect(resolveSort(['price', '-price'], sortable)).toEqual({ price: 1, _id: -1 });
    });

    it('drops a field outside the whitelist instead of sorting by it', () => {
        expect(resolveSort(['passwordHash', 'price'], sortable)).toEqual({ price: 1, _id: -1 });
    });

    it('does not resolve a token through the prototype', () => {
        expect(resolveSort(['constructor', '__proto__', '-toString'], sortable)).toBeUndefined();
    });

    it("treats a bare string as no sort: splitting a CSV is the transport's job, not the repository's", () => {
        expect(resolveSort('-price,title', sortable)).toBeUndefined();
    });

    it('answers undefined when nothing survives, so the caller falls back to the default', () => {
        expect(resolveSort(undefined, sortable)).toBeUndefined();
        expect(resolveSort(['nope'], sortable)).toBeUndefined();
        expect(resolveSort(['price'])).toBeUndefined();
    });
});

describe('sortOf', () => {
    it('reads the `sort` key off a filter bag, through the whitelist', () => {
        expect(sortOf({ sort: ['-price'], title: 'x' }, sortable)).toEqual({ price: -1, _id: -1 });
    });

    it('answers undefined when the bag carries no sort', () => {
        expect(sortOf({ title: 'x' }, sortable)).toBeUndefined();
    });
});

/** A real schema: one free text path, one enum text path, a date, a number, and Mongoose's own `_id`. */
const schema = new Schema({
    name: String,
    kind: { type: String, enum: ['a', 'b'] },
    at: Date,
    amount: Number
});

describe('sortCollation', () => {
    it('answers the rule when a sorted path is free text', () => {
        expect(sortCollation(schema, { name: 1, _id: -1 })).toBe(SORT_COLLATION);
    });

    it('answers nothing when the only text path is an enum', () => {
        expect(sortCollation(schema, { kind: 1, _id: -1 })).toBeUndefined();
    });

    it('answers nothing for a date, a number or the id alone', () => {
        expect(sortCollation(schema, { at: -1, _id: -1 })).toBeUndefined();
        expect(sortCollation(schema, { amount: 1, _id: -1 })).toBeUndefined();
        expect(sortCollation(schema, { _id: -1 })).toBeUndefined();
    });

    it('reads every sorted path, not the first: an enum first then text still answers', () => {
        expect(sortCollation(schema, { kind: 1, name: 1, _id: -1 })).toBe(SORT_COLLATION);
    });

    it('answers nothing for a path the schema lacks', () => {
        expect(sortCollation(schema, { ghost: 1, _id: -1 })).toBeUndefined();
    });

    it('answers nothing without a sort, whatever the schema', () => {
        expect(sortCollation({ path: () => undefined }, undefined)).toBeUndefined();
    });
});
