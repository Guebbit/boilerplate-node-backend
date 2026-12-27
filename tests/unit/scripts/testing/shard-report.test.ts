import { runReport, shardOutcome } from '../../../../scripts/testing/shard-report';

describe('shardOutcome', () => {
    it.each([
        ['exit 0', 0, null, 'passed'],
        ['exit 1, a red test', 1, null, 'failed'],
        ['exit 134, out of heap', 134, null, 'crashed'],
        ['exit 137, a killed grandchild', 137, null, 'crashed'],
        ['SIGKILL, the out-of-memory killer', null, 'SIGKILL', 'crashed'],
        ['SIGABRT, out of heap', null, 'SIGABRT', 'crashed'],
        ['SIGINT, Ctrl-C', null, 'SIGINT', 'interrupted'],
        ['SIGTERM', null, 'SIGTERM', 'interrupted'],
        ['exit 130, Ctrl-C turned into a code', 130, null, 'interrupted'],
        ['exit 143, SIGTERM turned into a code', 143, null, 'interrupted']
    ] as const)('reads %s as %s', (_case, code, signal, expected) => {
        expect(shardOutcome(code, signal)).toBe(expected);
    });
});

describe('runReport', () => {
    it('keeps the passing line when every shard passed', () => {
        expect(
            runReport('integration', 2, [
                { shard: 1, outcome: 'passed' },
                { shard: 2, outcome: 'passed' }
            ])
        ).toEqual({ exitCode: 0, line: '[test] integration: 2 of 2 shard(s) passed' });
    });

    it('names a red shard and is red', () => {
        expect(
            runReport('integration', 3, [
                { shard: 1, outcome: 'passed' },
                { shard: 2, outcome: 'failed' },
                { shard: 3, outcome: 'passed' }
            ])
        ).toEqual({ exitCode: 1, line: '[test] integration: 1 of 3 shard(s) FAILED: 2' });
    });

    it('marks a crashed shard as incomplete, beside a red one', () => {
        expect(
            runReport('integration', 6, [
                { shard: 1, outcome: 'passed' },
                { shard: 2, outcome: 'crashed' },
                { shard: 3, outcome: 'passed' },
                { shard: 4, outcome: 'passed' },
                { shard: 5, outcome: 'failed' },
                { shard: 6, outcome: 'passed' }
            ])
        ).toEqual({
            exitCode: 1,
            line: '[test] integration: 2 of 6 shard(s) FAILED: 2 (crashed, incomplete), 5'
        });
    });

    it('names the only shard of a run that has one', () => {
        expect(runReport('unit', 1, [{ shard: 1, outcome: 'crashed' }])).toEqual({
            exitCode: 1,
            line: '[test] unit: 1 of 1 shard(s) FAILED: 1 (crashed, incomplete)'
        });
    });

    it('says a red slice is a slice, not the whole layer', () => {
        expect(
            runReport('integration', 6, [
                { shard: 2, outcome: 'failed' },
                { shard: 6, outcome: 'passed' }
            ])
        ).toEqual({
            exitCode: 1,
            line: '[test] integration: 1 of 2 shard(s) in this slice of 6 FAILED: 2'
        });
    });

    it('keeps the passing line of a green slice', () => {
        expect(runReport('integration', 4, [{ shard: 2, outcome: 'passed' }])).toEqual({
            exitCode: 0,
            line: '[test] integration: 1 of 4 shard(s) passed'
        });
    });

    it('says a slice the layer has no shard for ran nothing', () => {
        expect(runReport('fuzz', 3, [], { index: 4, count: 4 })).toEqual({
            exitCode: 0,
            line: '[test] fuzz: no shard for slice 4/4, the layer has only 3'
        });
    });

    it('says an interrupted run stopped, and what had already failed', () => {
        expect(
            runReport('integration', 6, [
                { shard: 1, outcome: 'failed' },
                { shard: 2, outcome: 'interrupted' }
            ])
        ).toEqual({
            exitCode: 130,
            line: '[test] integration: INTERRUPTED at shard 2/6, nothing after it ran; failed before it: 1'
        });
    });

    it('says only that it stopped when nothing had failed', () => {
        expect(runReport('integration', 6, [{ shard: 1, outcome: 'interrupted' }])).toEqual({
            exitCode: 130,
            line: '[test] integration: INTERRUPTED at shard 1/6, nothing after it ran'
        });
    });
});
