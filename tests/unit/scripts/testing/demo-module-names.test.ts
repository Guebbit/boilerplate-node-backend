import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
    readDemoModuleNames,
    resolveStripModules
} from '../../../../scripts/testing/demo-module-names';

/** A throwaway checkout holding `src/modules/<name>/module.yaml` files. */
let root: string;

/**
 * Write one module's descriptor.
 *
 * @param name - the module folder
 * @param tier - the descriptor's tier tag
 * @param dependsOn - the modules it names in `dependsOn`
 */
const moduleOf = (name: string, tier: string, dependsOn: string[] = []): void => {
    const directory = path.join(root, 'src', 'modules', name);
    mkdirSync(directory, { recursive: true });
    writeFileSync(
        path.join(directory, 'module.yaml'),
        `summary: 'A module.'\nsubdomain: generic\ntags: [tier:${tier}]\ndependsOn: [${dependsOn.join(', ')}]\n`
    );
};

beforeEach(() => {
    root = mkdtempSync(path.join(os.tmpdir(), 'demo-module-names-'));
});

afterEach(() => {
    rmSync(root, { recursive: true, force: true });
});

describe('readDemoModuleNames', () => {
    it('names the shop modules, and never a core one, `notes` included', () => {
        moduleOf('users', 'core');
        moduleOf('orders', 'shop');
        moduleOf('notes', 'core');
        moduleOf('cart', 'shop');

        expect(readDemoModuleNames(root).toSorted()).toEqual(['cart', 'orders']);
    });
});

describe('resolveStripModules', () => {
    beforeEach(() => {
        moduleOf('users', 'core');
        moduleOf('orders', 'shop', ['cart']);
        moduleOf('notes', 'core');
        moduleOf('cart', 'shop');
    });

    it('takes every shop module when the flag is absent, and keeps notes', () => {
        expect(resolveStripModules(root, []).toSorted()).toEqual(['cart', 'orders']);
    });

    it('takes exactly the named modules, so `notes` stays unless it is listed', () => {
        expect(resolveStripModules(root, ['--modules', 'orders, cart,orders'])).toEqual([
            'orders',
            'cart'
        ]);
        expect(resolveStripModules(root, ['--modules=orders,notes'])).toEqual(['orders', 'notes']);
    });

    it('can name a core module, which the default never takes', () => {
        expect(resolveStripModules(root, ['--modules=users'])).toEqual(['users']);
    });

    it.each([
        ['a bare flag', ['--modules'], /names no module/u],
        ['an empty list', ['--modules='], /names no module/u],
        ['a folder that is not a module', ['--modules=orders,nope'], /no such module: nope/u],
        [
            'a list that keeps a module needing a stripped one',
            ['--modules=cart'],
            /orders depends on cart/u
        ]
    ])('refuses %s', (_case, argv, message) => {
        expect(() => resolveStripModules(root, argv)).toThrow(message);
    });
});
