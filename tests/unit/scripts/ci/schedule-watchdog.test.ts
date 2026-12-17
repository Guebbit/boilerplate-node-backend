/**
 * `scripts/ci/schedule-watchdog.ts` — which sleeping schedules it reports, and which it leaves alone.
 */
import {
    hasWeeklyCron,
    scheduleProblems,
    type WatchedWorkflow
} from '../../../../scripts/ci/schedule-watchdog';

/** The moment every case is judged at. */
const NOW = Date.parse('2026-12-16T12:00:00Z');

/** An ISO time this many days before {@link NOW}. */
const daysAgo = (days: number): string => new Date(NOW - days * 24 * 60 * 60 * 1000).toISOString();

/** A healthy weekly workflow, with whatever the case changes. */
const workflow = (overrides: Partial<WatchedWorkflow>): WatchedWorkflow => ({
    repo: 'Guebbit/example',
    path: '.github/workflows/audit.yml',
    state: 'active',
    createdAt: daysAgo(200),
    weekly: true,
    lastScheduledRun: daysAgo(3),
    ...overrides
});

describe('hasWeeklyCron', () => {
    it('is true for a cron that fires on a weekday, in any list position', () => {
        expect(
            hasWeeklyCron("on:\n  schedule:\n    - cron: '7 0 1 * *'\n    - cron: '37 1 * * 5'\n")
        ).toBe(true);
    });

    it('is false for a monthly cron, a cron-less workflow and an empty file', () => {
        expect(hasWeeklyCron("on:\n  schedule:\n    - cron: '7 0 1 * *'\n")).toBe(false);
        expect(hasWeeklyCron('on:\n  push:\n    branches: [main]\n')).toBe(false);
        expect(hasWeeklyCron('')).toBe(false);
    });
});

describe('scheduleProblems', () => {
    it('reports a workflow GitHub disabled for inactivity, weekly or not', () => {
        const problems = scheduleProblems(
            [workflow({ state: 'disabled_inactivity', weekly: false })],
            NOW
        );

        expect(problems).toEqual([expect.stringContaining('disabled it for inactivity')]);
    });

    it('reports a weekly schedule with no run in 8 days, naming the last one', () => {
        const problems = scheduleProblems([workflow({ lastScheduledRun: daysAgo(9) })], NOW);

        expect(problems).toEqual([expect.stringContaining('no scheduled run in 8 days')]);
    });

    it('reports a weekly schedule that never ran', () => {
        const problems = scheduleProblems([workflow({ lastScheduledRun: undefined })], NOW);

        expect(problems).toEqual([expect.stringContaining('last: never')]);
    });

    it('leaves alone a weekly schedule that ran 7 days ago', () => {
        expect(scheduleProblems([workflow({ lastScheduledRun: daysAgo(7) })], NOW)).toEqual([]);
    });

    it('leaves alone a monthly-only workflow with an old run', () => {
        expect(
            scheduleProblems([workflow({ weekly: false, lastScheduledRun: daysAgo(25) })], NOW)
        ).toEqual([]);
    });

    it('leaves alone a workflow so new its first scheduled run may not have come', () => {
        expect(
            scheduleProblems(
                [workflow({ createdAt: daysAgo(3), lastScheduledRun: undefined })],
                NOW
            )
        ).toEqual([]);
    });

    it('leaves alone a workflow its owner disabled', () => {
        expect(
            scheduleProblems(
                [workflow({ state: 'disabled_manually', lastScheduledRun: daysAgo(90) })],
                NOW
            )
        ).toEqual([]);
    });
});
