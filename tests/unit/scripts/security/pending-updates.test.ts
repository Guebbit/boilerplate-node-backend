/**
 * `scripts/security/pending-updates.sh` — what the weekly issue says about other people's images. The script
 * runs whole, with `--print`, against a stand-in `gh` that answers from this file and never reaches GitHub.
 * The script's `--jq` filters only print fields, so the stand-in prints those lines itself.
 */
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REPO_ROOT } from '../../../support/paths';

/**
 * The stand-in `gh`. What it answers is set by the test:
 *
 * - `SCAN`: the finished scheduled scans, newest first, one per line (empty: none yet).
 * - `WITH_REPORTS`: the ids of those that left third-party reports. The others have them expired.
 * - `REPORTS`: `all`, `gone` (the download fails), `one-broken` or `all-broken` (a scan that wrote nothing).
 * - `PRS`: a file with the open Dependabot pull requests, as the script's filter prints them.
 * - `EXTRA_IMAGE`: one more scanned image with a critical hole (absent: none).
 *
 * Every upstream release and tag it names is older than our pins, so no binary is behind.
 */
const FAKE_GH = `#!/usr/bin/env bash
case "$*" in
    'run list'*) printf '%s' "$SCAN" ;;
    'api repos/o/r/actions/runs/'*)
        id="\${2#repos/o/r/actions/runs/}"
        id="\${id%%/*}"
        expired=true
        [[ " $WITH_REPORTS " == *" $id "* ]] && expired=false
        printf 'image-scan-report-backup false\\nimage-scan-third-party-redis %s\\n' "$expired" ;;
    'run download'*)
        [ "$REPORTS" = gone ] && { echo 'no artifact matches' >&2; exit 1; }
        [[ " $WITH_REPORTS " == *" $3 "* ]] || { echo "run $3 has no artifact" >&2; exit 1; }
        while [ "$1" != --dir ]; do shift; done
        cell="$2/image-scan-third-party"
        mkdir "$cell-redis" "$cell-rabbitmq" "$cell-garage"
        row='| Critical | \`zlib\` | CVE-2026-4738 | \`zlib\` 1.4-r0 |'
        printf '### docker.io/library/redis:8.10.3-alpine\\n\\n%s\\n' "$row" > "$cell-redis/grype-report.md"
        printf '### docker.io/library/rabbitmq:4-alpine\\n\\n%s\\n' "$row" > "$cell-rabbitmq/grype-report.md"
        if [ -n "\${EXTRA_IMAGE:-}" ]; then
            mkdir "$cell-extra"
            printf '### %s\\n\\n%s\\n' "$EXTRA_IMAGE" "$row" > "$cell-extra/grype-report.md"
        fi
        printf '### docker.io/dxflrs/garage:v2\\n\\n| High | \`garage\` | CVE-2026-9 | \`garage\` 3 |\\n' > "$cell-garage/grype-report.md"
        if [ "$REPORTS" = one-broken ]; then
            : > "$cell-rabbitmq/grype-report.md"
            rm "$cell-garage/grype-report.md"
        fi
        if [ "$REPORTS" = all-broken ]; then
            for report in "$2"/*/grype-report.md; do : > "$report"; done
        fi ;;
    'pr list'*number,url,body*) cat "$PRS" ;;
    *releases/latest*) echo 'v0.0.1 2020-01-01' ;;
    *matching-refs/tags/*) printf '%s0\\n%s0.0\\n' "\${3##*/tags/}" "\${3##*/tags/}" ;;
    *contents/.github/workflows/*) echo '      image: cypress/included:99.0.0' ;;
esac
`;

/** An excerpt of a real body: pull request 273, a group. */
const GROUP_BODY = `Bumps the dev-images group with 10 updates in the / directory:

| Package | From | To |
| --- | --- | --- |
| rclone/rclone | \`1.76.0\` | \`1.76.1\` |
| library/redis | \`8.10.3-alpine\` | \`8.12.2-alpine\` |


Updates \`rclone/rclone\` from 1.76.0 to 1.76.1

Updates \`library/redis\` from 8.10.3-alpine to 8.12.2-alpine
`;

/** Pull request 272, a single image. */
const SINGLE_BODY = `Bumps library/mongo from 9.0.8 to 9.0.9.
`;

/** The address GitHub gives a pull request of the test's repository. */
const pullUrl = (number: number) => `https://github.com/o/r/pull/${String(number)}`;

/** An open pull request as the script's filter prints it: a marker line, then the body. */
const pull = (number: number, body: string) =>
    `@@PR ${String(number)} ${pullUrl(number)}\n${body}\n`;

/** One finished scan, with its reports. */
const ONE_SCAN = { SCAN: '7 https://example.test/7 2027-01-01', WITH_REPORTS: '7' };

describe('pending-updates: other people’s images', () => {
    let folder: string;

    /** The issue's text with these scans and pull requests behind it. */
    const print = (
        environment: Record<string, string>,
        pulls = [pull(272, SINGLE_BODY), pull(273, GROUP_BODY)]
    ): string => {
        const prs = path.join(folder, 'prs.json');
        writeFileSync(prs, pulls.join(''));
        const { stdout, stderr, status } = spawnSync(
            'bash',
            [path.join(REPO_ROOT, 'scripts/security/pending-updates.sh'), '--print'],
            {
                encoding: 'utf8',
                env: {
                    PATH: `${folder}:${process.env.PATH ?? ''}`,
                    GITHUB_REPOSITORY: 'o/r',
                    REPORTS: 'all',
                    PRS: prs,
                    ...environment
                }
            }
        );
        expect({ stderr: environment.REPORTS === 'gone' ? '' : stderr, status }).toEqual({
            stderr: '',
            status: 0
        });
        return stdout;
    };

    beforeEach(() => {
        folder = mkdtempSync(path.join(os.tmpdir(), 'pending-updates-'));
        writeFileSync(path.join(folder, 'gh'), FAKE_GH);
        chmodSync(path.join(folder, 'gh'), 0o755);
    });

    afterEach(() => rmSync(folder, { recursive: true, force: true }));

    it('starts with the critical holes, and says for each image whether an update is waiting', () => {
        const text = print(ONE_SCAN);

        expect(text).toContain(
            '**docker.io/library/redis:8.10.3-alpine** · An update is waiting: [#273](https://github.com/o/r/pull/273), to 8.12.2-alpine.'
        );
        expect(text).toContain('**docker.io/library/rabbitmq:4-alpine** · No update is waiting.');
        expect(text).toContain('| Critical | `zlib` | CVE-2026-4738 | `zlib` 1.4-r0 |');
        expect(text).not.toContain('garage');
        expect(text).not.toContain('Not known');
        expect(text.indexOf('## Critical holes')).toBeLessThan(
            text.indexOf('## Open Dependabot pull requests')
        );
    });

    it('reads the sentence of a pull request with one image, its line ends as GitHub sends them', () => {
        const text = print(ONE_SCAN, [
            pull(9, SINGLE_BODY.replace('mongo from 9.0.8 to 9.0.9', 'redis from 1 to 2') + '\r')
        ]);

        expect(text).toContain('An update is waiting: [#9](https://github.com/o/r/pull/9), to 2.');
    });

    it.each([
        ['ghcr.io/umami-software/umami:3.5.0', 'umami-software/umami'],
        ['registry.example.test:5000/team/app:1', 'team/app'],
        ['nginx:1', 'nginx'],
        ['grafana/loki:3.7.10', 'grafana/loki']
    ])('finds the waiting update of %s, which Dependabot names %s', (image, name) => {
        const text = print({ ...ONE_SCAN, EXTRA_IMAGE: image }, [
            pull(9, `Updates \`${name}\` from 1 to 2`)
        ]);

        expect(text).toContain(
            `**${image}** · An update is waiting: [#9](https://github.com/o/r/pull/9), to 2.`
        );
    });

    it('says "not known", never "no update", when Dependabot words a pull request another way', () => {
        const text = print(ONE_SCAN, [pull(273, 'Upgrades library/redis: 8.10.3 → 8.12.2')]);

        expect(text).toContain(
            'Not known if an update is waiting: the text of [#273](https://github.com/o/r/pull/273) could not be read.'
        );
        expect(text).not.toContain('No update is waiting.');
    });

    it('takes no quoted line in a body for the start of another pull request', () => {
        const quoted = [
            '@@PR 999 https://example.test/999',
            '@@PR 999 https://github.com/o/r/pull/998',
            '@@PR 999 https://github.com/other/repo/pull/999'
        ].join('\n');
        const text = print(ONE_SCAN, [pull(273, `${quoted}\n${GROUP_BODY}`)]);

        expect(text).toContain('An update is waiting: [#273](https://github.com/o/r/pull/273)');
        expect(text).not.toContain('999');
    });

    it('names an image whose scan broke, beside the holes of the others', () => {
        const text = print({ ...ONE_SCAN, REPORTS: 'one-broken' });

        expect(text).toContain('**docker.io/library/redis:8.10.3-alpine**');
        expect(text).toContain(
            '⚠ Not known: these images left no report in the [scan of 2027-01-01]'
        );
        expect(text).toContain('- garage\n- rabbitmq');
    });

    it('never says "none" or "nothing pending" when every scan broke', () => {
        const text = print({ ...ONE_SCAN, REPORTS: 'all-broken' });

        expect(text).toContain('- garage\n- rabbitmq\n- redis');
        expect(text).not.toContain('None in the');
        expect(text).not.toContain('Nothing pending');
    });

    it('passes over a newer run that left no reports, as the run of a skipped scan does', () => {
        const text = print({
            SCAN: '8 https://example.test/8 2027-01-08\n7 https://example.test/7 2027-01-01',
            WITH_REPORTS: '7'
        });

        expect(text).toContain('[scan of 2027-01-01](https://example.test/7)');
        expect(text).not.toContain('Not known');
    });

    it('says that the holes are not known when no recent run has reports', () => {
        const text = print({ ...ONE_SCAN, WITH_REPORTS: '' });

        expect(text).toContain('Not known: none of the last scheduled image scans left reports.');
        expect(text).not.toContain('Nothing pending');
    });

    it('says that the holes are not known when the reports cannot be read, never "nothing pending"', () => {
        const text = print({ ...ONE_SCAN, REPORTS: 'gone' });

        expect(text).toContain('Not known: the reports of the [scan of 2027-01-01]');
        expect(text).not.toContain('Nothing pending');
    });

    it('says that no scan has finished yet in a new repository', () => {
        expect(print({ SCAN: '', WITH_REPORTS: '' })).toContain(
            'No scheduled image scan has finished yet.'
        );
    });
});
