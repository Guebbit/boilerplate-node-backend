/**
 * `scripts/ci/image-scan-report.mts` — the table a red image scan shows, run with plain `node` as
 * `image-scan.yml` runs it, against a scratch Grype file.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REPO_ROOT } from '../../../support/paths';

/** One finding as Grype writes it; the defaults are a hole of Go's own library inside `restic`. */
const match = ({
    id = 'GO-2026-7051',
    severity = 'High',
    name = 'stdlib',
    type = 'go-module',
    location = '/usr/local/bin/restic',
    fixes = ['1.27.5'],
    suggested = '1.27.5'
}) => ({
    vulnerability: { id, severity, fix: { versions: fixes } },
    artifact: { name, type, locations: [{ path: location }] },
    matchDetails: [{ fix: { suggestedVersion: suggested } }]
});

describe('image-scan-report', () => {
    let folder: string;

    /** Run the script over a Grype file with this content. */
    const run = (report: unknown) => {
        const file = path.join(folder, 'grype.json');
        writeFileSync(file, JSON.stringify(report));
        return spawnSync(
            process.execPath,
            [path.join(REPO_ROOT, 'scripts/ci/image-scan-report.mts'), 'backup', file],
            { encoding: 'utf8' }
        );
    };

    beforeEach(() => {
        folder = mkdtempSync(path.join(os.tmpdir(), 'image-scan-report-'));
    });

    afterEach(() => rmSync(folder, { recursive: true, force: true }));

    it('names the program that carries a Go library, with one row for a hole in two libraries', () => {
        const { stdout } = run({
            matches: [
                match({}),
                match({ name: 'golang.org/x/net', fixes: ['0.64.0'], suggested: '0.64.0' })
            ]
        });

        expect(stdout).toContain('### backup\n');
        expect(stdout).toContain(
            '| High | `restic` | GO-2026-7051 | Go 1.27.5, `golang.org/x/net` 0.64.0 |'
        );
        expect(stdout.match(/GO-2026-7051/g)).toHaveLength(1);
    });

    it('puts critical first, and names a system package by its own name and nearest repair', () => {
        const { stdout } = run({
            matches: [
                match({}),
                match({
                    id: 'CVE-2026-1',
                    severity: 'Critical',
                    name: 'erlang',
                    type: 'binary',
                    fixes: ['15.0', '29.2', '30.0'],
                    suggested: '29.2'
                })
            ]
        });

        expect(stdout).toContain('| Critical | `erlang` | CVE-2026-1 | `erlang` 29.2 |');
        expect(stdout.indexOf('Critical')).toBeLessThan(stdout.indexOf('| High |'));
    });

    it('writes a package name as code, so that a scoped one notifies nobody in the public issue', () => {
        const { stdout } = run({
            matches: [
                match({
                    name: '@opentelemetry/core',
                    type: 'npm',
                    fixes: ['2.0.0'],
                    suggested: '2.0.0'
                })
            ]
        });

        expect(stdout).toContain('| `@opentelemetry/core` 2.0.0 |');
    });

    it('leaves out what cannot turn the scan red: a lower severity, a hole with no repair', () => {
        const { stdout } = run({
            matches: [match({ severity: 'Medium' }), match({ id: 'CVE-2026-2', fixes: [] })]
        });

        expect(stdout).toContain('Nothing high or critical with a fix.');
    });

    it('fails on a file that is not a Grype report, instead of saying "nothing"', () => {
        const { status, stdout } = run({});

        expect(status).not.toBe(0);
        expect(stdout).toBe('');
    });
});
