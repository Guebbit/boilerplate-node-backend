/**
 * `createRepository(...).buildWhere` — the filter-bag-to-Mongo-query compiler every module's
 * `search()` goes through.
 *
 * Pure and DB-free by construction: `buildWhere` never touches the Mongoose model, only the
 * `SearchSpec` and the caller's filter bag, so the model passed to `createRepository` here is
 * a stub that is never actually called. What is under test is the id-coercion, empty/blank
 * handling, and the per-kind compilation rules documented on `SearchSpec` and `buildWhere` in
 * `src/infrastructure/persistence/create-repository.ts`.
 */
import { Types } from 'mongoose';
import type { Model, Document } from 'mongoose';
import {
    createRepository,
    isObjectIdString,
    toStoredId,
    type SearchSpec,
    type Wire,
    UNSCOPED,
    withScope
} from '@infrastructure/persistence/create-repository';
import { asStub } from '@tests/stub';

/** The document shape of the stub model. */
interface FixtureDocument extends Document {
    /** The one field the stub model stores. */
    name: string;
}

/** A model stub; the repository is given it and never queries it. */
const stubModel = asStub<Model<FixtureDocument>>({});

/** A transform that returns the item unchanged. */
const identityTransform = (item: Record<string, unknown>): Record<string, unknown> => item;

/** The filter the repository builds for a search spec. */
const buildWhereFor = (searchable: SearchSpec) =>
    createRepository<FixtureDocument, Wire<FixtureDocument>>(stubModel, {
        transform: identityTransform,
        searchable
    }).buildWhere;

describe('buildWhere — objectIds', () => {
    const buildWhere = buildWhereFor({ objectIds: { id: '_id', userId: 'userId' } });

    it('coerces a present value to an ObjectId at the declared path', () => {
        const id = '65de646a44f861fd83c13f13';
        const where = buildWhere({ id });

        expect(where._id).toBeInstanceOf(Types.ObjectId);
        expect((where._id as Types.ObjectId).toString()).toBe(id);
    });

    it('trims before coercing', () => {
        const where = buildWhere({ id: '  65de646a44f861fd83c13f13  ' });

        expect((where._id as Types.ObjectId).toString()).toBe('65de646a44f861fd83c13f13');
    });

    it('omits the path entirely when the filter is absent, empty, or blank', () => {
        expect(buildWhere({})).toEqual({});
        expect(buildWhere({ id: '' })).toEqual({});
        expect(buildWhere({ id: '   ' })).toEqual({});
    });

    it('throws on a malformed id — a raw string must never reach Mongo unmatched', () => {
        expect(() => buildWhere({ id: 'not-an-object-id' })).toThrow();
    });

    it('coerces every declared key independently', () => {
        const id = '65de646a44f861fd83c13f13';
        const userId = '65de646a44f861fd83c13f14';
        const where = buildWhere({ id, userId });

        expect((where._id as Types.ObjectId).toString()).toBe(id);
        expect((where.userId as Types.ObjectId).toString()).toBe(userId);
    });

    it('emits $in for an array, coercing every element', () => {
        const a = '65de646a44f861fd83c13f13';
        const b = '65de646a44f861fd83c13f14';
        const where = buildWhere({ id: [a, b] });

        expect(where._id).toEqual({ $in: [new Types.ObjectId(a), new Types.ObjectId(b)] });
    });

    it('drops blank elements before coercing an array', () => {
        const id = '65de646a44f861fd83c13f13';
        const where = buildWhere({ id: [id, '', '   '] });

        expect(where._id).toEqual({ $in: [new Types.ObjectId(id)] });
    });

    it('treats an empty array as no filter, same as an absent one', () => {
        expect(buildWhere({ id: [] })).toEqual({});
    });

    it('throws on a malformed element inside an array', () => {
        expect(() => buildWhere({ id: ['not-an-object-id'] })).toThrow();
    });
});

describe('buildWhere — exact', () => {
    const buildWhere = buildWhereFor({ exact: { status: 'status' } });

    it('matches the trimmed value verbatim', () => {
        expect(buildWhere({ status: '  pending  ' })).toEqual({ status: 'pending' });
    });

    it('omits the path when absent or blank', () => {
        expect(buildWhere({})).toEqual({});
        expect(buildWhere({ status: '   ' })).toEqual({});
    });
});

describe('buildWhere — booleans', () => {
    const buildWhere = buildWhereFor({ booleans: { active: 'active' } });

    it('matches an explicit false — false is a filter, not an absent one', () => {
        expect(buildWhere({ active: false })).toEqual({ active: false });
    });

    it('matches an explicit true', () => {
        expect(buildWhere({ active: true })).toEqual({ active: true });
    });

    it('omits the path for anything that is not literally a boolean', () => {
        /**
         * The type check is deliberately stricter than `isPresent`: a pre-decoded value is
         * required, so a raw query-string 'false' must not be treated as a filter here.
         */
        expect(buildWhere({ active: 'false' })).toEqual({});
        expect(buildWhere({})).toEqual({});
    });
});

describe('buildWhere — regex', () => {
    const buildWhere = buildWhereFor({ regex: { email: 'email' } });

    it('builds a case-insensitive, escaped pattern', () => {
        const where = buildWhere({ email: 'a.b+c@x.com' });

        expect(where.email).toEqual({
            $regex: String.raw`a\.b\+c@x\.com`,
            $options: 'i'
        });
    });

    it('omits the path when nothing searchable survives cleaning', () => {
        expect(buildWhere({ email: '   ' })).toEqual({});
        expect(buildWhere({})).toEqual({});
    });
});

describe('buildWhere — arrayRegex', () => {
    const buildWhere = buildWhereFor({ arrayRegex: { tags: 'tags' } });

    it('wraps the escaped pattern in $elemMatch', () => {
        const where = buildWhere({ tags: 'sale' });

        expect(where.tags).toEqual({
            $elemMatch: { $regex: 'sale', $options: 'i' }
        });
    });

    it('omits the path when blank', () => {
        expect(buildWhere({ tags: '' })).toEqual({});
    });
});

describe('buildWhere — text', () => {
    const buildWhere = buildWhereFor({ text: ['name', 'sku'] });

    it('builds an $or across every declared field', () => {
        const where = buildWhere({ text: 'boots' });

        expect(where.$or).toEqual([
            { name: { $regex: 'boots', $options: 'i' } },
            { sku: { $regex: 'boots', $options: 'i' } }
        ]);
    });

    it('omits $or when the text filter is blank', () => {
        expect(buildWhere({ text: '' })).toEqual({});
    });
});

describe('buildWhere — text with no declared fields', () => {
    it('never adds $or, even when the caller sends text — an empty spec searches nothing', () => {
        const buildWhere = buildWhereFor({ text: [] });

        expect(buildWhere({ text: 'boots' })).toEqual({});
    });
});

describe('buildWhere — ranges', () => {
    const buildWhere = buildWhereFor({
        ranges: { price: { min: 'minPrice', max: 'maxPrice' } }
    });

    it('applies both bounds when both are present', () => {
        expect(buildWhere({ minPrice: '10', maxPrice: '20' })).toEqual({
            price: { $gte: 10, $lte: 20 }
        });
    });

    it('applies a one-sided lower bound', () => {
        expect(buildWhere({ minPrice: '10' })).toEqual({ price: { $gte: 10 } });
    });

    it('applies a one-sided upper bound', () => {
        expect(buildWhere({ maxPrice: '20' })).toEqual({ price: { $lte: 20 } });
    });

    it('drops a non-numeric bound instead of sending NaN to Mongo', () => {
        expect(buildWhere({ minPrice: 'not-a-number' })).toEqual({});
    });

    it('omits the path entirely when neither bound is present', () => {
        expect(buildWhere({})).toEqual({});
    });
});

describe('buildWhere — dateRanges', () => {
    const buildWhere = buildWhereFor({
        dateRanges: { createdAt: { min: 'createdFrom', max: 'createdTo' } }
    });

    it('turns both ISO bounds into instants', () => {
        expect(
            buildWhere({
                createdFrom: '2026-01-01T00:00:00.000Z',
                createdTo: '2026-02-01T00:00:00Z'
            })
        ).toEqual({
            createdAt: {
                $gte: new Date('2026-01-01T00:00:00.000Z'),
                $lte: new Date('2026-02-01T00:00:00.000Z')
            }
        });
    });

    it('applies a one-sided bound and drops an unparseable one', () => {
        expect(buildWhere({ createdTo: '2026-02-01T00:00:00Z', createdFrom: 'nope' })).toEqual({
            createdAt: { $lte: new Date('2026-02-01T00:00:00.000Z') }
        });
    });
});

describe('buildWhere — composing multiple kinds at once', () => {
    it('sets every matching path independently, none clobbering another', () => {
        const buildWhere = buildWhereFor({
            exact: { status: 'status' },
            booleans: { active: 'active' },
            ranges: { price: { min: 'minPrice', max: 'maxPrice' } }
        });

        expect(buildWhere({ status: 'live', active: false, minPrice: '5' })).toEqual({
            status: 'live',
            active: false,
            price: { $gte: 5 }
        });
    });
});

describe('withScope', () => {
    it('keeps both halves when filter and scope each carry an $or, instead of one replacing the other', () => {
        const filter = { $or: [{ title: /a/ }, { description: /a/ }] };
        const scope = { $or: [{ active: true }, { ownerId: 'u1' }] };

        expect(withScope(filter, scope)).toEqual({ $and: [filter, scope] });
    });

    it('is the filter alone when there is no scope, and the scope alone when there is no filter', () => {
        expect(withScope({ a: 1 }, {})).toEqual({ a: 1 });
        expect(withScope({}, { b: 2 })).toEqual({ b: 2 });
    });
});

describe('search() scope', () => {
    it('is required: a call that names no scope does not compile', () => {
        const { search } = createRepository<FixtureDocument, Wire<FixtureDocument>>(stubModel, {
            transform: identityTransform
        });

        // The compile error is the thing under test (tsc checks specs); this arrow is never called.
        // @ts-expect-error `search` takes the scope as its second argument, with no default
        const withoutScope = () => search({});

        expect(withoutScope).toBeDefined();
    });

    it('UNSCOPED is frozen, so one caller cannot widen it for the next', () => {
        expect(Object.isFrozen(UNSCOPED)).toBe(true);
    });
});

/** A valid 24-hex ObjectId, used wherever the format has to pass. */
const OBJECT_ID = '65dc8a99604c307b702b5ccc';

describe('isObjectIdString', () => {
    it('accepts 24 hex characters, in either case', () => {
        expect(isObjectIdString(OBJECT_ID)).toBe(true);
        expect(isObjectIdString(OBJECT_ID.toUpperCase())).toBe(true);
    });

    it('refuses a 12-character string, which the broad castable check would let through', () => {
        expect(isObjectIdString('abcdefghijkl')).toBe(false);
    });

    it.each([undefined, null, '', 'not-an-id', `${OBJECT_ID}0`, OBJECT_ID.slice(1)])(
        'rejects %p',
        (value) => {
            expect(isObjectIdString(value)).toBe(false);
        }
    );

    it('rejects a non-string that merely prints as an id', () => {
        expect(isObjectIdString({ toString: () => OBJECT_ID })).toBe(false);
        expect(isObjectIdString([OBJECT_ID])).toBe(false);
    });
});

describe('toStoredId', () => {
    it('lower-cases an id typed in capitals', () => {
        expect(OBJECT_ID.toUpperCase()).not.toBe(OBJECT_ID);
        expect(toStoredId(OBJECT_ID.toUpperCase())).toBe(OBJECT_ID);
    });

    it.each([
        'pt-BR',
        'Target-9',
        '0A1B2C3D-4E5F-4A6B-8C7D-9E0F1A2B3C4D',
        `${OBJECT_ID.toUpperCase()}0`,
        OBJECT_ID.toUpperCase().slice(1),
        ''
    ])('leaves %p as typed: it is not an id', (value) => {
        expect(toStoredId(value)).toBe(value);
    });
});
