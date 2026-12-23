/**
 * `scripts/ci/check-workflows.mts` — the Dependabot rule, run as `check:workflows` runs it, against a
 * scratch `.github` folder.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REPO_ROOT } from '../../../support/paths';

/** The message that names a grouped entry setting `commit-message`. */
const MISPLACED = 'the docker entry sets `commit-message`';

/** One `commit-message` block, indented for an update entry. */
const COMMIT_MESSAGE = '    commit-message:\n      prefix: build\n';

/** A `dependabot.yml` with one grouped and one ungrouped entry; `extra` goes on the grouped one. */
const dependabot = (extra: string): string =>
    `version: 2\nupdates:\n  - package-ecosystem: npm\n${COMMIT_MESSAGE}` +
    `  - package-ecosystem: docker\n    multi-ecosystem-group: infrastructure\n${extra}`;

describe('check-workflows: Dependabot groups', () => {
    let github: string;

    /** Write one file of the scratch `.github` folder. */
    const write = (file: string, content: string) => {
        mkdirSync(path.dirname(path.join(github, file)), { recursive: true });
        writeFileSync(path.join(github, file), content);
    };

    /** Run the script over the scratch folder. */
    const run = () =>
        spawnSync(
            path.join(REPO_ROOT, 'node_modules/.bin/tsx'),
            [path.join(REPO_ROOT, 'scripts/ci/check-workflows.mts'), github],
            { encoding: 'utf8' }
        );

    beforeEach(() => {
        github = mkdtempSync(path.join(os.tmpdir(), 'check-workflows-'));
        write(
            'actions/noop/action.yml',
            "name: noop\ndescription: noop\nruns:\n  using: composite\n  steps:\n    - run: 'true'\n      shell: bash\n"
        );
        write(
            'workflows/noop.yml',
            "on: push\njobs:\n  noop:\n    runs-on: ubuntu-latest\n    steps:\n      - run: 'true'\n"
        );
    });

    afterEach(() => rmSync(github, { recursive: true, force: true }));

    it('fails a grouped entry that sets `commit-message`', () => {
        write('dependabot.yml', dependabot(COMMIT_MESSAGE));
        const result = run();
        expect(result.stderr).toContain(MISPLACED);
        expect(result.status).toBe(1);
    });

    it('passes when only the ungrouped entry sets it', () => {
        write('dependabot.yml', dependabot(''));
        const result = run();
        expect(result.stderr).toBe('');
        expect(result.status).toBe(0);
    });
});
