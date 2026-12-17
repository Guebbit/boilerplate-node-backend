/**
 * Zod-schema-driven payload generator for request bodies, used by
 * `tests/contract/request-contract.test.ts` to answer a question the hand-written factories
 * (a module's `tests/factories.ts`) don't: "does the API honour its own contract for *any* legal
 * input", not "does this specific scenario behave correctly". Deterministic tests must keep
 * using the hand-written factories; this is additive.
 *
 * No lib:      why an in-repo walker instead of a library (`zod-fixture`, `@anatine/zod-mock`):
 *              both lag zod majors, and this project is on zod v4 — a dependency-version-lag risk
 *              for ~150 lines of AST walking is not worth taking. `_zod.def` is zod v4's own
 *              (typed, public) introspection surface, not an implementation-detail hack — see
 *              `node_modules/zod/v4/core/schemas.d.ts`.
 * No faker:    why a hand-rolled PRNG instead of `@faker-js/faker`: tried it first.
 *              `@faker-js/faker@10` ships ESM-only, and this project's Jest setup (ts-jest,
 *              CommonJS `module` target, no `transformIgnorePatterns` override) can't load it —
 *              `SyntaxError: Cannot use import statement outside a module`, thrown from inside
 *              faker's own entry point. Fixing that means teaching Jest to transform an ESM
 *              dependency, a config change with a much larger blast radius than this file's
 *              actual requirement, which is only "deterministic, reproducible-by-seed values" —
 *              not faker's realism. Mulberry32 below is ~10 lines and has no such problem.
 *
 * Two entry points:
 *
 *   validPayload(schema)     — a payload that satisfies the schema
 *   invalidPayloads(schema)  — payloads that each violate exactly one constraint
 *
 * Seeding:     both draw from a PRNG seeded once per process (`RANDOM_DATA_SEED`, or a fresh value
 *              printed on first use) — not reseeded per call, so repeated calls in one test file
 *              draw different-but-reproducible values (distinct emails, ids, ...) from the same
 *              seeded stream.
 * Shared name: `RANDOM_DATA_SEED` is deliberately the same name the paired frontend reads. Its
 *              `<paired-frontend>/tests/support/unit/contract-data.ts` is a declared fork of this file, pointed at
 *              the frontend's own Zod schemas and not kept in step. The two sides keep separate
 *              PRNG streams, so one seed does not give them the same values; what the shared name
 *              buys is a seed quoted in a failure report that means the same thing in both repos.
 */
import { asStub } from './stub';
import { sampleForPattern } from './pattern-samples';
import type { ZodType } from 'zod';

/**
 * ─── seeded PRNG ────────────────────────────────────────────────────────────────
 *
 * Mulberry32: small, fast, good statistical quality for test-data purposes (not
 * cryptographic). Returns a function yielding floats in [0, 1), deterministic for a given seed.
 */
const createRandom = (seed: number) => {
    let state = seed >>> 0;
    return (): number => {
        state = (state + 0x6d_2b_79_f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    };
};

/** Whether this process has already picked its seed and printed it. */
let seeded = false;

/** The shared pseudo-random source; replaced once, by {@link ensureSeeded}. */
let random = createRandom(0);

/** `RANDOM_DATA_SEED` when set to a finite number, otherwise a fresh value. */
export const resolveContractDataSeed = (): number => {
    const raw = process.env.RANDOM_DATA_SEED;
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) ? parsed : Math.floor(Math.random() * 1e9);
};

/** Pick the seed on first use and print it, so a failing run can be reproduced. */
const ensureSeeded = (): void => {
    if (seeded) return;
    const seed = resolveContractDataSeed();
    random = createRandom(seed);
    seeded = true;
    // eslint-disable-next-line no-console -- the reproduction seed must reach the terminal even where the logger is mocked
    console.log(`[contract-data] seed=${seed} (rerun with RANDOM_DATA_SEED=${seed} to reproduce)`);
};

/** A whole number in `[min, max]`, both ends included. */
const randomInt = (min: number, max: number): number =>
    min + Math.floor(random() * (max - min + 1));

/** Characters {@link randomAlpha} draws from. */
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

/** Characters {@link randomHex} draws from. */
const HEX_ALPHABET = '0123456789abcdef';

/** `length` random lowercase letters. */
const randomAlpha = (length: number): string =>
    Array.from({ length }, () => ALPHABET[randomInt(0, ALPHABET.length - 1)]).join('');

/** `length` random hex digits. */
const randomHex = (length: number): string =>
    Array.from({ length }, () => HEX_ALPHABET[randomInt(0, HEX_ALPHABET.length - 1)]).join('');

/**
 * A few short words joined together — long enough in practice to clear common hand-tightened
 * minimums (e.g. a username or title requiring at least a few characters) without hardcoding
 * any specific business rule the contract itself doesn't declare.
 */
const randomWords = (): string =>
    Array.from({ length: randomInt(3, 6) }, () => randomAlpha(randomInt(3, 8))).join(' ');

// ─── zod v4 introspection ───────────────────────────────────────────────────────

/** The slice of a Zod v4 check definition this generator reads. */
interface ZodCheckDef {
    /** The check's kind: `min_length`, `max_length`, `greater_than`, `less_than`, `string_format`. */
    check: string;
    /** Lower length bound; set on `min_length` checks only. */
    minimum?: number;
    /** Upper length bound; set on `max_length` checks only. */
    maximum?: number;
    /** The numeric bound of a `greater_than` / `less_than` check. */
    value?: number;
    /** Whether the bound itself is allowed; `false` for OpenAPI's `exclusiveMaximum` / `exclusiveMinimum`. */
    inclusive?: boolean;
    /** Present on `string_format` checks whose `format` is `regex` — i.e. OpenAPI `pattern`. */
    pattern?: RegExp;
}

/** The slice of a Zod v4 schema definition this generator reads; the rest is ignored. */
interface ZodDef {
    /** Zod's discriminator: `string`, `object`, `optional`, `union`, ... — the switch key in {@link buildValue}. */
    type: string;
    /** Field schemas by key; set on `object` only. */
    shape?: Record<string, ZodType>;
    /** Item schema; set on `array` only. */
    element?: ZodType;
    /** The wrapped schema; set on `optional`, `nullable` and `default`. */
    innerType?: ZodType;
    /** Value schema of a `record`. */
    valueType?: ZodType;
    /** The string's OpenAPI format (`email`, `url`, `uuid`, ...), picks the generator. */
    format?: string;
    /** `stringFormat('decimal', /re/)` keeps its regex here, not in `checks`. */
    pattern?: RegExp;
    /** Length and bound checks, each wrapped the way Zod stores them. */
    checks?: { _zod: { def: ZodCheckDef } }[];
    /** The members of an `enum`, keyed by name. */
    entries?: Record<string, unknown>;
    /** The allowed values of a `literal`. */
    values?: unknown[];
    /** The branches of a `union`. */
    options?: ZodType[];
}

/** Zod keeps a schema's definition under the internal `_zod.def`; this is the one place that reaches it. */
const defOf = (schema: ZodType): ZodDef => asStub<{ _zod: { def: ZodDef } }>(schema)._zod.def;

/** The checks (min length, pattern, ...) attached to a schema, unwrapped from Zod's wrapper. */
const checksOf = (def: ZodDef): ZodCheckDef[] => [
    ...(def.checks ?? []).map((check) => check._zod.def),
    // A custom string format (money as text, ISO codes) carries its pattern on the schema itself.
    ...(def.pattern ? [{ check: 'string_format', pattern: def.pattern }] : [])
];

/**
 * Whether the field may be omitted from a payload entirely.
 *
 * `default` counts, which is why this is a function rather than a `===`. A field declared
 * `default:` in `openapi.yaml` becomes `zod.boolean().default(…)`, whose `_zod.def` type is
 * `'default'` and not `'optional'`. Treating it as required would make `invalidPayloads()` emit a
 * "missing required field" case asserting a 422 the API cannot give — omitting the field is
 * exactly what a default is for, so the request succeeds and the failure describes this
 * generator rather than the API.
 *
 * `nullable` deliberately does NOT count. A nullable field still has to be present; it may only
 * hold `null`. Folding it in here would silently drop real "missing required field" coverage.
 */
const isOptionalField = (schema: ZodType): boolean => {
    const { type } = defOf(schema);
    return type === 'optional' || type === 'default';
};

/** Unwraps optional/nullable/default wrappers to the schema whose constraints actually apply. */
const unwrapField = (schema: ZodType): ZodType => {
    const def = defOf(schema);
    if (def.type === 'optional' || def.type === 'nullable' || def.type === 'default')
        return unwrapField(def.innerType!);
    return schema;
};

/**
 * The address shapes a hand-tightened validator most often gets wrong: a plus-tag (RFC 5321
 * mailbox extension), an 8+ character TLD (`.photography`, not just `.com`), and a subdomain.
 * One is picked per call, from the same PRNG as everything else here.
 */
const EMAIL_SHAPES: (() => string)[] = [
    () => `${randomAlpha(8)}@example.com`,
    () => `${randomAlpha(6)}+${randomAlpha(4)}@example.com`,
    () => `${randomAlpha(8)}@example.photography`,
    () => `${randomAlpha(8)}@mail.example.com`
];

/** A string matching the OpenAPI `format` (email, uuid, date-time, ...), or plain words. */
const randomStringForFormat = (format?: string): string => {
    switch (format) {
        case 'email': {
            return EMAIL_SHAPES[randomInt(0, EMAIL_SHAPES.length - 1)]();
        }
        case 'url': {
            return `https://example.com/${randomAlpha(8)}`;
        }
        case 'datetime': {
            return new Date().toISOString();
        }
        // `format: date`, a plain calendar day (the promised dates).
        case 'date': {
            return new Date().toISOString().slice(0, 10);
        }
        case 'uuid':
        case 'guid': {
            const hex = (length: number) => randomHex(length);
            // Version 4, variant 1 — matches the shape most `.uuid()`/`.guid()` validators check.
            return `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`;
        }
        default: {
            return randomWords();
        }
    }
};

/**
 * Ensures `value` satisfies every `regex` check on the field, substituting a known-good sample
 * when it does not.
 *
 * REFUSES to return a value it knows is illegal. Ignoring a `pattern` would let `validPayload`
 * hand an endpoint a payload the contract forbids, and the resulting 422 would read as an
 * endpoint bug rather than a generator gap.
 * @throws {Error} when a pattern has no entry in `tests/support/pattern-samples.ts`
 */
const satisfyPattern = (value: string, checks: ZodCheckDef[]): string => {
    let result = value;

    for (const check of checks) {
        const { pattern } = check;
        if (!pattern || pattern.test(result)) continue;

        const sample = sampleForPattern(pattern.source);
        if (sample === undefined)
            throw new Error(
                `contract-data: no sample value for pattern ${pattern.source}. ` +
                    'Add one to PATTERN_SAMPLES in tests/support/pattern-samples.ts — without it ' +
                    'validPayload() would emit a value the contract declares illegal.'
            );

        result = sample;
    }

    return result;
};

/** Pad with `x` to the schema's minimum length, or cut to its maximum. */
const clampStringLength = (value: string, checks: ZodCheckDef[]): string => {
    const minLength = checks.find((check) => check.check === 'min_length')?.minimum;
    const maxLength = checks.find((check) => check.check === 'max_length')?.maximum;
    let result = value;
    if (typeof minLength === 'number' && result.length < minLength)
        result = result.padEnd(minLength, 'x');
    if (typeof maxLength === 'number' && result.length > maxLength)
        result = result.slice(0, maxLength);
    return result;
};

/**
 * One valid value for `schema`, built from its Zod definition.
 * @throws {Error} when the schema holds a type the generator cannot build
 */
const buildValue = (schema: ZodType): unknown => {
    const def = defOf(schema);
    switch (def.type) {
        case 'string': {
            const checks = checksOf(def);
            // Pattern last: clamping a padded/truncated string could otherwise break it.
            return satisfyPattern(
                clampStringLength(randomStringForFormat(def.format), checks),
                checks
            );
        }
        case 'number': {
            const checks = checksOf(def);
            const min = checks.find((check) => check.check === 'greater_than')?.value;
            const maxCheck = checks.find((check) => check.check === 'less_than');
            const max = maxCheck?.value;
            const low = typeof min === 'number' ? min : 0;
            // A whole number, so an exclusive bound leaves one step below it.
            const high =
                typeof max === 'number'
                    ? max - (maxCheck?.inclusive === false ? 1 : 0)
                    : low + 1000;
            /**
             * Always a whole number: a valid `number`/`format: double` either way, but also
             * satisfies fields the OpenAPI spec declares `type: integer` — a constraint that
             * doesn't always survive into the generated zod schema as an explicit `.int()`
             * (e.g. CreateOrderBody's `items[].quantity` is `zod.number().min(1)` in
             * `api.generated/schemas.zod.ts`, but `integer` in `openapi.yaml`).
             */
            return Math.round(low + random() * (high - low));
        }
        case 'boolean': {
            return random() < 0.5;
        }
        case 'literal': {
            return (def.values ?? [])[0];
        }
        // `type: 'null'` (OpenAPI 3.1) — the write-side `imageUrl`, whose one legal value is `null`.
        case 'null': {
            return null;
        }
        case 'enum': {
            const values = Object.values(def.entries ?? {});
            return values[randomInt(0, values.length - 1)];
        }
        case 'array': {
            const minItems =
                checksOf(def).find((check) => check.check === 'min_length')?.minimum ?? 1;
            const count = Math.max(minItems, 1);
            return Array.from({ length: count }, () => buildValue(def.element!));
        }
        case 'object': {
            const result: Record<string, unknown> = {};
            for (const [key, fieldSchema] of Object.entries(def.shape ?? {}))
                result[key] = buildValue(fieldSchema);
            return result;
        }
        case 'optional':
        case 'nullable':
        case 'default': {
            return buildValue(def.innerType!);
        }
        case 'record': {
            return { [randomStringForFormat()]: buildValue(def.valueType!) };
        }
        case 'union': {
            return buildValue((def.options ?? [])[0]);
        }
        case 'unknown':
        case 'any': {
            return {};
        }
        default: {
            throw new Error(`contract-data: unsupported zod type "${def.type}"`);
        }
    }
};

/**
 * Builds a payload that satisfies `schema` — every field, including optional ones, populated
 * with a contract-valid value.
 */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the type parameter is the call site's cast: validPayload<CreateUserBody>(schema)
export const validPayload = <T = Record<string, unknown>>(schema: ZodType): T => {
    ensureSeeded();
    return buildValue(schema) as T;
};

/** One way to break a payload: which field, what rule, and the full broken body. */
export interface InvalidPayloadCase {
    /** The body key that was broken. */
    field: string;
    /** Plain-words rule that the payload breaks; goes into the test title. */
    violation: string;
    /** The whole request body, valid except for `field`. */
    payload: Record<string, unknown>;
}

/** Values that break one field's rules (too short, wrong type, ...), each named. */
const violationsForField = (fieldSchema: ZodType): { violation: string; value: unknown }[] => {
    const def = defOf(unwrapField(fieldSchema));
    const checks = checksOf(def);
    const violations: { violation: string; value: unknown }[] = [];

    switch (def.type) {
        case 'string': {
            const minLength = checks.find((check) => check.check === 'min_length')?.minimum;
            if (typeof minLength === 'number' && minLength > 0)
                violations.push({
                    violation: `shorter than the required minimum length (${minLength})`,
                    value: 'x'.repeat(Math.max(0, minLength - 1))
                });
            const maxLength = checks.find((check) => check.check === 'max_length')?.maximum;
            if (typeof maxLength === 'number')
                violations.push({
                    violation: `longer than the allowed maximum length (${maxLength})`,
                    value: 'x'.repeat(maxLength + 1)
                });
            if (def.format === 'email')
                violations.push({ violation: 'not a valid email address', value: 'not-an-email' });
            if (def.format === 'url')
                violations.push({ violation: 'not a valid URL', value: 'not a url' });

            break;
        }
        case 'number': {
            const min = checks.find((check) => check.check === 'greater_than');
            if (min && typeof min.value === 'number')
                violations.push({
                    violation: `below the minimum (${min.value})`,
                    value: min.value - 1
                });
            const max = checks.find((check) => check.check === 'less_than');
            if (max && typeof max.value === 'number')
                violations.push({
                    violation: `above the maximum (${max.value})`,
                    value: max.value + 1
                });
            violations.push({
                violation: 'wrong type (string instead of number)',
                value: 'not-a-number'
            });

            break;
        }
        case 'array': {
            const minItems = checks.find((check) => check.check === 'min_length');
            if (minItems && typeof minItems.minimum === 'number' && minItems.minimum > 0)
                violations.push({
                    violation: `fewer than the minimum item count (${minItems.minimum})`,
                    value: []
                });

            break;
        }
        case 'enum': {
            violations.push({
                violation: 'not one of the declared enum values',
                value: 'not-a-declared-enum-value'
            });

            break;
        }
        case 'boolean': {
            violations.push({
                violation: 'wrong type (string instead of boolean)',
                value: 'not-a-boolean'
            });

            break;
        }
        // No default
    }

    if (violations.length === 0)
        violations.push({
            violation: 'wrong type (number instead of the declared type)',
            value: 424_242
        });

    return violations;
};

/** A body key no schema declares, used by the "unknown key" case of {@link invalidPayloads}. */
const UNKNOWN_KEY = 'undeclaredKey';

/**
 * Builds one payload per constraint violated: each is otherwise `validPayload(schema)`, with
 * exactly one field mutated — missing (for a required field) or out of bounds / wrong format
 * (for a field carrying a min/max/format constraint) — plus one carrying a key the schema does not
 * declare. Object schemas are supported, and a union of them (a tagged body, like
 * `POST /account/reauth`'s) is walked branch by branch; every `*Body` export in
 * `api.generated/schemas.zod.ts` is one of the two.
 * @throws {Error} when the schema is not an object schema
 */
export const invalidPayloads = (schema: ZodType): InvalidPayloadCase[] => {
    ensureSeeded();
    const def = defOf(schema);
    if (def.type === 'union')
        return (def.options ?? []).flatMap((option) => invalidPayloads(option));
    if (def.type !== 'object')
        throw new Error(`invalidPayloads: expected an object schema, got "${def.type}"`);

    const basePayload = buildValue(schema) as Record<string, unknown>;
    const cases: InvalidPayloadCase[] = [];

    for (const [key, fieldSchema] of Object.entries(def.shape ?? {})) {
        if (!isOptionalField(fieldSchema)) {
            const payload = { ...basePayload };
            delete payload[key];
            cases.push({ field: key, violation: 'missing required field', payload });
        }

        for (const { violation, value } of violationsForField(fieldSchema))
            cases.push({ field: key, violation, payload: { ...basePayload, [key]: value } });
    }

    // Mass assignment: a key the schema does not declare is refused, not silently dropped.
    cases.push({
        field: UNKNOWN_KEY,
        violation: 'unknown key',
        payload: { ...basePayload, [UNKNOWN_KEY]: 1 }
    });

    return cases;
};
