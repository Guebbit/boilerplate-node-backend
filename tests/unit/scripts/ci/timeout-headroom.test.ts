/**
 * `scripts/ci/timeout-headroom.ts` — which jobs the weekly table lists, and which it flags.
 */
import {
    headroomRows,
    headroomTable,
    median,
    timeoutsIn
} from '../../../../scripts/ci/timeout-headroom';

/** One job of one run. */
const job = (name: string, minutes: number) => ({ name, minutes });

describe('median', () => {
    it('takes the middle of an odd list and the mean of the middle two of an even one', () => {
        expect(median([9, 1, 5])).toBe(5);
        expect(median([4, 1, 2, 10])).toBe(3);
    });
});

describe('timeoutsIn', () => {
    it('reads the plain timeouts and leaves out a job with none or with an expression', () => {
        const text = [
            'jobs:',
            '  gate:',
            '    timeout-minutes: 120',
            '  quick:',
            '    runs-on: x',
            '  computed:',
            '    timeout-minutes: ${{ vars.CAP }}'
        ].join('\n');

        expect([...timeoutsIn(text)]).toEqual([['gate', 120]]);
    });

    it('is empty for a file that is not a workflow', () => {
        expect(timeoutsIn('name: only a name').size).toBe(0);
    });
});

describe('headroomRows', () => {
    it('takes the median over runs of the longest matrix cell of each', () => {
        const rows = headroomRows('ci.yml', new Map([['scan', 20]]), [
            [job('scan (a)', 6), job('scan (b)', 10)],
            [job('scan (a)', 14), job('scan (b)', 2)],
            [job('scan (a)', 4), job('scan (b)', 12)]
        ]);

        expect(rows).toEqual([
            { workflow: 'ci.yml', job: 'scan', medianMinutes: 12, timeoutMinutes: 20, share: 0.6 }
        ]);
    });

    it('does not mistake a job whose name starts like another for it', () => {
        const rows = headroomRows('ci.yml', new Map([['scan', 20]]), [[job('scanner', 19)]]);

        expect(rows).toEqual([]);
    });
});

/** A row whose job runs at this share of a 100-minute cap. */
const row = (jobName: string, share: number) => ({
    workflow: 'ci.yml',
    job: jobName,
    medianMinutes: share * 100,
    timeoutMinutes: 100,
    share
});

describe('headroomTable', () => {
    it('lists jobs from half their cap, the biggest share first, flagging three quarters', () => {
        const table = headroomTable([row('low', 0.49), row('half', 0.5), row('near', 0.75)]);

        expect(table.split('\n').slice(2)).toEqual([
            '| ci.yml | near | 75.0 | 100 | 75 % ⚠ |',
            '| ci.yml | half | 50.0 | 100 | 50 % |'
        ]);
    });

    it('says so when nothing is near its cap', () => {
        expect(headroomTable([row('low', 0.1)])).toContain('No job runs at 50 %');
    });
});
