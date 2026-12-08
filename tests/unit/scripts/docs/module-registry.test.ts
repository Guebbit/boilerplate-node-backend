/**
 * @module
 * The generated module registry: which folders it lists, and in what order.
 * Driven against a scratch `src/modules` tree; the real file's freshness is `regenerate --check`.
 */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { moduleRegistryFor, renderModuleRegistry } from '../../../../scripts/docs/module-registry';

/** A throwaway `src/modules` directory. */
let root: string;

/**
 * Write one module folder.
 * @param name - the folder name
 * @param withModuleTs - whether it carries a `module.ts`
 */
const writeModule = (name: string, withModuleTs = true): void => {
    const folder = path.join(root, name);
    mkdirSync(folder, { recursive: true });
    if (withModuleTs) writeFileSync(path.join(folder, 'module.ts'), 'export {};\n');
};

beforeEach(() => {
    root = mkdtempSync(path.join(os.tmpdir(), 'module-registry-'));
});

afterEach(() => {
    rmSync(root, { recursive: true, force: true });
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
        writeModule('helpers', false);

        expect(moduleRegistryFor(root)).not.toContain('helpers');
    });

    it('lists the modules alphabetically, whatever their dependsOn say', () => {
        writeModule('site');
        writeModule('api-keys');
        writeModule('notes');

        expect(moduleRegistryFor(root)).toContain('[\n    apiKeys,\n    notes,\n    site\n]');
    });
});
