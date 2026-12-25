/**
 * @module
 * Money at rest: an exact decimal field (`decimal-field`) marked as money, which the serializer
 * pads to its currency's places on the way out.
 *
 * Why Decimal128: MongoDB calls `double` unsuitable for money. Stored exactly, a database `$sum`
 * needs no conversion and is exact. The arithmetic in code is unchanged: integer minor units in
 * `@domain-primitives/money`.
 * https://www.mongodb.com/docs/manual/tutorial/model-monetary-data/
 */

import { padDecimal } from '@domain-primitives/money';
import { decimalPath, isWalkable, type DecimalPathOptions } from './decimal-field';

/**
 * The schema definition of one money field: a {@link decimalPath} the serializer pads.
 *
 * @param options - what the field requires
 * @returns a definition to put under the field's name
 */
export const moneyPath = (options: DecimalPathOptions = {}) => {
    const definition = decimalPath(options);
    return {
        ...definition,
        // Custom option Mongoose keeps on the path: `moneyPathsOf` finds the money fields by it.
        money: true,
        validate: {
            ...definition.validate,
            // Money is refused as an "amount", a general decimal as a "number".
            message: ({ path }: { path: string }): string =>
                `${path} must be ${options.nonNegative ? 'a non-negative ' : 'a finite '}amount`
        }
    };
};

/** The two things `moneyPathsOf` reads off a schema type: its options and any embedded schema. */
interface WalkableSchemaType {
    options: Record<string, unknown>;
    schema?: unknown;
}

/** The one method `moneyPathsOf` needs from a schema, named structurally (see `SerializableSchema`). */
export interface MoneyWalkableSchema {
    eachPath: (callback: (path: string, type: WalkableSchemaType) => void) => void;
}

/**
 * Whether a value can walk its own paths, i.e. is an embedded schema.
 * @param value - an embedded schema type's `schema`, or anything
 */
const isWalkableSchema = (value: unknown): value is MoneyWalkableSchema =>
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'eachPath') === 'function';

/**
 * The dotted path of every {@link moneyPath} field a schema declares, embedded schemas included
 * (`refunds.amount`). An array on the way is walked implicitly by {@link padMoneyPaths}.
 *
 * @param schema - a model's schema
 * @param prefix - the path the schema is embedded under
 * @returns the money paths, outermost first
 */
export const moneyPathsOf = (schema: MoneyWalkableSchema, prefix = ''): string[] => {
    const found: string[] = [];
    schema.eachPath((path, type) => {
        if (type.options.money === true) found.push(prefix + path);
        if (isWalkableSchema(type.schema))
            found.push(...moneyPathsOf(type.schema, `${prefix}${path}.`));
    });
    return found;
};

/**
 * Pad one amount to its currency's places. Anything that is not a number or numeric text is left
 * alone: an absent field stays absent.
 * @param value - a stored or computed amount
 * @param currency - the ISO-4217 code the amount is priced in
 */
const padAmount = (value: unknown, currency: string): unknown =>
    typeof value === 'string' || typeof value === 'number' ? padDecimal(value, currency) : value;

/**
 * Pad every amount at the given paths to the currency's own places, in place. This is the one place
 * the wire's `"19.90"` is made: a stored `Decimal128` forgets trailing zeros and a `$sum` forgets the
 * scale, so nothing upstream is trusted to have kept it. A value past the currency's places rounds.
 *
 * @param serialized - a plain object about to leave as a wire payload
 * @param paths - dotted money paths, as {@link moneyPathsOf} returns them
 * @param currency - the ISO-4217 code every amount in `serialized` is priced in
 */
export const padMoneyPaths = (
    serialized: Record<string, unknown>,
    paths: readonly string[],
    currency: string
): void => {
    for (const path of paths) padAt(serialized, path.split('.'), currency);
};

/**
 * Walk one split path through objects and arrays and pad whatever sits at its end.
 * @param node - the value reached so far
 * @param keys - what is left of the path
 * @param currency - the currency to pad to
 */
const padAt = (node: unknown, keys: readonly string[], currency: string): void => {
    if (Array.isArray(node)) {
        for (const element of node) padAt(element, keys, currency);
        return;
    }
    if (!isWalkable(node) || keys.length === 0) return;
    const [key, ...rest] = keys;
    if (rest.length === 0) {
        if (key in node) Reflect.set(node, key, padAmount(node[key], currency));
        return;
    }
    padAt(node[key], rest, currency);
};
