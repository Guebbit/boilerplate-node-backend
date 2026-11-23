/**
 * @module
 * What the two ETag-on-every-answer suites share: the shape of a door, the edit each resource
 * accepts, the write helper, and the census of which writes the contract holds to carry a tag.
 *
 * `tests/contract/etag-on-every-answer.test.ts` holds the shop's doors (products, orders);
 * `tests/contract/etag-on-every-answer-core.test.ts` holds the core's and survives a strip of the
 * shop modules.
 */
import { declaredResponseHeaders, readSpec, listOperations } from '@tests/spec-walk';
import { api } from '@tests/http';
import { readAllModuleDescriptors } from '../../scripts/docs/module-descriptor';
import { MODULES_ROOT } from '../../scripts/modules-on-disk';

/** What a write answered, and who may follow it up. */
export interface Answered {
    /** The write's own answer. */
    answer: { status: number; headers: Record<string, string> };
    /** The resource the answer's tag belongs to. */
    resource: string;
    /** The bearer that wrote it, which can also edit what it named. */
    bearer: string;
    /** A PATCH body the resource accepts, to put the tag to the test. */
    edit: Record<string, unknown>;
}

/** One write: how to make it, and the resource family whose edit proves the tag. */
export interface Door {
    /** The write's title in the test name. */
    name: string;
    /** Performs the write and returns what came back. */
    run: () => Promise<Answered>;
}

/** An admin edit of a user (`username`), of a product (`tags`), of an order or example. */
export const EDITS = {
    user: { username: 'afterwards' },
    product: { tags: ['afterwards'] },
    order: { email: 'afterwards@example.com' },
    example: { title: 'Afterwards' },
    subscription: { description: 'afterwards' },
    language: { nativeName: 'Afterwards' },
    account: { username: 'afterwards' }
} as const;

/** Posts `path` as `bearer`, with an optional body. */
export const post = (path: string, bearer: string, body?: Record<string, unknown>) =>
    // No body at all for an action: it takes none, and a JSON content type would be refused with 415.
    api().post(path).set('Authorization', bearer).send(body);

/**
 * Schemas that restate a versioned resource's fields flat instead of `$ref`-ing it, so the walk
 * cannot see the likeness: the answer's schema, and the versioned schema it is a copy of.
 */
const FLAT_COPIES: Record<string, string> = {
    // A subscription plus the one-time secret (flat: `allOf` of two closed objects fails ajv).
    WebhookSubscriptionCreated: 'WebhookSubscription',
    // The PUT/PATCH answer; the read adds the abilities and the idle clock.
    Account: 'AccountView'
};

/** Writes that answer a versioned resource and are untagged on purpose, with the reason. */
const EXEMPT: Record<string, string> = {
    signup: 'answers an account nobody can edit yet, and may answer a refused address the same way'
};

/** The schema name a 2xx answer's JSON body refers to, if it refers to one. */
const bodySchemaName = (response: unknown): string | undefined =>
    // Narrowing a parsed YAML node the compiler cannot see into: only `$ref` is read from it.
    (response as { content?: Record<string, { schema?: { $ref?: string } }> }).content?.[
        'application/json'
    ]?.schema?.$ref
        ?.split('/')
        .pop();

/** The first 2xx status an operation declares. */
const successStatus = (responses: Record<string, unknown>): string | undefined =>
    Object.keys(responses).find((status) => status.startsWith('2'));

/**
 * Whether a path reads one resource whose writes take `If-Match`: it ends in a path parameter or
 * is the caller's own account, and its PUT or PATCH declares the header. A list or a dictionary
 * also sends an `ETag`, and so does an address, but neither is edited under a tag.
 */
const isVersionedRead = (route: string): boolean => {
    const item = readSpec().paths[route];
    const takesIfMatch = ['put', 'patch'].some((method) =>
        JSON.stringify(item[method] ?? {}).includes('#/components/parameters/IfMatchHeader')
    );
    return (/\/\{\w+\}$/.test(route) || route === '/account') && takesIfMatch;
};

/** Every operation with the schema its 2xx body names, from the bundled contract. */
const answers = () => {
    const spec = readSpec();
    const headers = declaredResponseHeaders(spec);
    const operations = listOperations(spec);
    return operations.flatMap(({ path: route, method, operationId }) => {
        const operation = spec.paths[route][method] as { responses: Record<string, unknown> };
        const status = successStatus(operation.responses);
        const schema = status ? bodySchemaName(operation.responses[status]) : undefined;
        return operationId && status && schema
            ? [{ route, operationId, method, schema, sent: headers[operationId][status] }]
            : [];
    });
};

/**
 * The module an operation belongs to, from its `x-module` extension.
 * @param operation - a parsed operation node, narrowed here because the walk types it `unknown`
 */
const moduleOf = (operation: unknown): string =>
    // Parsed YAML: the bundler writes `x-module` on every operation (checked by the contract bundles test).
    String((operation as { 'x-module'?: string })['x-module']);

/**
 * The versioned resources and the writes the contract holds to a tag, for the modules of one side
 * of the shop line: `shop` is the `group: shop` modules, `core` is every other one installed.
 */
export const taggedWrites = (side: 'core' | 'shop') => {
    const groups = Object.fromEntries(
        Object.entries(readAllModuleDescriptors(MODULES_ROOT)).map(([name, descriptor]) => [
            name,
            descriptor.group
        ])
    );
    const spec = readSpec();
    const walked = answers();
    // A versioned schema is one a GET hands out with an ETag.
    const versioned = new Set(
        walked
            .filter(
                ({ method, sent, route }) =>
                    method === 'get' && sent.includes('etag') && isVersionedRead(route)
            )
            .map(({ schema }) => schema)
    );
    const isVersioned = (schema: string) =>
        versioned.has(schema) || versioned.has(FLAT_COPIES[schema]);
    const writes = walked.filter(
        // A PUT answer never carries a validator (RFC 9110 §9.3.4), and a delete is not tagged.
        ({ method, schema, operationId, route }) =>
            !['get', 'put', 'delete'].includes(method) &&
            isVersioned(schema) &&
            !(operationId in EXEMPT) &&
            // `x-module` names the module that owns the operation; its group says which side it is on.
            (groups[moduleOf(spec.paths[route][method])] === 'shop') === (side === 'shop')
    );
    return { versioned, writes };
};
