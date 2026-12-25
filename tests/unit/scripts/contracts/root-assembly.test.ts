import { parse as parseYaml } from 'yaml';
import {
    assembleRoot,
    pathRefFor,
    type ModuleFragment
} from '../../../../scripts/contracts/root-assembly';

/** A root shaped like the real one: a system path with a comment, a tag list, no module path. */
const ROOT = `openapi: 3.1.0
tags:
    - name: Alpha
      description: keeps its description
x-tagGroups:
    - name: Core
      tags:
          - Alpha
paths:
    # ---------- system ----------
    /:
        get:
            summary: the shell
`;

/** A first module fragment. */
const alpha: ModuleFragment = {
    section: 'alpha',
    paths: ['/alpha', '/alpha/{id}'],
    tags: ['Alpha']
};

/** A second module fragment. */
const widgets: ModuleFragment = {
    section: 'widgets',
    paths: ['/widgets', '/widgets/{id}'],
    tags: ['Widgets']
};

/** The assembled root, parsed. */
const assembled = (fragments: ModuleFragment[]) =>
    parseYaml(assembleRoot(ROOT, fragments)) as {
        tags: { name: string; description?: string }[];
        paths: Record<string, Record<string, unknown>>;
        'x-tagGroups': { name: string; tags: string[] }[];
    };

/** The tag groups the assembled root declares for the fragments. */
const groupsOf = (fragments: ModuleFragment[]) =>
    assembled(fragments)['x-tagGroups'].map(({ name, tags }) => [name, tags]);

describe('assembleRoot', () => {
    it("appends the paths and tags of every module after the root's own, in the order given", () => {
        const { paths, tags } = assembled([alpha, widgets]);

        expect(Object.keys(paths)).toEqual([
            '/',
            '/alpha',
            '/alpha/{id}',
            '/widgets',
            '/widgets/{id}'
        ]);
        expect(paths['/widgets']).toEqual({ $ref: pathRefFor('widgets', '/widgets') });
        expect(tags.map(({ name }) => name)).toEqual(['Alpha', 'Widgets']);
    });

    it('refuses a path two modules both claim, naming both', () => {
        const rival: ModuleFragment = { section: 'rival', paths: ['/alpha'], tags: [] };

        expect(() => assembleRoot(ROOT, [alpha, rival])).toThrow(
            /\/alpha is claimed by module alpha and by module rival/
        );
    });

    it('refuses a path a module claims that the root already owns', () => {
        const shadow: ModuleFragment = { section: 'shadow', paths: ['/'], tags: [] };

        expect(() => assembleRoot(ROOT, [shadow])).toThrow(
            /path \/ is claimed by the root and by module shadow/
        );
    });

    it('keeps what the root declares itself, and a tag it already describes', () => {
        const { paths, tags } = assembled([alpha, widgets]);

        expect(paths['/']).toEqual({ get: { summary: 'the shell' } });
        expect(tags[0]).toEqual({ name: 'Alpha', description: 'keeps its description' });
    });

    it('keeps the comments of the root', () => {
        expect(assembleRoot(ROOT, [alpha])).toContain('# ---------- system ----------');
    });

    it('escapes a path the way a JSON pointer does', () => {
        expect(pathRefFor('a', '/x~y/{id}')).toBe(
            '../../src/modules/a/openapi.yaml#/paths/~1x~0y~1{id}'
        );
    });

    it("merges a module's security schemes into the root", () => {
        const signIn: ModuleFragment = {
            section: 'widgets',
            paths: [],
            tags: [],
            securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'c' } }
        };
        const document = parseYaml(assembleRoot(ROOT, [signIn])) as {
            components: { securitySchemes: Record<string, unknown> };
        };

        expect(document.components.securitySchemes).toEqual({
            cookieAuth: { type: 'apiKey', in: 'cookie', name: 'c' }
        });
    });

    it('refuses a scheme declared twice', () => {
        const scheme = { keyAuth: { type: 'http', scheme: 'bearer' } };
        const first: ModuleFragment = {
            section: 'alpha',
            paths: [],
            tags: [],
            securitySchemes: scheme
        };

        expect(() => assembleRoot(ROOT, [first, { ...first, section: 'rival' }])).toThrow(
            /keyAuth is declared by module alpha and by module rival/
        );
    });

    it('refuses a scheme the root already declares', () => {
        const root = `${ROOT}components:
    securitySchemes:
        bearerAuth: { type: http, scheme: bearer }
`;
        const rival: ModuleFragment = {
            section: 'rival',
            paths: [],
            tags: [],
            securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } }
        };

        expect(() => assembleRoot(root, [rival])).toThrow(
            /bearerAuth is declared by the root and by module rival/
        );
    });

    it('refuses a root with no paths map', () => {
        expect(() => assembleRoot('openapi: 3.1.0\n', [alpha])).toThrow(/no `paths` map/);
    });

    it("declares a tag with the fragment's own description, and a used-only tag bare", () => {
        const described: ModuleFragment = {
            section: 'widgets',
            paths: ['/widgets'],
            tags: ['Widgets', 'Extras'],
            declaredTags: [{ name: 'Widgets', description: 'Small parts.' }]
        };

        expect(assembled([alpha, described]).tags).toEqual([
            { name: 'Alpha', description: 'keeps its description' },
            { name: 'Widgets', description: 'Small parts.' },
            { name: 'Extras' }
        ]);
    });

    it('lists a tag the fragment declares even when no operation uses it yet', () => {
        const declaresOnly: ModuleFragment = {
            section: 'widgets',
            paths: [],
            tags: [],
            declaredTags: [{ name: 'Widgets', description: 'Small parts.' }]
        };

        expect(assembled([declaresOnly]).tags.map(({ name }) => name)).toContain('Widgets');
    });

    describe('tag families', () => {
        it('keeps the root seed and files a declared tag under the family it names', () => {
            const widgetsFragment: ModuleFragment = {
                section: 'widgets',
                paths: ['/widgets'],
                tags: ['Widgets'],
                declaredTags: [{ name: 'Widgets', 'x-family': 'Catalogue' }],
                tier: 'shop'
            };

            expect(groupsOf([widgetsFragment])).toEqual([
                ['Core', ['Alpha']],
                ['Catalogue', ['Widgets']]
            ]);
        });

        it('falls back to the module tier when a tag names no family', () => {
            const unnamed: ModuleFragment = {
                section: 'widgets',
                paths: ['/widgets'],
                tags: ['Widgets'],
                declaredTags: [{ name: 'Widgets' }],
                tier: 'shop'
            };

            expect(groupsOf([unnamed])).toEqual([
                ['Core', ['Alpha']],
                ['Shop', ['Widgets']]
            ]);
        });

        it('gives a borrowed tag the family of the module that declares it, in one group only', () => {
            const owner: ModuleFragment = {
                section: 'widgets',
                paths: ['/widgets'],
                tags: ['Widgets'],
                declaredTags: [{ name: 'Widgets', 'x-family': 'Catalogue' }],
                tier: 'shop'
            };
            const borrower: ModuleFragment = {
                section: 'gadgets',
                paths: ['/gadgets'],
                tags: ['Widgets'],
                declaredTags: [],
                tier: 'core'
            };

            expect(groupsOf([borrower, owner])).toEqual([
                ['Core', ['Alpha']],
                ['Catalogue', ['Widgets']]
            ]);
        });
    });
});
