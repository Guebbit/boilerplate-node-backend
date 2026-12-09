/**
 * A PUT and a PATCH on the same path declare the same writable fields — the shared
 * `createUpdateController` factory only works because both bodies are the same shape apart from
 * which properties are `required`. A field added to one body and forgotten on the other is a
 * field a PUT can set but a PATCH cannot, or the reverse — invisible in either schema alone,
 * since each is independently valid YAML.
 *
 * The pairs are found by path in the bundled contract: no list to keep, so the file is the same
 * on every tier. Read from the bundle because that is the contract a client sees.
 */

import { readSpec } from '@tests/spec-walk';

/** A schema node as far as this test reads it. */
interface Schema {
    /** A local reference to another schema. */
    $ref?: string;
    /** Schemas whose properties are merged into this one. */
    allOf?: Schema[];
    /** Alternatives; a `type: null` member is the nullable marker. */
    oneOf?: (Schema & { type?: string })[];
    /** The declared properties. */
    properties?: Record<string, Schema & { readOnly?: boolean }>;
    /** What extra keys may hold; `true` or a schema. */
    additionalProperties?: boolean | Schema;
}

/** One operation's request body, by content type. */
interface Operation {
    /** The request body, when the operation takes one. */
    requestBody?: { content?: Record<string, { schema?: Schema }> };
}

/** The bundled contract, as far as this test reads it. */
interface Spec {
    /** Every path with its operations. */
    paths: Record<string, { put?: Operation; patch?: Operation }>;
}

/** The bundled contract, parsed once. */
// `readSpec` returns the bundle's own typing; this test reads only paths and schemas from it.
const spec = readSpec() as Spec;

/**
 * Follow a local `$ref` to the schema it names.
 * @param ref - e.g. `#/components/schemas/ReplaceNoteRequest`
 * @returns the schema
 * @throws {Error} when the pointer leads nowhere
 */
const resolve = (ref: string): Schema => {
    let node: unknown = spec;
    for (const key of ref.replace(/^#\//, '').split('/')) {
        node = (node as Record<string, unknown> | undefined)?.[key];
    }
    if (node === undefined) throw new Error(`unresolvable $ref ${ref}`);
    // The pointer led to a value, and the contract keeps only schemas under it.
    return node as Schema;
};

/**
 * The writable shape of a body schema, `$ref` and `allOf` followed.
 * @param schema - the body schema
 * @returns its writable property names, and what its `additionalProperties` accepts
 */
const shapeOf = (schema: Schema): { names: Set<string>; extra: string } => {
    if (schema.$ref) return shapeOf(resolve(schema.$ref));
    const parts = (schema.allOf ?? []).map((part) => shapeOf(part));
    const own = Object.entries(schema.properties ?? {})
        .filter(([, property]) => !property.readOnly)
        .map(([name]) => name);
    const names = new Set([...parts.flatMap((part) => [...part.names]), ...own]);

    return { names, extra: [...parts.map((part) => part.extra), extraOf(schema)].join('') };
};

/**
 * What a schema's `additionalProperties` accepts, as comparable text. A boolean as it is; a
 * schema by shape (its `$ref` and non-null `oneOf` member followed, then its property names), so
 * a description that differs by design between PUT and PATCH does not count.
 * @param schema - the object schema
 * @returns `''` when it declares none
 */
const extraOf = (schema: Schema): string => {
    const extra = schema.additionalProperties;
    if (extra === undefined) return '';
    if (typeof extra === 'boolean') return String(extra);
    const member = extra.oneOf?.find((option) => option.type !== 'null') ?? extra;

    return `{${[...shapeOf(member).names].toSorted().join(',')}}`;
};

/** Every path with both a PUT and a PATCH. */
const pairs = Object.entries(spec.paths).filter(([, item]) => item.put && item.patch);

describe('PUT/PATCH parity', () => {
    it('finds the notes pair — a canary against an empty sweep', () => {
        expect(pairs.map(([route]) => route)).toContain('/notes/{id}');
    });

    it.each(pairs)('%s declares the same writable fields on PUT and PATCH', (_route, item) => {
        const put = item.put?.requestBody?.content ?? {};
        const patch = item.patch?.requestBody?.content ?? {};
        // `application/merge-patch+json` is PATCH-only: the factory validates the JSON shape for both.
        const shared = Object.keys(put).filter((type) => type in patch);

        expect(shared.length).toBeGreaterThan(0);
        for (const type of shared) {
            const left = shapeOf(put[type].schema ?? {});
            const right = shapeOf(patch[type].schema ?? {});

            // A body with nothing declared would compare equal to anything.
            expect(left.names.size + left.extra.length).toBeGreaterThan(0);
            expect({ type, names: [...left.names].toSorted(), extra: left.extra }).toEqual({
                type,
                names: [...right.names].toSorted(),
                extra: right.extra
            });
        }
    });
});
