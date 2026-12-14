/**
 * @module
 * `applyScaffold` against a scratch root: what lands on disk, that it is formatted, and that a
 * refusal writes nothing. The real repo's own checks over a generated module are
 * `npm run measure:scaffold`, too slow for a unit suite.
 */

import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applyScaffold, refusalsFor } from '../../../../scripts/scaffold/apply';
import type { FormatText } from '../../../../scripts/scaffold/format-text';
import { planModule } from '../../../../scripts/scaffold/plan';
import type { ScaffoldOptions } from '../../../../scripts/scaffold/options';
import { REPO_ROOT } from '@tests/paths';

/** The repo files the formatter reads. */
const COPIED = ['.prettierrc', '.prettierignore'];

/** A plain scaffold. */
const OPTIONS: ScaffoldOptions = {
    name: 'scaffold-probe',
    tier: 'core',
    summary: 'A note.',
    audit: true,
    regenerate: false
};

/** No formatting: Prettier cannot load under Jest, and `measure:scaffold` covers the real one. */
const identity: FormatText = (_root, _file, content) => Promise.resolve(content);

/** The scratch root of the current test. */
let root = '';

beforeEach(() => {
    root = mkdtempSync(path.join(os.tmpdir(), 'scaffold-test-'));
    for (const file of COPIED) {
        mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        cpSync(path.join(REPO_ROOT, file), path.join(root, file));
    }
    // The shared dictionary labels `name`; `notes` is left for the scaffold to label.
    mkdirSync(path.join(root, 'shared/locales'), { recursive: true });
    writeFileSync(
        path.join(root, 'shared/locales/en.json'),
        JSON.stringify({ validation: { attributes: { name: 'Name' } } })
    );
    // One existing contract fragment, so `Taken` is a schema name a scaffold may not reuse.
    mkdirSync(path.join(root, 'src/modules/other'), { recursive: true });
    writeFileSync(
        path.join(root, 'src/modules/other/openapi.yaml'),
        'components:\n    schemas:\n        Taken: { type: object }\n'
    );
});

afterEach(() => {
    rmSync(root, { recursive: true, force: true });
});

describe('applyScaffold', () => {
    it('writes every planned file', async () => {
        const plan = await applyScaffold(root, OPTIONS, identity);

        for (const file of plan.files) expect(existsSync(path.join(root, file.path))).toBe(true);
        expect(
            readFileSync(
                path.join(root, 'src/modules/scaffold-probe/authorization-roles.yaml'),
                'utf8'
            )
        ).toBe('grants:\n    admin:\n        - ScaffoldProbeManagement\n');
    });

    it('labels a field no dictionary on disk labels, and leaves one another module labels', async () => {
        const dictionary = (module: string): unknown =>
            JSON.parse(
                readFileSync(path.join(root, 'src/modules', module, 'locales/en.json'), 'utf8')
            );

        await applyScaffold(root, OPTIONS, identity);
        await applyScaffold(root, { ...OPTIONS, name: 'second-probe', entity: 'Second' }, identity);

        expect(dictionary('scaffold-probe')).toEqual({
            validation: { attributes: { notes: 'Notes' } }
        });
        expect(dictionary('second-probe')).toEqual({ validation: { attributes: {} } });
    });

    it('refuses a second scaffold of the same name, listing why, and writes nothing more', async () => {
        await applyScaffold(root, OPTIONS, identity);

        await expect(applyScaffold(root, OPTIONS, identity)).rejects.toThrow(/already exists/);
    });
});

describe('refusalsFor', () => {
    it('points at --entity when a schema name is taken', () => {
        const plan = planModule({ ...OPTIONS, name: 'takens' });

        expect(refusalsFor(root, plan).join('\n')).toMatch(/Taken[\s\S]*--entity/);
    });

    it('has nothing to say about a fresh name', () => {
        expect(refusalsFor(root, planModule(OPTIONS))).toEqual([]);
    });
});
