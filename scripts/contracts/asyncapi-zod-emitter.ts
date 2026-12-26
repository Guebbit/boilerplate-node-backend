/**
 * @module
 * The Zod half of the AsyncAPI generator: one `components.schemas` entry in, the source text of its
 * runtime validator out. Reads no file, so a test can call it.
 *
 * @see docs/build/asyncapi-workflow.md#generated-typescript-types
 */

/**
 * The JSON Schema keywords {@link renderZodSchemas} renders. Any other keyword is refused, except
 * an annotation ({@link ANNOTATIONS}).
 */
export interface JsonSchema {
    /** A pointer into `components`, resolved before use. */
    $ref?: string;
    /** The JSON type of the value. */
    type?: string;
    /** The only values it may take. */
    enum?: unknown[];
    /** Exactly one branch matches. */
    oneOf?: JsonSchema[];
    /** The property whose value picks the `oneOf` member — AsyncAPI spells it as a bare name, see `zodExpression`. */
    discriminator?: string;
    /** Property names that must be present. */
    required?: string[];
    /** An object's fields, by name. */
    properties?: Record<string, JsonSchema>;
    /** The schema of each array element. */
    items?: JsonSchema;
    /** `false` refuses unknown keys; a schema types them. */
    additionalProperties?: boolean | JsonSchema;
    /** A regular expression a string must match, not anchored by JSON Schema. */
    pattern?: string;
    /** A named string shape, one of {@link STRING_FORMATS}. */
    format?: string;
    /** The fewest characters a string may have. */
    minLength?: number;
    /** The most characters a string may have. */
    maxLength?: number;
    /** The smallest value a number may take. */
    minimum?: number;
    /** The fewest elements an array may have. */
    minItems?: number;
    /** The most elements an array may have. */
    maxItems?: number;
}

/**
 * Converts source names into `PascalCase`.
 *
 * @param value Source name from the AsyncAPI contract.
 * @returns Sanitized `PascalCase` identifier.
 */
export const toPascalCase = (value: string): string =>
    value
        .replaceAll(/[^A-Za-z0-9]+/gu, ' ')
        .trim()
        .split(/\s+/u)
        .filter(Boolean)
        .map((segment) => `${segment.charAt(0).toUpperCase()}${segment.slice(1)}`)
        .join('');

/**
 * The last path segment of a `$ref` — the raw name, before any casing is applied. Shared by
 * {@link refToTypeName} (which title-cases it for a TS identifier) and the server/message lookups
 * in the generator (which need the exact key `document.servers`/`components.messages` declared
 * it under).
 *
 * @param reference AsyncAPI `$ref` value.
 * @returns The ref's final path segment, unmodified.
 */
export const lastRefSegment = (reference: string): string => reference.split('/').pop() ?? '';

/**
 * Resolves `#/components/...` refs to their generated type names.
 *
 * @param reference AsyncAPI `$ref` value.
 * @returns TypeScript type name for the referenced model.
 */
export const refToTypeName = (reference: string): string => toPascalCase(lastRefSegment(reference));

/** The keywords rendered for each `type`. */
const RENDERED_BY_TYPE: Readonly<Partial<Record<string, readonly string[]>>> = {
    string: ['pattern', 'format', 'minLength', 'maxLength'],
    number: ['minimum'],
    integer: ['minimum'],
    boolean: [],
    array: ['items', 'minItems', 'maxItems'],
    object: ['properties', 'required', 'additionalProperties']
};

/** Keywords that describe and check nothing (JSON Schema 2020-12 validation, section 9). `x-*` ones pass too. */
const ANNOTATIONS: ReadonlySet<string> = new Set(['title', 'description', 'examples']);

/** Zod's validator for each `format` the contracts use. `offset`: RFC 3339 allows `+02:00` beside `Z`. */
const STRING_FORMATS: Readonly<Partial<Record<string, string>>> = {
    email: 'z.email()',
    'date-time': 'z.iso.datetime({ offset: true })',
    date: 'z.iso.date()'
};

/**
 * The keywords {@link zodExpression} reads on this node: a `$ref`, an `enum` and a `oneOf` are
 * rendered on their own, everything else by its `type`.
 */
const renderedOn = (schema: JsonSchema): readonly string[] => {
    if (schema.$ref) return ['$ref'];
    if (schema.enum) return ['type', 'enum'];
    if (schema.oneOf) return ['type', 'oneOf', 'discriminator'];
    // `required` alone would be dropped: with no `properties` the node renders as a plain map.
    if (schema.type === 'object' && !schema.properties) return ['type', 'additionalProperties'];
    return ['type', ...(RENDERED_BY_TYPE[schema.type ?? ''] ?? [])];
};

/**
 * The keyword of an object shape that renders only in part: a typed map beside `properties`, a
 * closed object with none, or a `required` name they do not declare.
 */
const halfRendered = ({
    properties,
    additionalProperties,
    required = []
}: JsonSchema): string | undefined => {
    if (properties && typeof additionalProperties === 'object') return 'additionalProperties';
    if (!properties && additionalProperties === false) return 'additionalProperties';
    return required.some((name) => !Object.hasOwn(properties ?? {}, name)) ? 'required' : undefined;
};

/**
 * Refuses a keyword the validator would silently not check: an implementation that cannot check
 * one must refuse the schema (JSON Schema 2020-12 validation, section 7.2.2).
 *
 * @param at - the node's path, e.g. `EmailJobPayload.request.messageId`
 * @throws {Error} naming the node and the keyword
 */
const refuseUnrendered = (schema: JsonSchema, at: string): void => {
    const rendered = renderedOn(schema);
    const unread =
        Object.keys(schema).find(
            (key) => !rendered.includes(key) && !ANNOTATIONS.has(key) && !key.startsWith('x-')
        ) ?? halfRendered(schema);
    if (unread !== undefined)
        throw new Error(`[asyncapi] ${at}: the Zod emitter does not render \`${unread}\` here.`);
};

/**
 * A string node: its format's validator or a plain string, then the bounds. The pattern is compiled
 * in Unicode mode, as JSON Schema builds it, and is not anchored: each contract pattern carries its
 * own `^…$`.
 *
 * @throws {Error} on a `format` outside {@link STRING_FORMATS}
 * @throws {SyntaxError} on a `pattern` that does not compile
 */
const stringExpression = (schema: JsonSchema, at: string): string => {
    const base = schema.format === undefined ? 'z.string()' : STRING_FORMATS[schema.format];
    if (base === undefined)
        throw new Error(
            `[asyncapi] ${at}: the Zod emitter does not render \`format: ${String(schema.format)}\`.`
        );
    return [
        base,
        schema.pattern === undefined
            ? ''
            : `.regex(new RegExp(${JSON.stringify(new RegExp(schema.pattern, 'u').source)}, 'u'))`,
        schema.minLength === undefined ? '' : `.min(${String(schema.minLength)})`,
        schema.maxLength === undefined ? '' : `.max(${String(schema.maxLength)})`
    ].join('');
};

/**
 * One JSON-Schema node as a Zod expression.
 *
 * Renders every validation keyword the contracts use and throws on any other, rather than emitting
 * a permissive validator that would stop checking the day a contract grows one. An annotation
 * passes.
 *
 * @param schema - the node to render
 * @param at - the node's path, named in a refusal
 * @param depth - nesting level, for indentation
 * @param tolerant - true once we're inside a QUEUE payload's schema tree — see
 *   the generator's `queuePayloadSchemaNames`. Threaded down through every recursive call so a
 *   nested object gets the same treatment as the payload it belongs to.
 * @returns the Zod expression as source text
 * @throws When the node uses a construct this emitter does not cover.
 */
const zodExpression = (schema: JsonSchema, at: string, depth = 0, tolerant = false): string => {
    refuseUnrendered(schema, at);
    if (schema.$ref) return `${refToTypeName(schema.$ref)}Schema`;

    if (schema.enum)
        return `z.enum([${schema.enum.map((value) => JSON.stringify(value)).join(', ')}])`;

    /**
     * A union: `oneOf` with a `discriminator` becomes `z.discriminatedUnion`, which picks the member
     * by that property's value instead of trying each one — the same reading the OpenAPI side
     * (`ReauthRequest`, `Notification`) gives the keyword. Without one, a plain `z.union`. Members
     * must already be defined above (a `const` is not hoisted), so a contract lists them first.
     */
    if (schema.oneOf) {
        const members = schema.oneOf.map((member) => zodExpression(member, at, depth, tolerant));
        return schema.discriminator
            ? `z.discriminatedUnion(${JSON.stringify(schema.discriminator)}, [${members.join(', ')}])`
            : `z.union([${members.join(', ')}])`;
    }

    switch (schema.type) {
        case 'string': {
            return stringExpression(schema, at);
        }
        case 'number':
        case 'integer': {
            const base = schema.type === 'integer' ? 'z.number().int()' : 'z.number()';
            return schema.minimum === undefined ? base : `${base}.min(${String(schema.minimum)})`;
        }
        case 'boolean': {
            return 'z.boolean()';
        }
        case 'array': {
            const element = schema.items
                ? zodExpression(schema.items, `${at}[]`, depth, tolerant)
                : 'z.unknown()';
            const minimum = schema.minItems === undefined ? '' : `.min(${String(schema.minItems)})`;
            const maximum = schema.maxItems === undefined ? '' : `.max(${String(schema.maxItems)})`;
            return `z.array(${element})${minimum}${maximum}`;
        }
        case 'object': {
            /**
             * No declared properties means "any object" — `data`/`templateData`, whose whole point
             * is that the producer decides what the template prints. A typed `additionalProperties`
             * makes it a map whose every value has that type (locale → title).
             */
            if (!schema.properties) {
                const value =
                    typeof schema.additionalProperties === 'object'
                        ? zodExpression(schema.additionalProperties, `${at}{}`, depth, tolerant)
                        : 'z.unknown()';
                return `z.record(z.string(), ${value})`;
            }

            /**
             * Indented by hand: this file is in `.prettierignore`, because the freshness check
             * compares the generator's bytes to the committed ones and a second formatter would
             * make that check fail on a file nobody edited.
             */
            const pad = '    '.repeat(depth + 1);
            const required = new Set(schema.required);
            const fields = Object.entries(schema.properties)
                .map(
                    ([name, property]) =>
                        `${pad}    ${JSON.stringify(name)}: ${zodExpression(property, `${at}.${name}`, depth + 1, tolerant)}${
                            required.has(name) ? '' : '.optional()'
                        }`
                )
                .join(',\n');
            /**
             * `additionalProperties: false` becomes `.strict()` EXCEPT inside a queue payload
             * (`tolerant`), where it is left off instead — Zod's default already drops a key the
             * schema doesn't know rather than keeping it, which is the tolerant-reader behaviour
             * (Postel's law): a producer adding a field is not a reason to reject the whole message.
             * Everywhere else `.strict()` still stands, so the runtime refuses what the contract
             * forbids instead of quietly dropping it.
             */
            const strict =
                !tolerant && schema.additionalProperties === false ? `\n${pad}.strict()` : '';
            return `z\n${pad}.object({\n${fields}\n${pad}})${strict}`;
        }
        default: {
            throw new Error(
                `asyncapi Zod emitter: unsupported schema node ${JSON.stringify(schema)}`
            );
        }
    }
};

/**
 * Every `components.schemas` entry as a runtime validator.
 *
 * The generated TypeScript interfaces are a claim about the wire; these are the check. A queue
 * payload crosses a process boundary, where a type stops being a fact — see `consumeFromQueue`.
 *
 * @param schemas - the document's `components.schemas`
 * @param tolerant - payload schema names that should read tolerantly — see
 *   the generator's `queuePayloadSchemaNames`
 */
export const renderZodSchemas = (
    schemas: Record<string, JsonSchema>,
    tolerant: ReadonlySet<string>
): string[] =>
    Object.entries(schemas).map(
        ([name, schema]) =>
            `export const ${toPascalCase(name)}Schema = ${zodExpression(schema, name, 0, tolerant.has(name))};`
    );
