/**
 * The `date-fields-have-format` Spectral rule: a bare string named `*At` or `*Date` reads as free
 * text to every client and validator, so the lint is the only thing that turns it into a failure.
 */
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

/** `execFile` without blocking the event loop — the CLI takes a second to start. */
const run = promisify(execFile);

/** The scratch folders this file made, removed after each case. */
const scratch: string[] = [];

afterEach(() => Promise.all(scratch.splice(0).map((folder) => rm(folder, { recursive: true }))));

/** The ruleset the bundled `openapi.yaml` is linted with. */
const RULESET = path.join(
    __dirname,
    '..',
    '..',
    '..',
    '..',
    'shared',
    'contracts',
    'spectral.yaml'
);

/** The local Spectral binary — the same one `npm run lint:openapi` runs. */
const SPECTRAL = path.join(__dirname, '..', '..', '..', '..', 'node_modules', '.bin', 'spectral');

/**
 * Lint one schema's `properties` and report the `date-fields-have-format` findings.
 *
 * @param properties - the YAML body of the schema's `properties` map, indented by 8 spaces
 * @returns the JSON paths the rule flagged
 */
const dateFindings = async (properties: string): Promise<string[]> => {
    const folder = await mkdtemp(path.join(tmpdir(), 'date-format-rule-'));
    scratch.push(folder);
    const file = path.join(folder, 'fragment.yaml');
    await writeFile(
        file,
        `openapi: 3.1.0\ninfo: { title: t, version: '1' }\npaths: {}\ncomponents:\n  schemas:\n    A:\n      type: object\n      properties:\n${properties}\n    B: { type: string, format: date-time }\n`
    );

    /**
     * Spectral CLI: `--format json` prints the findings as an array. It exits non-zero when it
     * reports an error-severity finding, which the rejection still carries on `stdout`: the exit
     * code is not read, because other (unrelated) findings on this scratch document may fail the run.
     */
    const { stdout } = await run(
        SPECTRAL,
        ['lint', '--ruleset', RULESET, '--format', 'json', file],
        {
            encoding: 'utf8'
        }
    ).catch((error: { stdout: string }) => error);
    const findings = JSON.parse(stdout) as { code: string; path: string[] }[];
    return findings
        .filter(({ code }) => code === 'date-fields-have-format')
        .map(({ path: p }) => p.join('.'));
};

describe('date-fields-have-format', () => {
    it('flags a bare string named *At', async () => {
        const flagged = await dateFindings('        fooAt: { type: string }');

        expect(flagged).toEqual(['components.schemas.A.properties.fooAt']);
    });

    it.each(['date', 'date-time'])('accepts `format: %s`', async (format) => {
        const flagged = await dateFindings(`        fooAt: { type: string, format: ${format} }`);

        expect(flagged).toEqual([]);
    });

    it('flags a format that is not a date one', async () => {
        const flagged = await dateFindings('        fooAt: { type: string, format: email }');

        expect(flagged).toEqual(['components.schemas.A.properties.fooAt']);
    });

    it('flags a nullable string with no format', async () => {
        const flagged = await dateFindings("        fooAt: { type: [string, 'null'] }");

        expect(flagged).toEqual(['components.schemas.A.properties.fooAt']);
    });

    it('accepts a string beside an allOf of a $ref, whose schema owns the format', async () => {
        const flagged = await dateFindings(
            "        fooAt: { type: string, allOf: [{ $ref: '#/components/schemas/B' }] }"
        );

        expect(flagged).toEqual([]);
    });
});
