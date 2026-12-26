import {
    renderZodSchemas,
    type JsonSchema
} from '../../../../scripts/contracts/asyncapi-zod-emitter';

/** A schema that may also carry what {@link JsonSchema} does not declare: an annotation, or a keyword to refuse. */
type ProbeSchema = JsonSchema & Record<string, unknown>;

/** The validator source for one schema named `Probe`. */
const render = (schema: ProbeSchema, tolerant: ReadonlySet<string> = new Set()): string =>
    renderZodSchemas({ Probe: schema }, tolerant).join('\n');

/** The whole line the generator writes for an expression. */
const declared = (expression: string): string => `export const ProbeSchema = ${expression};`;

describe('renderZodSchemas', () => {
    it.each<[string, ProbeSchema, string]>([
        ['a string', { type: 'string' }, 'z.string()'],
        [
            'a pattern',
            { type: 'string', pattern: String.raw`^\d+$` },
            String.raw`z.string().regex(new RegExp("^\\d+$", 'u'))`
        ],
        [
            'minLength with maxLength',
            { type: 'string', minLength: 2, maxLength: 5 },
            'z.string().min(2).max(5)'
        ],
        ['format: email', { type: 'string', format: 'email' }, 'z.email()'],
        [
            'format: date-time',
            { type: 'string', format: 'date-time' },
            'z.iso.datetime({ offset: true })'
        ],
        ['format: date', { type: 'string', format: 'date' }, 'z.iso.date()'],
        ['an integer with a minimum', { type: 'integer', minimum: 1 }, 'z.number().int().min(1)'],
        ['a number with a minimum of 0', { type: 'number', minimum: 0 }, 'z.number().min(0)'],
        [
            'an array with minItems',
            { type: 'array', items: { type: 'string' }, minItems: 1 },
            'z.array(z.string()).min(1)'
        ],
        [
            'an array with minItems and maxItems',
            { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 3 },
            'z.array(z.string()).min(1).max(3)'
        ],
        ['an enum', { type: 'string', enum: ['a', 'b'] }, 'z.enum(["a", "b"])'],
        ['a $ref', { $ref: '#/components/schemas/Other' }, 'OtherSchema'],
        [
            'a oneOf with a discriminator',
            {
                oneOf: [{ $ref: '#/components/schemas/A' }, { $ref: '#/components/schemas/B' }],
                discriminator: 'kind'
            },
            'z.discriminatedUnion("kind", [ASchema, BSchema])'
        ],
        [
            'a oneOf without a discriminator',
            { oneOf: [{ $ref: '#/components/schemas/A' }, { $ref: '#/components/schemas/B' }] },
            'z.union([ASchema, BSchema])'
        ],
        [
            'an object with a required and an optional field',
            {
                type: 'object',
                required: ['id'],
                properties: { id: { type: 'string' }, note: { type: 'string' } }
            },
            'z\n    .object({\n        "id": z.string(),\n        "note": z.string().optional()\n    })'
        ]
    ])('renders %s', (_case, schema, expression) => {
        expect(render(schema)).toBe(declared(expression));
    });

    it('lets annotations pass: title, description, examples and x- keys', () => {
        const annotated = {
            type: 'string',
            title: 'Name',
            description: 'What it is called.',
            examples: ['Ada'],
            'x-openapi-schema': 'Name'
        };

        expect(render(annotated)).toBe(declared('z.string()'));
    });

    it.each<[string, ProbeSchema]>([
        ['maximum', { type: 'integer', maximum: 5 }],
        ['minimum', { type: 'string', minimum: 1 }],
        ['format: uuid', { type: 'string', format: 'uuid' }],
        ['required', { type: 'object', required: ['a'] }],
        ['allOf', { allOf: [] }],
        [
            'additionalProperties',
            {
                type: 'object',
                properties: { a: { type: 'string' } },
                additionalProperties: { type: 'string' }
            }
        ],
        ['required', { type: 'object', properties: { a: { type: 'string' } }, required: ['b'] }],
        ['additionalProperties', { type: 'object', additionalProperties: false }]
    ])('refuses %s, naming the node', (keyword, schema) => {
        expect(() => render({ type: 'object', properties: { size: schema } })).toThrow(
            `Probe.size: the Zod emitter does not render \`${keyword}\``
        );
    });

    it('names a node reached through a list and a map', () => {
        const nested: ProbeSchema = {
            type: 'array',
            items: { type: 'object', additionalProperties: { type: 'string', minimum: 1 } }
        };

        expect(() => render(nested)).toThrow('Probe[]{}: ');
    });

    it('refuses a pattern that is not a Unicode-mode regular expression', () => {
        expect(() => render({ type: 'string', pattern: '(' })).toThrow(SyntaxError);
    });

    it('reads a queue payload tolerantly, a REST-side one strictly', () => {
        const closed: ProbeSchema = {
            type: 'object',
            properties: { a: { type: 'string' } },
            additionalProperties: false
        };

        expect(render(closed, new Set(['Probe']))).not.toContain('.strict()');
        expect(render(closed)).toContain('.strict()');
    });
});
