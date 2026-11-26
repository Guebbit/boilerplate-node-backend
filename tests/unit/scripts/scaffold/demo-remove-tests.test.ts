import { mkdirSync, mkdtempSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { removeResidueTests } from '../../../../scripts/scaffold/demo-remove-tests';

/** The alias of the removed module, spelled once so no fixture below reads as a real import. */
const REMOVED = '@modules/cart';

/** A throwaway repo root with `src/modules/<core>` and a `tests/` tree. */
let root: string;

/** Write a file under the throwaway root, creating its folder. */
const write = (relative: string, content: string): void => {
    const full = path.join(root, relative);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content);
};

beforeEach(() => {
    root = mkdtempSync(path.join(os.tmpdir(), 'demo-remove-tests-'));
    mkdirSync(path.join(root, 'src', 'modules', 'users', 'tests'), { recursive: true });
});

afterEach(() => {
    rmSync(root, { recursive: true, force: true });
});

describe('removeResidueTests', () => {
    it('deletes a test that imports a removed module, by alias or by relative path', () => {
        write('tests/a.test.ts', "import { x } from '@modules/cart';\n");
        write('tests/b.test.ts', "import '@modules/cart/module';\n");
        write('tests/c.test.ts', "import { y } from '../src/modules/cart/model';\n");

        const notes = removeResidueTests(root, ['cart']);

        expect(notes.map((note) => note.file).toSorted()).toEqual([
            path.join('tests', 'a.test.ts'),
            path.join('tests', 'b.test.ts'),
            path.join('tests', 'c.test.ts')
        ]);
        expect(existsSync(path.join(root, 'tests', 'a.test.ts'))).toBe(false);
    });

    it('sees jest.mock and dynamic import specifiers too', () => {
        write('tests/m.test.ts', `jest.mock('${REMOVED}/routes');\n`);
        write('tests/d.test.ts', `const m = await import('${REMOVED}/audit');\n`);

        expect(removeResidueTests(root, ['cart'])).toHaveLength(2);
    });

    it('keeps a test that only quotes an import inside a string, like a lint fixture', () => {
        write('tests/lint.test.ts', `const source = "import { x } from '${REMOVED}';";\n`);

        expect(removeResidueTests(root, ['cart'])).toEqual([]);
    });

    it('keeps a test that only names a removed module in a string or a sibling module', () => {
        write(
            'tests/keep.test.ts',
            "import { u } from '@modules/users';\nconst s = '@modules/cartoon/x';\n"
        );
        write('src/modules/users/tests/own.test.ts', "import { u } from '../service';\n");

        expect(removeResidueTests(root, ['cart'])).toEqual([]);
    });

    it('follows the deletion into a test file that imported a deleted support file', () => {
        write('tests/support/checkout.ts', "import '@modules/cart/module';\n");
        write('tests/uses-support.test.ts', "import { c } from '@tests/checkout';\n");
        write('tests/relative.test.ts', "import { c } from './support/checkout';\n");
        write('tests/unrelated.test.ts', "import { z } from '@tests/other';\n");

        const files = removeResidueTests(root, ['cart']).map((note) => note.file);

        expect(files).toHaveLength(3);
        expect(existsSync(path.join(root, 'tests', 'unrelated.test.ts'))).toBe(true);
    });

    it('deletes a test that declares it requires a removed module without importing it', () => {
        write('tests/kernel.test.ts', '// requires-module: cart, orders\nit("x", () => {});\n');
        write('tests/other.test.ts', '// requires-module: users\nit("x", () => {});\n');

        const files = removeResidueTests(root, ['cart']).map((note) => note.file);

        expect(files).toEqual([path.join('tests', 'kernel.test.ts')]);
    });

    it("deletes a test that imports the removed module's scenario fixtures", () => {
        write('tests/fixtures.test.ts', "import { rows } from '@scenarios/cart';\n");

        expect(removeResidueTests(root, ['cart'])).toHaveLength(1);
    });

    it('also sweeps the tests folder of a surviving module', () => {
        write(
            'src/modules/users/tests/x.test.ts',
            "import { p } from '@modules/cart/tests/factories';\n"
        );

        expect(removeResidueTests(root, ['cart'])).toHaveLength(1);
    });

    it('deletes a `requires-any-module` sweep only when the strip leaves no module standing', () => {
        write('tests/sweep.test.ts', '// requires-any-module\nit("x", () => {});\n');
        write('src/modules/users/module.ts', 'export default {};\n');

        expect(removeResidueTests(root, ['cart'])).toEqual([]);

        rmSync(path.join(root, 'src', 'modules', 'users'), { recursive: true });

        expect(removeResidueTests(root, ['users']).map((note) => note.file)).toEqual([
            path.join('tests', 'sweep.test.ts')
        ]);
    });

    it("keeps a generated registry naming a removed module's double, and what imports it", () => {
        write('scenarios/support/doubles/modules.generated.ts', "import './cart/register';\n");
        write('scenarios/support/doubles/register.ts', "import './modules.generated';\n");
        write('tests/support/setup.ts', "import '@scenarios/support/doubles/register';\n");

        expect(removeResidueTests(root, ['cart'])).toEqual([]);
    });

    it('also sweeps the seed harness and the operator scripts a removed module drove', () => {
        write('scenarios/accounts.ts', "import { a } from '@modules/cart';\n");
        write('scenarios/other.ts', "import { b } from './accounts';\n");
        write('scripts/ops/setup.ts', "import { c } from '../../src/modules/cart';\n");
        write('scripts/db/boot.ts', "import { d } from '@modules/cart';\n");

        const files = removeResidueTests(root, ['cart']).map((note) => note.file);

        expect(files.toSorted()).toEqual([
            path.join('scenarios', 'accounts.ts'),
            path.join('scenarios', 'other.ts'),
            path.join('scripts', 'db', 'boot.ts'),
            path.join('scripts', 'ops', 'setup.ts')
        ]);
    });
});
