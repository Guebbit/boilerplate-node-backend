/**
 * An exact decimal at rest (`persistence/decimal-field`) against a real database.
 *
 * What a mock cannot say, and these cases do: that the stored value IS a `Decimal128`, that a
 * hydrated read, a lean read and `toJSON` all hand back decimal text, that a database `$sum`
 * adds exactly, and that a negative or non-finite value is refused where the field says so.
 * A scratch model carries the plugin so the property is the plugin's, not any one module's.
 */
import { model, Schema } from 'mongoose';
import { setupTestDb } from '@tests/setup-test-db';
import { applySerialization } from '@infrastructure/persistence/serialize';
import { decimalPath, decimalPlugin } from '@infrastructure/persistence/decimal-field';
import { toMinorUnits } from '@domain-primitives/money';

setupTestDb();

/** One decimal at the top level and one nested, enough to drive every read path. */
interface Probe {
    /** The top-level decimal, as decimal text. */
    weight: string;
    /** A second top-level decimal. */
    loss?: string;
    /** Nested decimals, one per line. */
    lines: { weight: string }[];
}

/** Schema of the throwaway model. */
const probeSchema = new Schema<Probe>({
    weight: decimalPath({ required: true, nonNegative: true }),
    loss: decimalPath({ nonNegative: true, default: '0' }),
    lines: {
        type: [new Schema({ weight: decimalPath({ required: true }) }, { _id: false })],
        default: []
    }
});

probeSchema.plugin(decimalPlugin);

/** The model's wire serializer, which a lean row goes through. */
const serialize = applySerialization(probeSchema);

/** A throwaway model, so the persistence helper is tested without a module. */
const probeModel = model<Probe>('DecimalProbe', probeSchema);

/** What the collection holds, with no Mongoose read path in between. */
const stored = (id: unknown): Promise<Record<string, unknown> | null> =>
    probeModel.collection.findOne({ _id: id as never });

describe('a decimal field', () => {
    it('is stored as a Decimal128 and read back as decimal text', async () => {
        const row = await probeModel.create({ weight: '19.99', lines: [{ weight: '4.20' }] });

        const raw = await stored(row._id);
        expect(Reflect.get(raw?.weight as object, '_bsontype')).toBe('Decimal128');
        expect(String(raw?.weight)).toBe('19.99');
        const hydrated = await probeModel.findById(row._id);
        expect(hydrated?.weight).toBe('19.99');
        expect(hydrated?.lines[0].weight).toBe('4.20');
        expect(hydrated?.loss).toBe('0');
    });

    it('comes back as text from a lean read, a lean update and toJSON', async () => {
        const row = await probeModel.create({ weight: '19.99', lines: [{ weight: '4.20' }] });

        const lean = await probeModel.findById(row._id).lean();
        const updated = await probeModel
            .findOneAndUpdate(
                { _id: row._id },
                { $set: { loss: '5.5' } },
                { returnDocument: 'after' }
            )
            .lean();
        const rows = await probeModel.find({}).lean();

        expect(lean).toMatchObject({ weight: '19.99', lines: [{ weight: '4.20' }] });
        expect(updated?.loss).toBe('5.5');
        expect(rows).toHaveLength(1);
        expect(rows.every(({ weight }) => typeof weight === 'string')).toBe(true);
        expect(row.toJSON()).toMatchObject({ weight: '19.99', lines: [{ weight: '4.20' }] });
        expect(serialize({ ...lean })).toMatchObject({ weight: '19.99' });
    });

    it('reads a tiny value as plain digits from a hydrated read, a lean read and toJSON', async () => {
        // The driver spells this one `1E-7`.
        const row = await probeModel.create({
            weight: '0.0000001',
            lines: [{ weight: '0.0000001' }]
        });

        const hydrated = await probeModel.findById(row._id);
        const lean = await probeModel.findById(row._id).lean();
        const plain = { weight: '0.0000001', lines: [{ weight: '0.0000001' }] };

        expect(hydrated?.weight).toBe('0.0000001');
        expect(hydrated?.lines[0].weight).toBe('0.0000001');
        expect(lean).toMatchObject(plain);
        expect(hydrated?.toJSON()).toMatchObject(plain);
        expect(serialize({ ...lean })).toMatchObject(plain);
    });

    it('hands toObject() the stored Decimal128, not text', async () => {
        const row = await probeModel.create({ weight: '19.99', lines: [{ weight: '4.20' }] });
        const hydrated = await probeModel.findById(row._id).orFail();

        // `toObject` runs no getter, so what it holds is not the text the document type names.
        const object = hydrated.toObject<{ weight: object; lines: { weight: object }[] }>();

        expect(Reflect.get(object.weight, '_bsontype')).toBe('Decimal128');
        expect(Reflect.get(object.lines[0].weight, '_bsontype')).toBe('Decimal128');
    });

    it('sums exactly in the database, and reads as minor units without a float', async () => {
        await probeModel.create([{ weight: '0.10' }, { weight: '0.20' }]);

        const [row] = await probeModel.aggregate<{ total: unknown }>([
            { $group: { _id: null, total: { $sum: '$weight' } } }
        ]);

        // A double sum is 0.30000000000000004; Decimal128 adds exactly.
        expect(String(row.total)).toBe('0.30');
        expect(toMinorUnits(row.total, 'EUR')).toBe(30);
    });

    it('refuses a negative value where the field says so, and a non-finite one anywhere', async () => {
        // The message names the failing path, not the literal `{PATH}` token a function message cannot expand.
        await expect(probeModel.create({ weight: '-1.00' })).rejects.toThrow(
            /weight must be a non-negative number/
        );
        await expect(probeModel.create({ weight: 'NaN' })).rejects.toThrow();
        // A nested `weight` may be negative, so only the finite check refuses this.
        await expect(
            probeModel.create({ weight: '1.00', lines: [{ weight: '-2.00' }] })
        ).resolves.toBeDefined();
        await expect(
            probeModel.create({ weight: '1.00', lines: [{ weight: 'Infinity' }] })
        ).rejects.toThrow(/weight must be a finite number/);
    });
});
