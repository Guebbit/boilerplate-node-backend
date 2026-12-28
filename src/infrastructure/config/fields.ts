/**
 * @module
 * The field builders a configuration slice is written with: `int`, `decimal`, `flag`, `choice`,
 * `text`, `email`, `timeZone`, `currency`, `country`, `countries`, `locale`, `locales`, `secret`, `csv`, `ints`,
 * `keyRing`, `versionedKeyRing`.
 *
 * One rule for all of them: a value is trimmed, and a blank one counts as unset (the same
 * "empty string is not a value" rule t3-env calls `emptyStringAsUndefined`). A value that is set
 * and wrong is an ISSUE, never a silent fallback — that is the whole point of reading every field
 * through one parser.
 *
 * Presence rules (length, placeholder, production-only) are data on the field, not parse rules:
 * a developer machine legitimately leaves a secret unset, so they are checked at boot only.
 *
 * @see docs/operate/configuration.md#add-a-variable
 */

import { z } from 'zod';
import { isIso4217Code } from '../../domain-primitives/money';
import { canonicalLocale, isWellFormedLocale } from '../i18n/locale-tag';
import { parseVersionedKeyRing, type VersionedKey } from '../security/versioned-secret';
import type { Environment } from './store';

/** The words a caller may write for "on", either case. */
export const TRUTHY_WORDS: readonly string[] = ['1', 'true', 'yes', 'on'];

/** The words a caller may write for "off", either case. */
export const FALSY_WORDS: readonly string[] = ['0', 'false', 'no', 'off'];

/** {@link TRUTHY_WORDS} as a set — a lookup with no prototype chain to fall into. */
const TRUTHY = new Set(TRUTHY_WORDS);

/** {@link FALSY_WORDS} as a set. */
const FALSY = new Set(FALSY_WORDS);

/**
 * Decode one word as a boolean, case-insensitively — the vocabulary an env var, a query string
 * and a form field all use — or say it isn't one.
 *
 * A `Set` lookup rather than a property lookup on a plain object: `'constructor' in {}` is true
 * (every object inherits from `Object.prototype`), so keying a lookup on caller-controlled text
 * through `in` or bracket access can resolve to an inherited method instead of "not found".
 * `Set.has` carries no prototype chain to fall into.
 *
 * @param word - the raw text to decode
 * @returns `true`/`false` for a recognised word, `undefined` for anything else (including blank)
 */
export const parseBooleanWord = (word: string): boolean | undefined => {
    const normalized = word.trim().toLowerCase();
    if (TRUTHY.has(normalized)) return true;
    if (FALSY.has(normalized)) return false;
    return undefined;
};

/**
 * A rule about a value being THERE, checked at boot outside `NODE_ENV=test`. Unlike a shape rule
 * it cannot run on every read: an unset secret is a correct state on a developer machine.
 */
export interface Presence {
    /** Shortest acceptable value; `0` means "may stay unset, but not be the placeholder". */
    minLength: number;
    /** The `.env-example` stand-in this value must never still equal. */
    placeholder?: string;
    /**
     * Smallest DECODED size, in bytes, of a key the operator generates (`openssl rand -hex 32`).
     * Every member, minus a ring's `vN:` prefix, must be hex or base64 and decode to at least this
     * many bytes: a weak HS256 key lets anyone forge a session (RFC 7518 §3.2), and HKDF does not
     * stretch a weak one (RFC 5869). Leave it off for a value a third party issues, such as a
     * provider's `whsec_` signing secret.
     */
    minBytes?: number;
    /** Check only outside development/test — the code-side default is right for a developer. */
    productionOnly?: boolean;
    /**
     * Skip the rule while this answers `true`, for a key only one setting of another variable
     * needs (a signing secret a deployment that never signs has no use for). Asked of the raw
     * environment, so it must read the selector the same way that selector's own field does.
     */
    skipWhen?: (environment: Environment) => boolean;
}

/**
 * One environment variable's rules: how to read it, and whether it may be absent or present.
 */
export interface Field<T> {
    /** Parses the raw string (or `undefined` when unset or blank) into the typed value. */
    readonly schema: z.ZodType<T>;
    /** Boot-time presence rule, when the variable has one. */
    readonly presence?: Presence;
    /** `true` for a credential: its value is never echoed into an error message. */
    readonly sensitive: boolean;
}

/** Options every builder accepts. */
export interface CommonOptions {
    /** Boot-time presence rule. */
    required?: Presence;
    /** Never echo the value into an error. */
    sensitive?: boolean;
}

/**
 * Trim, and read a blank string as unset. Runs before every field's own rule.
 *
 * @param value - the raw environment value, or `undefined`
 * @returns the trimmed string, or `undefined` when blank or not a string
 */
const blankAsUnset = (value: unknown): unknown => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
};

/** Whole-string, base-10 integers only — no junk, no hex, no unit suffix. */
const INTEGER = /^[+-]?\d+$/;

/** Whole-string decimals only — an optional sign, digits, and an optional fraction. */
const DECIMAL = /^[+-]?\d+(\.\d+)?$/;

/** What {@link build} needs beyond {@link CommonOptions}. */
interface BuildOptions<T> extends CommonOptions {
    /** The value an unset variable takes. */
    default?: T;
    /** Skip the trim-and-blank step, for a value whose exact bytes are the point. */
    verbatim?: boolean;
}

/**
 * Wraps a value rule into a {@link Field}: blank means unset, and a `default` (when given) fills
 * in for an unset value.
 *
 * @param inner - the rule for a set value
 * @param options - the builder's options, `default` included
 * @returns the field
 */
function build<T>(inner: z.ZodType<T>, options: BuildOptions<T> & { default: T }): Field<T>;
function build<T>(inner: z.ZodType<T>, options: BuildOptions<T>): Field<T | undefined>;
function build<T>(inner: z.ZodType<T>, options: BuildOptions<T>): Field<T | undefined> {
    const fallback = options.default;
    /**
     * Zod: `.optional()` lets `undefined` through; the transform then puts the default in.
     * Not `.default()`: its typing refuses a generic `T`. https://zod.dev/api#optionals
     */
    const rule = inner.optional().transform((value) => value ?? fallback);
    return {
        // preprocess: run `blankAsUnset` first, then the rule above. https://zod.dev/api#preprocess
        schema: z.preprocess(options.verbatim ? (value: unknown) => value : blankAsUnset, rule),
        ...(options.required && { presence: options.required }),
        sensitive: options.sensitive ?? false
    };
}

/** Bounds an `int` or a `decimal` may carry. */
export interface RangeOptions extends CommonOptions {
    /** Smallest accepted value. */
    min?: number;
    /** Largest accepted value. */
    max?: number;
    /** The value must be strictly below this — a rate in `[0, 1)`, say. */
    lessThan?: number;
}

/**
 * Describes a numeric range in words.
 *
 * @param noun - `whole number` or `decimal`
 * @param options - the bounds
 * @returns e.g. `whole number >= 1`
 */
const rangeLabel = (noun: string, { min, max, lessThan }: RangeOptions): string => {
    if (min !== undefined && lessThan !== undefined)
        return `${noun} ${String(min)}..<${String(lessThan)}`;
    if (min !== undefined && max !== undefined) return `${noun} ${String(min)}..${String(max)}`;
    if (min !== undefined) return `${noun} >= ${String(min)}`;
    return max === undefined ? noun : `${noun} <= ${String(max)}`;
};

/**
 * A number rule with the option's bounds applied.
 *
 * @param label - the description used as the error message
 * @param options - the bounds
 * @returns a Zod number rule
 */
const boundedNumber = (label: string, { min, max, lessThan }: RangeOptions): z.ZodNumber => {
    let rule = z.number(label);
    if (min !== undefined) rule = rule.min(min, label);
    if (max !== undefined) rule = rule.max(max, label);
    if (lessThan !== undefined) rule = rule.lt(lessThan, label);
    return rule;
};

/**
 * A whole number. `5mb`, `0x10`, `1e3` and `1.5` are refused rather than read as the default.
 *
 * @param options - `default` for an unset value; `min`/`max` bounds
 */
export function int(options: RangeOptions & { default: number }): Field<number>;
export function int(options?: RangeOptions): Field<number | undefined>;
export function int(options: RangeOptions & { default?: number } = {}): Field<number | undefined> {
    const label = rangeLabel('whole number', options);
    return build(
        z
            .string()
            .regex(INTEGER, label)
            // `parseInt(x, 10)`: base 10, so a zero-padded `0900` is 900, not octal.
            .transform((text) => Number.parseInt(text, 10))
            .pipe(boundedNumber(label, options).int(label)),
        options
    );
}

/**
 * A decimal number (a rate, a ratio). Whole-string: `.5` and `1e-1` are refused.
 *
 * @param options - `default` for an unset value; `min`/`max` bounds
 */
export function decimal(options: RangeOptions & { default: number }): Field<number>;
export function decimal(options?: RangeOptions): Field<number | undefined>;
export function decimal(
    options: RangeOptions & { default?: number } = {}
): Field<number | undefined> {
    const label = rangeLabel('decimal', options);
    return build(
        /**
         * Zod: regex gate on the raw string, then parse, then the range check on the number.
         * `.pipe` hands the transformed value to the next schema. https://zod.dev/api#pipes
         */
        z
            .string()
            .regex(DECIMAL, label)
            .transform((text) => Number.parseFloat(text))
            .pipe(boundedNumber(label, options)),
        options
    );
}

/**
 * A switch: `1`/`true`/`yes`/`on` or `0`/`false`/`no`/`off`, either case. Anything else is refused.
 *
 * @param options - `default` for an unset value
 */
export function flag(options: CommonOptions & { default: boolean }): Field<boolean>;
export function flag(options?: CommonOptions): Field<boolean | undefined>;
export function flag(
    options: CommonOptions & { default?: boolean } = {}
): Field<boolean | undefined> {
    const label = `switch (${[...TRUTHY_WORDS, ...FALSY_WORDS].join(', ')})`;
    return build(
        // Zod: string -> boolean with configurable words. https://zod.dev/api#stringbool
        z.stringbool({
            truthy: [...TRUTHY_WORDS],
            falsy: [...FALSY_WORDS],
            case: 'insensitive',
            error: label
        }),
        options
    );
}

/**
 * A closed set: trimmed and lower-cased, anything outside it refused. The set may be a function,
 * for a registry whose names are only known once its providers have registered.
 *
 * @param allowed - the accepted values, lower-case, or a function returning them
 * @param options - `default` for an unset value; must itself be a member
 */
export function choice<const T extends string>(
    allowed: readonly T[] | (() => readonly T[]),
    options: CommonOptions & { default: T }
): Field<T>;
export function choice<const T extends string>(
    allowed: readonly T[] | (() => readonly T[]),
    options?: CommonOptions
): Field<T | undefined>;
export function choice<const T extends string>(
    allowed: readonly T[] | (() => readonly T[]),
    options: CommonOptions & { default?: T } = {}
): Field<T | undefined> {
    const members = (): readonly T[] => (typeof allowed === 'function' ? allowed() : allowed);
    return build(
        z
            .string()
            .transform((text) => text.toLowerCase())
            /**
             * Zod: `custom<T>` narrows the output type through the guard, no cast needed.
             * https://zod.dev/api#custom
             */
            .pipe(
                z.custom<T>(
                    // Widened to `string` for the lookup only: `value` is not yet known to be a `T`.
                    (value) =>
                        typeof value === 'string' &&
                        (members() as readonly string[]).includes(value),
                    { error: () => `one of ${members().join(', ')}` }
                )
            ),
        options
    );
}

/** Which way a text value is normalised: every character lower-cased. */
export type TextCase = 'lower';

/**
 * Apply a {@link TextCase}; no case leaves the value as written.
 *
 * @param value - a trimmed value
 * @param mode - the case to normalise to, if any
 */
const applyCase = (value: string, mode: TextCase | undefined): string =>
    mode === 'lower' ? value.toLowerCase() : value;

/** Options for {@link text}. */
export interface TextOptions extends CommonOptions {
    /** Normalise the value's case. */
    case?: TextCase;
    /** Keep the value exactly as written: no trim, and a blank one stays blank. */
    verbatim?: boolean;
}

/**
 * Free text, trimmed. Blank is unset.
 *
 * @param options - `default` for an unset value; `lower` to normalise
 */
export function text(options: TextOptions & { default: string }): Field<string>;
export function text(options?: TextOptions): Field<string | undefined>;
export function text(options: TextOptions & { default?: string } = {}): Field<string | undefined> {
    // Zod: `.transform` maps the validated string through `applyCase`. https://zod.dev/api#transform
    return build(
        z.string().transform((value) => applyCase(value, options.case)),
        options
    );
}

/**
 * An email address, trimmed. Blank is unset; a set value that is not an address is refused.
 *
 * @param options - `default` for an unset value
 */
export function email(options: CommonOptions & { default: string }): Field<string>;
export function email(options?: CommonOptions): Field<string | undefined>;
export function email(
    options: CommonOptions & { default?: string } = {}
): Field<string | undefined> {
    // Zod: `z.email` is the library's own address rule, no hand-written pattern. https://zod.dev/api#emails
    return build(z.email('email address'), options);
}

/** A fixed UTC offset (`+01:00`, `-0500`): it ignores summer time, so it is not a site's zone. */
const FIXED_OFFSET = /^[+-]\d/;

/**
 * The canonical IANA name behind a time-zone value, or `undefined` when it names no zone.
 *
 * @param value - the raw name, e.g. `europe/rome`
 * @returns the canonical name, e.g. `Europe/Rome`
 */
const canonicalZone = (value: string): string | undefined => {
    if (FIXED_OFFSET.test(value)) return undefined;
    // eslint-disable-next-line no-restricted-syntax -- Intl has no non-throwing zone check; the RangeError is contained here and read as "not a zone"
    try {
        /**
         * Intl: the constructor throws a RangeError on a name it does not know; `resolvedOptions`
         * hands back the canonical spelling. https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/resolvedOptions
         */
        return new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone;
    } catch {
        // The throw IS the answer: an unknown zone is a refusal, not an error to surface.
        return undefined;
    }
};

/**
 * An IANA time-zone name (`Europe/Rome`), stored in its canonical spelling. A fixed offset is
 * refused: it ignores summer time. Checked through `Intl`, not `Intl.supportedValuesOf`, which
 * lacks `UTC` on Node 24.
 *
 * @param options - `default` for an unset value; `required` for a boot-time presence rule
 */
export function timeZone(options: CommonOptions & { default: string }): Field<string>;
export function timeZone(options?: CommonOptions): Field<string | undefined>;
export function timeZone(
    options: CommonOptions & { default?: string } = {}
): Field<string | undefined> {
    return build(
        z.string().transform((value, context) => {
            const zone = canonicalZone(value);
            if (zone) return zone;
            context.addIssue({ code: 'custom', message: 'IANA time zone name, e.g. Europe/Rome' });
            return z.NEVER;
        }),
        options
    );
}

/**
 * An ISO-4217 currency code, upper-cased, checked against the table that also prices it (List
 * One). A well-formed but unlisted or withdrawn code (`XYZ`, `HRK`) is refused too.
 *
 * @param options - `default` for an unset value; `required` for a boot-time presence rule
 */
export function currency(options: CommonOptions & { default: string }): Field<string>;
export function currency(options?: CommonOptions): Field<string | undefined>;
export function currency(
    options: CommonOptions & { default?: string } = {}
): Field<string | undefined> {
    return build(
        z.string().transform((value, context) => {
            const code = value.toUpperCase();
            if (isIso4217Code(code)) return code;
            context.addIssue({ code: 'custom', message: 'ISO-4217 currency code, e.g. EUR' });
            return z.NEVER;
        }),
        options
    );
}

/** Whole-string ISO 3166-1 alpha-2 shape, after upper-casing. */
const COUNTRY_CODE = /^[A-Z]{2}$/;

/** Refusal text shared by {@link country} and {@link countries}. */
const COUNTRY_MESSAGE = 'ISO 3166-1 alpha-2 country code, e.g. IT';

/**
 * An ISO 3166-1 alpha-2 country code, upper-cased. Only the shape is checked: a well-formed but
 * unassigned or wrong code (`UK`) is the administrator's choice, `Italy` is not.
 *
 * @param options - `required` for a boot-time presence rule
 */
export const country = (options: CommonOptions = {}): Field<string | undefined> =>
    build(
        z.string().transform((value, context) => {
            const code = value.toUpperCase();
            if (COUNTRY_CODE.test(code)) return code;
            context.addIssue({ code: 'custom', message: COUNTRY_MESSAGE });
            return z.NEVER;
        }),
        options
    );

/** Refusal text shared by {@link locale} and {@link locales}. */
const LOCALE_MESSAGE = 'BCP 47 language tag, e.g. pt-BR';

/**
 * A BCP 47 language tag, stored in its canonical spelling (`pt-br` -> `pt-BR`). A malformed tag
 * (`en-a`, `en_US`) is refused.
 *
 * @param options - `default` for an unset value
 */
export function locale(options: CommonOptions & { default: string }): Field<string>;
export function locale(options?: CommonOptions): Field<string | undefined>;
export function locale(
    options: CommonOptions & { default?: string } = {}
): Field<string | undefined> {
    return build(
        z.string().transform((value, context) => {
            if (isWellFormedLocale(value)) return canonicalLocale(value);
            context.addIssue({ code: 'custom', message: LOCALE_MESSAGE });
            return z.NEVER;
        }),
        options
    );
}

/**
 * A comma-separated list of BCP 47 language tags, each stored canonical, each checked. Unset is
 * the empty list.
 *
 * @param options - `required` for a boot-time presence rule
 */
export const locales = (options: CommonOptions = {}): Field<string[]> =>
    build(
        listRule(canonicalLocale).superRefine((members, context) => {
            if (members.every((member) => isWellFormedLocale(member))) return;
            context.addIssue({ code: 'custom', message: LOCALE_MESSAGE });
        }),
        { ...options, default: [] }
    );

/**
 * Free text that is a credential: never echoed into an error, and (through `required`) checked for
 * length and for still being the `.env-example` placeholder at boot.
 *
 * @param options - the presence rule
 */
export const secret = (options: CommonOptions & Presence): Field<string | undefined> => {
    const { minLength, placeholder, productionOnly, minBytes, skipWhen, ...rest } = options;
    return text({
        ...rest,
        sensitive: true,
        required: {
            minLength,
            ...(placeholder !== undefined && { placeholder }),
            ...(productionOnly !== undefined && { productionOnly }),
            ...(minBytes !== undefined && { minBytes }),
            ...(skipWhen !== undefined && { skipWhen })
        }
    });
};

/** Options for {@link csv}. */
export interface CsvOptions extends CommonOptions {
    /** Normalise every member's case. */
    case?: TextCase;
    /** The members an unset variable takes; the empty list when absent. */
    default?: readonly string[];
}

/**
 * Splits a list value on commas: members trimmed, blank ones dropped — a trailing comma is a typo,
 * not a member.
 *
 * @param normalise - applied to each member
 * @returns a Zod rule producing the members
 */
const listRule = (normalise: (member: string) => string): z.ZodType<string[]> =>
    z.string().transform((raw) =>
        raw
            .split(',')
            .map((member) => normalise(member.trim()))
            .filter((member) => member !== '')
    );

/**
 * A comma-separated list. Unset is the empty list, unless a `default` says otherwise.
 *
 * @param options - `case` to normalise each member, `default` for an unset value
 */
export const csv = (options: CsvOptions = {}): Field<string[]> =>
    build(
        listRule((member) => applyCase(member, options.case)),
        { ...options, default: [...(options.default ?? [])] }
    );

/** Refusal text of {@link ints}. */
const INTS_MESSAGE =
    'whole numbers of at least 1, separated by commas, each higher than the one before, or 0 for none';

/**
 * A comma-separated list of whole numbers of at least 1, each higher than the one before. `0` alone
 * is the empty list: an empty value means "use the default".
 *
 * @param options - `default` for an unset value
 */
export const ints = (options: CommonOptions & { default: number[] }): Field<number[]> =>
    build(
        listRule((member) => member).transform((members, context) => {
            if (members.length === 1 && members[0] === '0') return [];
            const numbers = members.map(Number);
            const rising = members.every(
                (member, index) =>
                    INTEGER.test(member) && numbers[index] > (numbers[index - 1] ?? 0)
            );
            if (rising) return numbers;
            context.addIssue({ code: 'custom', message: INTS_MESSAGE });
            return z.NEVER;
        }),
        options
    );

/**
 * A comma-separated list of ISO 3166-1 alpha-2 country codes, upper-cased, each member checked.
 * Unset is the empty list.
 *
 * @param options - `required` for a boot-time presence rule
 */
export const countries = (options: CommonOptions = {}): Field<string[]> =>
    build(
        listRule((member) => member.toUpperCase()).superRefine((members, context) => {
            if (members.every((member) => COUNTRY_CODE.test(member))) return;
            context.addIssue({ code: 'custom', message: COUNTRY_MESSAGE });
        }),
        { ...options, default: [] }
    );

/**
 * A key ring of plain secrets, newest first: `new,old` while a rotation is in flight, one entry
 * once it is done. Never echoed. Unset is the empty ring.
 *
 * @param options - the presence rule
 */
export const keyRing = (options: CommonOptions = {}): Field<string[]> =>
    build(
        listRule((member) => member),
        { ...options, sensitive: true, default: [] }
    );

/**
 * A key ring of encryption keys, newest first — `new,old`; each key's label is its fingerprint,
 * a written `name:` prefix is ignored. Never echoed.
 *
 * @param options - the presence rule
 */
export const versionedKeyRing = (options: CommonOptions = {}): Field<VersionedKey[]> =>
    build(
        z.string().transform((raw) => parseVersionedKeyRing(raw)),
        { ...options, sensitive: true, default: [] }
    );

/**
 * The same field with a boot-time presence rule attached — how a module makes a variable an
 * infrastructure adapter reads a REQUIRED one for its own deployment, so deleting the module
 * deletes the requirement and the adapter's own slice stays shape-only.
 *
 * @param field - the field the adapter reads
 * @param presence - what the owning module cannot run without
 * @returns a copy carrying the rule
 */
export const withPresence = <T>(field: Field<T>, presence: Presence): Field<T> => ({
    ...field,
    presence
});
