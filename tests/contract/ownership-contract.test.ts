/**
 * @module
 * Ownership sweep, core half: another customer's id, in the URL or in the body, answers
 * exactly like an id that does not exist (the IDOR row).
 *
 * Holds three things:
 *   completeness   every customer-reachable path, body and query id is in exactly one list of
 *                  `owned-ids.ts`, and every list entry is still derived. Whole app, derived
 *                  from the mounted routes and `openapi.yaml`, never written down. The same
 *                  holds for every customer read with no id (a list), both ways.
 *   the sweep      the core family: login sessions and personal tokens.
 *   the lists      the core lists (sessions, OAuth links, personal tokens) and the one core write with no id.
 *
 * Differs from `authorization-contract.test.ts`, which sweeps PERMISSIONS (does this role reach
 * this route). This file sweeps OWNERSHIP: a role that does reach it, aimed at someone else's row.
 *
 * @see docs/understand/defences/authorization.md#object-level-whose-row-is-it
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs, authenticateAsRole } from '@tests/http';
import { everyMountedRoute } from '@tests/contract-routes';
import { identityGuardIndex } from '@tests/routes';
import { holds } from '@kernel/ability';
import { callerAs } from '@tests/callers';
import { isDeployed } from '@tests/paths';
import { readSpec } from '@tests/spec-walk';
import type { SchemaNode } from '@tests/spec-walk';
import { MISSING_ID } from '@tests/ids';
import {
    FAMILIES,
    LIST_FAMILIES,
    NOT_AN_ID_BY_NAME,
    OWNED_LIST,
    OWNED_PATH,
    OWNED_WRITE
} from '@tests/owned-ids';
import type { OwnedId } from '@tests/owned-ids';
import { judgeList, judgeWrite, reader, world } from '@tests/list-sweep';
import type { ListCase, WriteCase } from '@tests/list-sweep';
import { userRepository } from '@modules/users/tests/factories';
import { auditLogRepository } from '@modules/audit-logs/repository';
import { personalTokenFor } from '@modules/personal-tokens/tests/factories';
import { randomUUID } from 'node:crypto';
import { judge } from '@tests/ownership-sweep';
import type { OwnedCase, Verb } from '@tests/ownership-sweep';

setupTestDb();

/** The one reusable type in the contract that means "a row someone owns". */
const ID_REF = '#/components/schemas/Id';

/** One request property found in the contract. */
interface Found {
    /** The request property's name. */
    field: string;
    /** Whether it is declared by reference to the shared `Id` schema. */
    typedId: boolean;
}

/** Follows a `$ref` into `components.schemas`; a node without one is returned as is. */
const follow = (node: SchemaNode): SchemaNode =>
    node.$ref === undefined
        ? node
        : (readSpec().components?.schemas?.[node.$ref.split('/').pop() ?? ''] ?? {});

/**
 * Every property under a schema, with whether it is typed `Id`. Walks the raw bundle because the
 * resolved walk in `spec-walk.ts` loses the `$ref` name this match is made on. `trail` stops a
 * schema that contains itself.
 */
const propertiesOf = (node: SchemaNode, prefix: string, trail: readonly string[] = []): Found[] => {
    if (node.$ref === ID_REF) return [{ field: prefix, typedId: true }];
    if (node.$ref !== undefined && trail.includes(node.$ref)) return [];
    const next = node.$ref === undefined ? trail : [...trail, node.$ref];
    const own = follow(node);
    const members = [...(own.allOf ?? []), ...(own.oneOf ?? []), ...(own.anyOf ?? [])];
    return [
        ...members.flatMap((member) => propertiesOf(member, prefix, next)),
        ...(own.items ? propertiesOf(own.items, `${prefix}[]`, next) : []),
        ...Object.entries(own.properties ?? {}).flatMap(([name, child]) =>
            propertiesOf(child, prefix === '' ? name : `${prefix}.${name}`, next)
        ),
        // A scalar property that is not an `Id`: kept so the tripwire can read its name.
        ...(prefix !== '' &&
        own.properties === undefined &&
        own.items === undefined &&
        members.length === 0
            ? [{ field: prefix, typedId: false }]
            : [])
    ];
};

/** What the contract declares for one operation's request: body properties and query parameters. */
const requestProperties = (path: string, method: string): Found[] => {
    const operation = readSpec().paths[path]?.[method.toLowerCase()] as
        | {
              requestBody?: { content?: Record<string, { schema?: SchemaNode }> };
              parameters?: { $ref?: string; name?: string; in?: string; schema?: SchemaNode }[];
          }
        | undefined;
    const body = Object.values(operation?.requestBody?.content ?? {}).flatMap((media) =>
        media.schema ? propertiesOf(media.schema, '') : []
    );
    const query = (operation?.parameters ?? [])
        .map((parameter) =>
            parameter.$ref === undefined
                ? parameter
                : readSpec().components?.parameters?.[parameter.$ref.split('/').pop() ?? '']
        )
        .filter((parameter) => parameter?.in === 'query' && parameter.schema !== undefined)
        .flatMap((parameter) => propertiesOf(parameter?.schema ?? {}, parameter?.name ?? ''));
    return [...body, ...query];
};

/** `/users/` is how a module mounts its root; the contract and the keys write `/users`. */
const withoutTrailingSlash = (path: string): string => path.replace(/(.)\/$/, '$1');

/** The routes a customer can call: an identity guard, and every permission one a customer holds. */
const customerRoutes = everyMountedRoute().filter(
    (route) =>
        identityGuardIndex(route.guards) >= 0 &&
        route.permissions.every((ask) => holds(callerAs('customer'), ask.action, ask.subject))
);

/** Every key the contract and the mounted routes derive, and every `*Id` property that is not an `Id`. */
const derive = () => {
    const keys: string[] = [];
    const untyped: string[] = [];
    for (const route of customerRoutes) {
        const path = withoutTrailingSlash(route.path);
        if (path.includes(':')) keys.push(`${route.method} ${path}`);
        const specPath = path.replaceAll(/:(\w+)/g, '{$1}');
        for (const found of requestProperties(specPath, route.method)) {
            if (found.typedId) keys.push(`${route.method} ${path}#${found.field}`);
            else if (found.field.endsWith('Id')) untyped.push(found.field.split('.').pop() ?? '');
        }
    }
    return { keys: [...new Set(keys)], untyped: [...new Set(untyped)] };
};

/** The list entries of the modules this checkout still has. */
const deployed = (entries: readonly OwnedId[]): string[] =>
    entries.filter(({ module }) => isDeployed(module)).map(({ key }) => key);

describe('every id a customer can send is classified (derived from the routes and the contract)', () => {
    const derived = derive();
    const listed = Object.values(FAMILIES).flatMap((entries) => deployed(entries));

    it('has no id that sits in no list', () => {
        expect(derived.keys.filter((key) => !listed.includes(key))).toEqual([]);
    });

    it('has no list entry the routes and the contract no longer derive', () => {
        expect(listed.filter((key) => !derived.keys.includes(key))).toEqual([]);
    });

    it('lists no id twice, across or within a family', () => {
        expect(listed.filter((key, index) => listed.indexOf(key) !== index)).toEqual([]);
    });

    it('has no request property named like an id that is not typed Id, unless it is not one', () => {
        expect(derived.untyped.filter((name) => !NOT_AN_ID_BY_NAME.includes(name))).toEqual([]);
    });
});

/** The route key of a mounted route: its method, and its path without the trailing slash. */
const keyOf = (route: { method: string; path: string }): string =>
    `${route.method} ${withoutTrailingSlash(route.path)}`;

/**
 * Customer reads with no id in the path, and `…/search`: what a customer is shown a list of. The
 * stream is one too, though it authenticates by cookie, a guard the identity sweeps do not know.
 */
const customerLists = everyMountedRoute()
    .filter(
        (route) =>
            (identityGuardIndex(route.guards) >= 0 ||
                route.guards.some((guard) => guard.startsWith('requireSessionViaCookie'))) &&
            route.permissions.every((ask) => holds(callerAs('customer'), ask.action, ask.subject))
    )
    .filter(
        (route) =>
            !route.path.includes(':') &&
            (route.method === 'GET' ||
                (route.method === 'POST' && withoutTrailingSlash(route.path).endsWith('/search')))
    )
    .map((route) => keyOf(route));

describe('every list a customer reads is classified (derived from the routes)', () => {
    const derivedLists = [...new Set(customerLists)];
    const registered = Object.values(LIST_FAMILIES).flatMap((entries) => deployed(entries));

    it('finds the lists (the check is not vacuous)', () => {
        expect(derivedLists).toContain('GET /account/sessions');
    });

    it('has no customer read with no path id that sits in no family', () => {
        expect(
            derivedLists
                .filter((key) => !registered.includes(key))
                .map(
                    (key) =>
                        `${key} is a customer read with no path id: add it to OWNED_LIST (with a case) or NOT_A_LIST (with a reason)`
                )
        ).toEqual([]);
    });

    it('has no list entry the routes no longer derive', () => {
        expect(registered.filter((key) => !derivedLists.includes(key))).toEqual([]);
    });

    it('lists no read twice, across or within a family', () => {
        expect(registered.filter((key, index) => registered.indexOf(key) !== index)).toEqual([]);
    });

    it('names a write only while it is still mounted', () => {
        const mounted = new Set(customerRoutes.map((route) => keyOf(route)));
        expect(deployed(OWNED_WRITE).filter((key) => !mounted.has(key))).toEqual([]);
    });
});

/** A's login session and personal token, built the way a client would. */
const seedCore = async () => {
    const victim = await authenticateAs('user');
    const token = await personalTokenFor(victim.user.id, ['read:Locale']);
    const sessions = await api().get('/account/sessions').set('Authorization', victim.bearer);
    const attacker = await authenticateAsRole('customer');
    return {
        victim,
        attacker,
        sessionId: String(sessions.body.sessions[0].id),
        tokenId: token.id
    };
};

/** The cases of the core families, one per `OWNED_PATH` entry of `account`. */
const coreCases = (world: Awaited<ReturnType<typeof seedCore>>): OwnedCase[] => {
    const { attacker, sessionId, tokenId } = world;
    /** A path case: `key`'s method and `template`, aimed at `victimId` or at nothing. */
    const at = (key: string, template: string, victimId: string, body?: object): OwnedCase => ({
        key,
        answer: { status: 404 },
        aim: (foreign) => ({
            method: key.split(' ', 1)[0] as Verb, // the key's first word is always one of the verbs
            path: template.replace(/:\w+/, () => (foreign ? victimId : MISSING_ID)),
            bearer: attacker.bearer,
            body
        })
    });
    return [
        at('GET /account/sessions/:sessionId', '/account/sessions/:sessionId', sessionId),
        at('DELETE /account/sessions/:sessionId', '/account/sessions/:sessionId', sessionId),
        at('GET /account/personal-tokens/:id', '/account/personal-tokens/:id', tokenId),
        at('DELETE /account/personal-tokens/:id', '/account/personal-tokens/:id', tokenId)
    ];
};

describe('another customer’s login session or personal token answers like a missing one', () => {
    it('refuses the path id, and leaves the victim’s rows as they were', async () => {
        const world = await seedCore();
        const cases = coreCases(world);
        const { bearer } = world.victim;
        const watch = () =>
            Promise.all([
                api().get('/account/sessions').set('Authorization', bearer),
                api().get('/account/personal-tokens').set('Authorization', bearer)
            ]).then(([sessions, tokens]) => ({
                // `lastUsedAt` moves with the victim's own reads, so only the handles are compared.
                sessions: (sessions.body.sessions as { id: string }[]).map((one) => one.id),
                tokens: (tokens.body.items as { id: string; status: string }[]).map(
                    (one) => `${one.id} ${one.status}`
                )
            }));

        expect(cases.map((one) => one.key).toSorted()).toEqual(
            deployed(
                OWNED_PATH.filter(({ module }) => ['account', 'personal-tokens'].includes(module))
            ).toSorted()
        );
        const problems: string[] = [];
        for (const one of cases) problems.push(...(await judge(one, watch)));

        expect(problems).toEqual([]);
    });
});

/** The core lists: the sessions of an account, the sign-in providers linked to it, and who opened its data. */
const coreListCases: ListCase[] = [
    {
        key: 'GET /account/sessions',
        seed: world('sessionId'),
        read: reader('GET', '/account/sessions'),
        rows: (body) => body.sessions as unknown[]
    },
    {
        key: 'GET /account/oauth/links',
        // The provider name is what the answer shows, so it is the marker.
        seed: (owner) => {
            const provider = `provider-${randomUUID()}`;
            return userRepository
                .linkOAuthAccount(String(owner._id), {
                    provider,
                    providerId: randomUUID(),
                    connectedAt: new Date()
                })
                .then(() => provider);
        },
        read: reader('GET', '/account/oauth/links'),
        rows: (body) => body.links as unknown[]
    },
    {
        key: 'GET /account/consultations',
        // `admin.user.viewed` is a staff read of a person's record; the record id is the marker.
        seed: (owner) => {
            const marker = randomUUID();
            return auditLogRepository
                .create({
                    actorUserId: randomUUID(),
                    actorRole: 'admin',
                    actorScope: 'tenant',
                    action: 'admin.user.viewed',
                    outcome: 'success',
                    level: 'info',
                    timestamp: new Date(),
                    targetType: 'user',
                    targetId: marker,
                    subjectId: String(owner._id)
                })
                .then(() => marker);
        },
        read: reader('GET', '/account/consultations'),
        paged: true,
        rows: (body) => body.items as unknown[]
    },
    {
        key: 'GET /account/personal-tokens',
        // The token's public prefix is shown in the list, so it is the marker.
        seed: (owner) =>
            personalTokenFor(String(owner._id), ['read:Locale']).then(
                (token) => token.publicPrefix
            ),
        read: reader('GET', '/account/personal-tokens'),
        paged: true,
        rows: (body) => body.items as unknown[]
    }
];

/** The core write with no id: revoking all of one's own sessions. */
const coreWriteCases: WriteCase[] = [
    {
        key: 'DELETE /account/sessions',
        seed: world('sessionId'),
        act: (bearer) =>
            Promise.resolve(api().delete('/account/sessions').set('Authorization', bearer)),
        watch: (bearer) =>
            api()
                .get('/account/sessions')
                .set('Authorization', bearer)
                // `lastUsedAt` moves with the owner's own reads, so only the handles are compared.
                .then((sessions) =>
                    (sessions.body.sessions as { id: string }[]).map((one) => one.id)
                )
    }
];

describe('another customer’s rows never show in a list, or move under a write', () => {
    it('keeps B’s sessions, sign-in providers, consultations and personal tokens out of A’s lists', async () => {
        const own = await authenticateAs('user');
        const other = await authenticateAsRole('customer');
        expect(coreListCases.map((one) => one.key).toSorted()).toEqual(
            deployed(
                OWNED_LIST.filter(({ module }) =>
                    ['account', 'audit-logs', 'personal-tokens'].includes(module)
                )
            ).toSorted()
        );
        const problems: string[] = [];
        for (const one of coreListCases) problems.push(...(await judgeList(one, own, other)));

        expect(problems).toEqual([]);
    });

    it('leaves B’s sessions as they were when A revokes all of A’s', async () => {
        const own = await authenticateAs('user');
        const other = await authenticateAsRole('customer');
        expect(coreWriteCases.map((one) => one.key).toSorted()).toEqual(
            deployed(OWNED_WRITE.filter(({ module }) => module === 'account')).toSorted()
        );
        const problems: string[] = [];
        for (const one of coreWriteCases) problems.push(...(await judgeWrite(one, own, other)));

        expect(problems).toEqual([]);
    });
});
