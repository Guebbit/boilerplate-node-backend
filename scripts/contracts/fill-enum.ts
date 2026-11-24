/**
 * @module
 * An `enum` a fragment declares by NAME and the bundler fills from a list that lives elsewhere.
 *
 * Use it when the allowed values are already written down somewhere a contract file cannot
 * `$ref` into: the webhook events are the channel names of every module's `asyncapi.webhooks.yaml`,
 * and copying them into `webhooks/openapi.yaml` would drift the day a module adds one.
 *
 * Mark the schema, never write the values:
 *
 * ```yaml
 * WebhookEventFilter:
 *     type: string
 *     x-enum-from: webhook-events   # a key of the sources the bundler passes in
 *     x-enum-also: ['*']            # optional: values appended after the source's own
 * ```
 *
 * With a hand-written `enum` beside it the marker means APPEND: the written values stay and the
 * source's follow. That is how a module extends another module's open enum (`openapi.<owner>.yaml`'s
 * `x-extends`, see `./openapi-extensions`); a source nobody supplies (the extending module is
 * gone) then appends nothing.
 *
 * An open set with no written values and no extender is dropped, with its parameters (`AuditFlag`).
 *
 * Runs on the bundled document, like the other post-bundle steps in `./openapi-bundle`. A new
 * source is one more entry in the object `openapi-bundle.ts` hands to {@link withFilledEnums};
 * a new use of an existing one is two lines in a fragment. Nothing here knows any source by name.
 *
 * @see docs/build/contract-fragmentation.md#where-the-rest-went
 * @see docs/build/contract-fragmentation-other-bundles.md#extending-another-modules-contract
 */

import { HTTP_METHODS, type OpenApiDocument } from './openapi-document';

/** The lists the bundler can fill from, by the name a fragment's `x-enum-from` gives. */
export type EnumSources = Readonly<Record<string, readonly string[]>>;

/** A schema node carrying the placeholder, as far as this step reads and writes it. */
interface Placeholder {
    /** Names the source whose values fill the enum; consumed by this step. */
    'x-enum-from'?: unknown;
    /** Extra values appended to the filled enum. */
    'x-enum-also'?: unknown;
    /** The enum this step writes. */
    enum?: unknown;
}

/** Narrows the optional appended values to a list of strings. */
const isStringList = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every((item) => typeof item === 'string');

/**
 * Whether `name` is the own name of the whole component schema at `where`: an inline enum
 * (`…/Foo/properties/kind`) has no schema name of its own, so it never qualifies.
 */
const isOwnName = (name: unknown, where: string): boolean =>
    /^#\/components\/schemas\/[^/]+$/.test(where) && name === where.split('/').at(-1);

/**
 * The enum one placeholder asks for.
 *
 * @param node - the schema node carrying `x-enum-from`
 * @param sources - every list the bundler can fill from
 * @param where - the node's location, for the error message
 * @returns the values, or an empty list for an open set nobody supplied (see the module comment)
 * @throws Error if the source is unknown (with no written enum, and not this schema's own name), a
 *   named source is empty with no written enum to fall back on, a list is malformed, or a value
 *   appears twice
 */
const enumFor = (node: Placeholder, sources: EnumSources, where: string): string[] => {
    const name = node['x-enum-from'];
    const written = node.enum;
    if (written !== undefined && !isStringList(written))
        throw new Error(`[openapi] ${where}: a hand-written enum must be a list of strings.`);
    const known = typeof name === 'string' && Object.hasOwn(sources, name);
    if (!known && written === undefined && isOwnName(name, where)) return [];
    if (!known && written === undefined)
        throw new Error(
            `[openapi] ${where}: x-enum-from names no known source (${String(name)}); known: ${Object.keys(sources).join(', ')}.`
        );
    /**
     * Written values make the marker mean "append what extenders supply". An unknown source is then
     * only legitimate as a whole component schema's own name, with no extender; anything else
     * (a typo, or an inline property that merely shares the name) is refused.
     */
    if (!known && written !== undefined && !isOwnName(name, where))
        throw new Error(
            `[openapi] ${where}: x-enum-from names no known source (${String(name)}) and is not this schema's own name.`
        );
    const also = node['x-enum-also'] ?? [];
    if (!isStringList(also))
        throw new Error(`[openapi] ${where}: x-enum-also must be a list of strings.`);

    const own = known ? sources[name] : [];
    if (own.length === 0 && written === undefined)
        throw new Error(
            `[openapi] ${where}: the source ${String(name)} is empty, so its enum would be too.`
        );
    const values = [...(written ?? []), ...own, ...also];
    if (new Set(values).size !== values.length)
        throw new Error(
            `[openapi] ${where}: ${String(name)} and the values beside it name the same value twice.`
        );
    return values;
};

/**
 * Fill every placeholder in `value`, in place, depth first.
 *
 * @param value - any parsed YAML node
 * @param sources - every list the bundler can fill from
 * @param where - the node's JSON-pointer-ish location
 * @param emptied - collects the names of the component schemas that ended with no values
 */
const fillIn = (value: unknown, sources: EnumSources, where: string, emptied: string[]): void => {
    if (typeof value !== 'object' || value === null) return;

    if (!Array.isArray(value) && 'x-enum-from' in value) {
        // The `'x-enum-from' in value` check above is what marks a node as a placeholder.
        const node = value as Placeholder;
        const values = enumFor(node, sources, where);
        if (values.length === 0) emptied.push(where.split('/').at(-1) ?? where);
        node.enum = values;
        // Instructions to this step, not part of the published contract.
        delete node['x-enum-from'];
        delete node['x-enum-also'];
    }

    for (const [key, child] of Object.entries(value))
        fillIn(child, sources, `${where}/${key}`, emptied);
};

/** Whether anything under `node` is a `$ref` to `ref`. */
const refersTo = (node: unknown, ref: string): boolean =>
    typeof node === 'object' &&
    node !== null &&
    Object.entries(node).some(([key, child]) =>
        key === '$ref' && child === ref ? true : refersTo(child, ref)
    );

/**
 * Removes an emptied open set: the schema, and each parameter that is only a `$ref` to it.
 *
 * @throws Error if anything else still refers to the schema
 */
const dropEmptied = (document_: OpenApiDocument, name: string): void => {
    const ref = `#/components/schemas/${name}`;
    for (const pathItem of Object.values(document_.paths ?? {})) {
        if (!pathItem) continue;
        const holders = [pathItem, ...HTTP_METHODS.map((method) => pathItem[method])];
        for (const holder of holders)
            if (holder?.parameters)
                holder.parameters = holder.parameters.filter(
                    (parameter) => !('schema' in parameter && refersTo(parameter.schema, ref))
                );
    }
    // The schema's own entry is not a reference to itself; everything else still pointing at it is.
    delete document_.components?.schemas?.[name];
    if (refersTo(document_, ref))
        throw new Error(
            `[openapi] ${name} has no values (no module extends it), but something other than a parameter refers to it, so it cannot be dropped.`
        );
};

/**
 * Fill every `x-enum-from` schema in the document with its source's values.
 *
 * @param document_ - the bundled OpenAPI document
 * @param sources - every list the bundler can fill from, by name
 * @throws Error if a placeholder names an unknown or empty source, or its written `enum` is
 *   malformed or repeats a value
 */
export const withFilledEnums = (document_: OpenApiDocument, sources: EnumSources): void => {
    const emptied: string[] = [];
    fillIn(document_, sources, '#', emptied);
    for (const name of emptied) dropEmptied(document_, name);
};
