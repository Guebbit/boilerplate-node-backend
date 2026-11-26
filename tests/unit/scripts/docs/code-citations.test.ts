// citation-fixture: the docs/… strings in this file are checker inputs, not citations
/**
 * `scripts/docs/code-citations.ts` — the `docs/…` links cited outside `docs/`, run through the
 * same function `check-references.ts` calls, against a scratch repo whose files git tracks.
 */
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { anchorlessSeeTags, deadCodeCitations } from '../../../../scripts/docs/code-citations';
import { gitEnvironment } from '../../../../scripts/docs/repo-references';

/** `execFile` without blocking the event loop. */
const run = promisify(execFile);

describe('deadCodeCitations', () => {
    /** A scratch repo, so the case controls exactly which pages and citing files exist. */
    let root: string;

    /** Writes `files` into the scratch repo and stages them (`ls-files` reads the index). */
    const track = async (files: Record<string, string>): Promise<string[]> => {
        for (const [file, text] of Object.entries(files)) {
            await mkdir(path.dirname(path.join(root, file)), { recursive: true });
            await writeFile(path.join(root, file), text);
        }
        await run('git', ['add', '.'], { cwd: root, env: gitEnvironment() });
        const { stdout } = await run('git', ['ls-files'], { cwd: root, env: gitEnvironment() });
        return stdout.split('\n').filter(Boolean);
    };

    beforeEach(async () => {
        root = await mkdtemp(path.join(os.tmpdir(), 'code-citations-'));
        await run('git', ['init', '--quiet'], { cwd: root, env: gitEnvironment() });
    });

    afterEach(() => rm(root, { recursive: true, force: true }));

    it('accepts a cited page and a cited anchor that is one of its headings', async () => {
        const files = await track({
            'docs/modules/orders.md': '# orders\n\n## Cancel — the rules\n',
            'src/a.ts': '// See: docs/modules/orders.md#cancel-—-the-rules\n',
            '.env-example': '# docs/modules/orders.md\n'
        });

        expect(deadCodeCitations(root, files)).toEqual([]);
    });

    it('reports an anchor that no heading of the page answers to', async () => {
        const files = await track({
            'docs/modules/orders.md': '# orders\n\n## Cancel\n',
            'src/a.ts': '// See: docs/modules/orders.md#renamed-heading\n'
        });

        expect(deadCodeCitations(root, files)).toEqual([
            'src/a.ts: docs/modules/orders.md#renamed-heading'
        ]);
    });

    it('accepts a page the ALLOWED list names, though the tree does not carry it', async () => {
        const files = await track({
            'docs/modules/start.md': '# start\n',
            'CLAUDE.md': 'See docs/.vitepress/cache/deps.md for the list.\n'
        });

        expect(deadCodeCitations(root, files)).toEqual([]);
    });

    it('reports a page that is not tracked, in contract YAML too', async () => {
        const files = await track({
            'docs/modules/orders.md': '# orders\n',
            'src/modules/orders/openapi.yaml': 'description: see docs/modules/gone.md#x.\n'
        });

        expect(deadCodeCitations(root, files)).toEqual([
            'src/modules/orders/openapi.yaml: docs/modules/gone.md#x'
        ]);
    });

    it('skips a tracked file deleted from the tree, and reports a citation of a deleted page', async () => {
        const files = await track({
            'docs/modules/orders.md': '# orders\n',
            'src/gone.ts': '// docs/modules/orders.md\n',
            'src/b.ts': '// docs/modules/orders.md\n'
        });
        await rm(path.join(root, 'src/gone.ts'));
        await rm(path.join(root, 'docs/modules/orders.md'));

        expect(deadCodeCitations(root, files)).toEqual(['src/b.ts: docs/modules/orders.md']);
    });

    it('leaves a URL and a peer repo page alone', async () => {
        const files = await track({
            'src/a.ts': '// https://example.com/docs/nope.md\n// peer-repo/docs/tools/other.md#x\n'
        });

        expect(deadCodeCitations(root, files)).toEqual([]);
    });

    it('ends an anchor at a template-literal `$`, `{` or `}`', async () => {
        const files = await track({
            'docs/modules/orders.md': '# orders\n\n## Cancel\n',
            'src/a.ts':
                '// `docs/modules/orders.md#cancel${suffix}` and docs/modules/orders.md#cancel}\n'
        });

        expect(deadCodeCitations(root, files)).toEqual([]);
    });

    it('sweeps a test file and a `./docs/…` link in the README', async () => {
        const files = await track({
            'docs/modules/orders.md': '# orders\n',
            'tests/x.test.ts': '// docs/modules/gone.md\n',
            'README.md': '[x](./docs/modules/orders.md) [y](./docs/modules/missing.md)\n'
        });

        expect(deadCodeCitations(root, files)).toEqual([
            'README.md: docs/modules/missing.md',
            'tests/x.test.ts: docs/modules/gone.md'
        ]);
    });

    it('still reports a dead citation in a src file carrying the marker, or a marker past line one', async () => {
        const files = await track({
            'src/a.ts': '// citation-fixture: inputs\n// docs/modules/gone.md\n',
            'tests/b.test.ts':
                'const first = 1;\n// citation-fixture: late\n// docs/modules/gone.md\n'
        });

        expect(deadCodeCitations(root, files)).toEqual([
            'src/a.ts: docs/modules/gone.md',
            'tests/b.test.ts: docs/modules/gone.md'
        ]);
    });

    it('does not report a dead string in a file that marks itself a citation fixture', async () => {
        const files = await track({
            'tests/case.test.ts':
                "// citation-fixture: inputs\nconst page = 'docs/modules/gone.md';\n"
        });

        expect(deadCodeCitations(root, files)).toEqual([]);
    });
});

describe('anchorlessSeeTags', () => {
    /** A scratch repo, so the case controls exactly which files exist. */
    let root: string;

    beforeEach(async () => {
        root = await mkdtemp(path.join(os.tmpdir(), 'anchorless-see-'));
        await mkdir(path.join(root, 'src'), { recursive: true });
        await mkdir(path.join(root, 'tests'), { recursive: true });
    });

    afterEach(() => rm(root, { recursive: true, force: true }));

    it('names a docblock @see that has no anchor, and leaves an anchored one and a YAML See: alone', async () => {
        await writeFile(
            path.join(root, 'src/a.ts'),
            [
                '/**',
                ' * A thing.',
                ' * @see docs/modules/orders.md',
                ' * @see docs/modules/orders.md#cancel',
                ' * @see docs/modules/orders.md and what it says about carts',
                ' */',
                'export const a = 1;'
            ].join('\n')
        );
        // The same tag text in a YAML file: only the extension filter keeps it out.
        await writeFile(path.join(root, 'src/b.yaml'), ' * @see docs/modules/orders.md\n');

        expect(anchorlessSeeTags(root, ['src/a.ts', 'src/b.yaml'])).toEqual([
            'src/a.ts:3: docs/modules/orders.md',
            'src/a.ts:5: docs/modules/orders.md'
        ]);
    });

    it('also names the `./docs/…` form, the one-line block and a tag ended by punctuation', async () => {
        await writeFile(
            path.join(root, 'src/c.ts'),
            [
                '/** @see docs/modules/orders.md */',
                '/**',
                ' * @see ./docs/modules/carts.md',
                ' * @see docs/modules/users.md.',
                ' * @see docs/modules/stock.md,',
                ' * @see docs/modules/anchored.md#here.',
                ' */'
            ].join('\n')
        );

        expect(anchorlessSeeTags(root, ['src/c.ts'])).toEqual([
            'src/c.ts:1: docs/modules/orders.md',
            'src/c.ts:3: docs/modules/carts.md',
            'src/c.ts:4: docs/modules/users.md',
            'src/c.ts:5: docs/modules/stock.md'
        ]);
    });

    it('skips a file that marks itself a citation fixture', async () => {
        await writeFile(
            path.join(root, 'tests/d.ts'),
            '// citation-fixture: inputs, not citations\n/** @see docs/modules/orders.md */\n'
        );

        expect(anchorlessSeeTags(root, ['tests/d.ts'])).toEqual([]);
    });
});
