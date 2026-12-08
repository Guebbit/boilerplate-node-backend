/**
 * @module
 * The generated module registry: which folders it lists, in what order, and what it refuses.
 * Driven against a scratch `src/modules` tree; the real file's freshness is `regenerate --check`.
 */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
    moduleRegistryFor,
    orderModules,
    renderModuleRegistry
} from '../../../../scripts/docs/module-registry';

/** A throwaway `src/modules` directory. */
let root: string;

/**
 * Write one module folder.
 * @param name - the folder name
 * @param options - whether it carries a `module.ts`, and what `module.yaml` says it depends on
 */
const writeModule = (
    name: string,
    options: { moduleTs?: boolean; dependsOn?: string[]; yaml?: boolean } = {}
): void => {
    const folder = path.join(root, name);
    mkdirSync(folder, { recursive: true });
    if (options.moduleTs !== false) writeFileSync(path.join(folder, 'module.ts'), 'export {};\n');
    if (options.yaml !== false)
        writeFileSync(
            path.join(folder, 'module.yaml'),
            [
                'summary: A module.',
                'subdomain: core',
                `dependsOn: [${(options.dependsOn ?? []).join(', ')}]`,
                'tags: [tier:core]',
                ''
            ].join('\n')
        );
};

beforeEach(() => {
    root = mkdtempSync(path.join(os.tmpdir(), 'module-registry-'));
});

afterEach(() => {
    rmSync(root, { recursive: true, force: true });
});

describe('orderModules', () => {
    it('lists independent modules alphabetically', () => {
        expect(
            orderModules([
                { name: 'site', dependsOn: [] },
                { name: 'notes', dependsOn: [] }
            ])
        ).toEqual(['notes', 'site']);
    });

    it('puts a dependency before its dependents, whatever the alphabet says', () => {
        expect(
            orderModules([
                { name: 'alpha', dependsOn: ['zulu'] },
                { name: 'zulu', dependsOn: [] },
                { name: 'beta', dependsOn: [] }
            ])
        ).toEqual(['beta', 'zulu', 'alpha']);
    });

    it('ignores a dependency that is not a module here', () => {
        expect(orderModules([{ name: 'notes', dependsOn: ['payments'] }])).toEqual(['notes']);
    });

    it('refuses a cycle, naming the modules in it', () => {
        expect(() =>
            orderModules([
                { name: 'a', dependsOn: ['b'] },
                { name: 'b', dependsOn: ['a'] },
                { name: 'c', dependsOn: [] }
            ])
        ).toThrow('dependsOn cycle between modules: a, b');
    });
});

describe('renderModuleRegistry', () => {
    it('imports each module, lists it in order and names it in ModuleName', () => {
        const text = renderModuleRegistry(['admin-key', 'notes']);

        expect(text).toContain("import adminKey from './modules/admin-key/module';");
        expect(text).toContain('[\n    adminKey,\n    notes\n]');
        expect(text).toContain("| 'admin-key'\n    | 'notes';");
    });

    it('renders a build with no module as an empty list and `never`', () => {
        const text = renderModuleRegistry([]);

        expect(text).toContain('enabledModules: AppModule[] = [];');
        expect(text).toContain('ModuleName = never;');
    });
});

describe('moduleRegistryFor', () => {
    it('lists a folder that has a module.ts', () => {
        writeModule('notes');

        expect(moduleRegistryFor(root)).toContain("import notes from './modules/notes/module';");
    });

    it('leaves out a folder without a module.ts', () => {
        writeModule('notes');
        writeModule('helpers', { moduleTs: false });

        expect(moduleRegistryFor(root)).not.toContain('helpers');
    });

    it('orders by the dependsOn of each module.yaml', () => {
        writeModule('alpha', { dependsOn: ['zulu'] });
        writeModule('zulu');

        const text = moduleRegistryFor(root);

        expect(text.indexOf('    zulu')).toBeLessThan(text.indexOf('    alpha'));
    });

    it('refuses a module.ts with no module.yaml', () => {
        writeModule('notes', { yaml: false });

        expect(() => moduleRegistryFor(root)).toThrow('src/modules/notes/ has a module.ts');
    });

    it('refuses a dependsOn cycle', () => {
        writeModule('a', { dependsOn: ['b'] });
        writeModule('b', { dependsOn: ['a'] });

        expect(() => moduleRegistryFor(root)).toThrow('a, b');
    });
});
