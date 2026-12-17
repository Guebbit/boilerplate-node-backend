/**
 * `scripts/ci/known-until.ts` — which written-down dates it reads, and when one warns or fails.
 */
import { expiriesIn, judgeExpiries } from '../../../../scripts/ci/known-until';

describe('expiriesIn', () => {
    it('reads the grype comment, a "Review by" line and the table rows headed Review by', () => {
        const page = [
            'Review by: 2027-06-10. Permanent while faker stays pinned.',
            '',
            '| Package | Advisory | Review by |',
            '| ------- | -------- | --------- |',
            '| `vite` 5.4 | GHSA-1 | 2027-03-10 |',
            '| `x/net` | GO-1 | 2027-01-31 |',
            '',
            '| Package | Note |',
            '| `other` | 2020-01-01 |'
        ].join('\n');
        expect(expiriesIn('page.md', page)).toEqual([
            { label: 'page.md: Review by', date: '2027-06-10' },
            { label: 'page.md: vite 5.4', date: '2027-03-10' },
            { label: 'page.md: x/net', date: '2027-01-31' }
        ]);
        expect(expiriesIn('known.yaml', '# known-until: 2027-01-31\nignore: []')).toEqual([
            { label: 'known.yaml: known-until', date: '2027-01-31' }
        ]);
    });
});

/** One written-down date. */
const at = (date: string) => [{ label: 'f: x', date }];

describe('judgeExpiries', () => {
    it('is silent more than 14 days ahead', () => {
        expect(judgeExpiries(at('2027-01-15'), '2026-12-31')).toEqual({
            failures: [],
            warnings: []
        });
    });

    it('warns from 14 days ahead, and on the day itself', () => {
        expect(judgeExpiries(at('2027-01-14'), '2026-12-31').warnings).toEqual([
            'f: x: expires on 2027-01-14 (14 days).'
        ]);
        expect(judgeExpiries(at('2026-12-31'), '2026-12-31').warnings).toHaveLength(1);
    });

    it('fails the day after the date', () => {
        expect(judgeExpiries(at('2026-12-30'), '2026-12-31').failures).toEqual([
            'f: x: expired on 2026-12-30. Fix it, or renew the date on purpose.'
        ]);
    });

    it('fails a value that is not a date instead of passing it', () => {
        expect(judgeExpiries(at('soon'), '2026-12-31').failures).toEqual([
            'f: x: "soon" is not a YYYY-MM-DD date'
        ]);
    });
});
