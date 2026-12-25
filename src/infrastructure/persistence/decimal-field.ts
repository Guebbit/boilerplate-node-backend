/**
 * @module
 * An exact decimal at rest: stored as `Decimal128`, handed up as plain decimal text (`"19.9"`):
 * never a float, never an exponent. Money is built on this in `money-field`.
 *
 * ```
 * write     text or number → cast by Mongoose → Decimal128      (`decimalPath`)
 * read      hydrated  → the path getter                         (`decimalPath`)
 *           lean      → the post-find hook                      (`decimalPlugin`)
 *           toJSON    → the serializer's transform              (`stringifyDecimals`)
 *           toObject  → the stored Decimal128: read it with decimalToString (money: toMinorUnits)
 * ```
 *
 * An aggregation hands back the stored shape too. Trailing zeros are not reliably kept, so compare
 * values, not text. Mongoose ignores `min` and `max` on `Decimal128`: `nonNegative` is a validator.
 */

import { Schema, type Query } from 'mongoose';

/**
 * Whether a value is a BSON `Decimal128`. Read by its `_bsontype` tag rather than `instanceof`,
 * so it does not depend on which copy of the BSON library built the value.
 */
const isDecimal128 = (value: unknown): value is { toString: () => string } =>
    typeof value === 'object' && value !== null && Reflect.get(value, '_bsontype') === 'Decimal128';

/**
 * A plain object or an array: the two shapes a stored document nests, and the only ones worth
 * walking. An ObjectId, a Date or a Buffer is none of them.
 */
export const isWalkable = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' &&
    value !== null &&
    (Array.isArray(value) || Object.prototype.toString.call(value) === '[object Object]');

/** A value spelled with an exponent, as `Decimal128` (`1E-7`) and a `number` (`1e+21`) can be. */
const EXPONENT_FORM = /^(-?)(\d+)(?:\.(\d+))?e([+-]?\d+)$/i;

/**
 * Respell exponent form as plain digits by moving the point, keeping every digit. Hand-written
 * because `Intl.NumberFormat` drops trailing zeros and rounds a tiny value away to 0.
 * @param text - any spelling; one without an exponent comes back unchanged
 */
const toPlainDigits = (text: string): string => {
    const match = EXPONENT_FORM.exec(text);
    if (!match) return text;
    const [, sign, whole, fraction = '', exponent] = match;
    const digits = whole + fraction;
    const point = whole.length + Number(exponent);
    if (point <= 0) return `${sign}0.${'0'.repeat(-point)}${digits}`;
    const integer = digits
        .slice(0, point)
        .padEnd(point, '0')
        .replace(/^0+(?=\d)/, '');
    const rest = digits.slice(point);
    return rest ? `${sign}${integer}.${rest}` : `${sign}${integer}`;
};

/**
 * Turn a stored `Decimal128` into its decimal text.
 *
 * The text keeps whatever scale the database holds; a money field's serializer pads it to the
 * currency's places, never this reader.
 *
 * @param value - what the database held
 * @returns plain digits for a `Decimal128`, a number or a string; `undefined` for an absent field
 */
export const decimalToString = (value: unknown): string | undefined =>
    isDecimal128(value) || typeof value === 'string' || typeof value === 'number'
        ? toPlainDigits(String(value))
        : undefined;

/**
 * Replace every `Decimal128` in a document with its decimal text, in place, however deep.
 *
 * @param value - a lean row, a serialized document, or any value nested in one
 * @returns `value` itself, or the text it was when it was a `Decimal128`
 */
export const stringifyDecimals = (value: unknown): unknown => {
    if (isDecimal128(value)) return decimalToString(value);
    if (!isWalkable(value)) return value;
    for (const [key, nested] of Object.entries(value)) {
        const revived = stringifyDecimals(nested);
        if (revived !== nested) Reflect.set(value, key, revived);
    }
    return value;
};

/**
 * `Decimal128`, typed the way Mongoose types a `String` field's `type`.
 *
 * The document interfaces say `price: string` (what a hydrated, lean or JSON read sees), while
 * Mongoose's definition types only accept `String` for such a field and know nothing of the getter
 * that makes the two agree. The one cast says so, once, here.
 */
const DECIMAL128_FOR_TEXT_FIELD = ((type: unknown) => type as StringConstructor)(
    Schema.Types.Decimal128
);

/** What a decimal field may ask for beyond being a decimal field. */
export interface DecimalPathOptions {
    /** Refuse a missing value. */
    required?: boolean;
    /** Refuse a negative value: Decimal128 has no `min` of its own. */
    nonNegative?: boolean;
    /** Stored when the field is absent. */
    default?: string;
}

/**
 * Whether a stored value may be written: finite, and not negative when the field says so.
 * @param nonNegative - whether a negative value is refused
 */
const isWritableDecimal =
    (nonNegative: boolean) =>
    (stored: unknown): boolean => {
        const text = decimalToString(stored);
        const value = text === undefined ? NaN : Number(text);
        return Number.isFinite(value) && (!nonNegative || value >= 0);
    };

/**
 * The schema definition of one exact decimal field: `Decimal128` at rest, decimal text through the
 * getter. Mongoose casts a `number` or text written to it, so no setter is needed.
 *
 * @param options - what the field requires
 * @returns a definition to put under the field's name
 */
export const decimalPath = ({
    required = false,
    nonNegative = false,
    default: initial
}: DecimalPathOptions = {}) => ({
    type: DECIMAL128_FOR_TEXT_FIELD,
    required,
    get: decimalToString,
    validate: {
        validator: isWritableDecimal(nonNegative),
        // Mongoose hands a function-form message `{ path }`; the `{PATH}` token only works in a string.
        message: ({ path }: { path: string }): string =>
            `${path} must be ${nonNegative ? 'a non-negative ' : 'a finite '}number`
    },
    ...(initial === undefined ? {} : { default: initial })
});

/**
 * Mongoose plugin: a lean read of this model hands back decimal text, not `Decimal128` objects.
 *
 * A hydrated document is covered by each path's getter and `toJSON` by the serializer; only
 * `.lean()` bypasses both, so the post-find hook converts the rows it returns. An aggregation is
 * not hooked: its output is whatever the pipeline shaped, and a `$sum` should stay exact until it
 * is read.
 *
 * @param schema - a schema with at least one {@link decimalPath}
 */
export const decimalPlugin = (schema: Schema): void => {
    /**
     * Mongoose query middleware: `post('find', fn)` runs after the query resolves, with its result.
     * `mongooseOptions().lean` is the flag `.lean()` set on this query.
     * https://mongoosejs.com/docs/middleware.html#types-of-middleware
     */
    schema.post(
        ['find', 'findOne', 'findOneAndUpdate', 'findOneAndDelete', 'findOneAndReplace'],
        function reviveLean(this: Query<unknown, unknown>, result: unknown) {
            if (this.mongooseOptions().lean) stringifyDecimals(result);
        }
    );
};
