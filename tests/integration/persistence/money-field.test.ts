/**
 * Money at rest (`persistence/money-field`) against a real database.
 *
 * What a mock cannot say, and these cases do: that `toJSON` and the lean serializer pad an amount to
 * the row's currency (also what `$inc` and `$sum` wrote), that a decimal field beside it is left
 * alone, and that a refusal speaks of an amount. Storage and reads: `decimal-field.test.ts`.
 */
import { model, Schema } from 'mongoose';
import { setupTestDb } from '@tests/setup-test-db';
import { applySerialization } from '@infrastructure/persistence/serialize';
import { decimalPath, decimalPlugin } from '@infrastructure/persistence/decimal-field';
import { moneyPath } from '@infrastructure/persistence/money-field';

setupTestDb();

/** One amount at the top level and one nested, enough to drive every read path. */
interface Probe {
    /** The top-level money amount, as decimal text. */
    amount: string;
    /** Its currency, when the model stores one per document. */
    currency?: string;
    /** A second top-level amount. */
    refunded?: string;
    /** A plain decimal, which is not money. */
    rate?: string;
    /** Nested amounts, one per line. */
    lines: { price: string }[];
}

/** Schema of the throwaway model. */
const probeSchema = new Schema<Probe>({
    currency: { type: String, default: 'EUR' },
    amount: moneyPath({ required: true, nonNegative: true }),
    refunded: moneyPath({ nonNegative: true, default: '0' }),
    rate: decimalPath(),
    lines: {
        type: [new Schema({ price: moneyPath({ required: true }) }, { _id: false })],
        default: []
    }
});

probeSchema.plugin(decimalPlugin);

/** The model's wire serializer, which a lean row goes through. */
const serialize = applySerialization(probeSchema);

/** A throwaway model, so the persistence helper is tested without a module. */
const probeModel = model<Probe>('MoneyProbe', probeSchema);

describe('a money field', () => {
    it('refuses a bad value as an amount', async () => {
        await expect(probeModel.create({ amount: '-1.00' })).rejects.toThrow(
            /amount must be a non-negative amount/
        );
        await expect(
            probeModel.create({ amount: '1.00', lines: [{ price: 'Infinity' }] })
        ).rejects.toThrow(/price must be a finite amount/);
    });

    it('leaves a decimal field beside it unrounded, whatever the currency', async () => {
        const row = await probeModel.create({ amount: '19.9', rate: '0.055', currency: 'EUR' });

        const lean = await probeModel.findById(row._id).lean();
        const wire = { amount: '19.90', rate: '0.055' };

        expect(row.toJSON()).toMatchObject(wire);
        expect(serialize({ ...lean })).toMatchObject(wire);
    });
});

describe('the canonical wire spelling', () => {
    it.each([
        ['EUR', '19.9', '1000', '19.90', '1000.00'],
        ['JPY', '1999', '1000', '1999', '1000'],
        ['KWD', '1.5', '10', '1.500', '10.000']
    ])(
        'pads %s to its own places, for a stored value, an $inc and a lean read',
        async (currency, amount, increment, paddedAmount, paddedRefunded) => {
            const row = await probeModel.create({ amount, currency, lines: [{ price: amount }] });
            // `$inc` is the write that forgets scale: the stored Decimal128 has no trailing zeros.
            await probeModel.updateOne({ _id: row._id }, { $inc: { refunded: Number(increment) } });

            const hydrated = await probeModel.findById(row._id);
            const lean = await probeModel.findById(row._id).lean();

            expect(hydrated?.toJSON()).toMatchObject({
                amount: paddedAmount,
                refunded: paddedRefunded,
                lines: [{ price: paddedAmount }]
            });
            expect(serialize({ ...lean })).toMatchObject({
                amount: paddedAmount,
                refunded: paddedRefunded
            });
        }
    );

    it('pads a summed total as the same string a stored amount would be', async () => {
        // Stored without trailing zeros, so the `$sum` answers `0.3`.
        await probeModel.create([{ amount: '0.1' }, { amount: '0.2' }]);

        const [row] = await probeModel.aggregate<{ total: unknown }>([
            { $group: { _id: null, total: { $sum: '$amount' } } }
        ]);

        // The scale `$sum` kept is `0.3`; the wire spelling is the currency's `0.30`.
        expect(serialize({ amount: row.total, currency: 'EUR' })).toMatchObject({ amount: '0.30' });
    });
});
