/**
 * `scripts/ci/unpushed.ts` — when commits origin lacks are old enough to warn about.
 */
import { unpushedWarning } from '../../../../scripts/ci/unpushed';

/** The moment every case is judged at. */
const NOW = Date.parse('2026-12-16T12:00:00Z');

/** A commit time, in seconds since the epoch, this many hours before {@link NOW}. */
const hoursAgo = (hours: number): number => (NOW - hours * 60 * 60 * 1000) / 1000;

describe('unpushedWarning', () => {
    it('is silent when nothing is unpushed', () => {
        expect(unpushedWarning([], NOW)).toBeUndefined();
    });

    it('is silent while the oldest commit is under 24 hours old', () => {
        expect(unpushedWarning([hoursAgo(23.9), hoursAgo(1)], NOW)).toBeUndefined();
    });

    it('warns from 24 hours, naming how many commits and how old the oldest is', () => {
        expect(unpushedWarning([hoursAgo(30), hoursAgo(24), hoursAgo(1)], NOW)).toBe(
            '3 commit(s) not on origin, the oldest 30 h old: push the branch.'
        );
    });

    it('judges by the oldest commit whatever the order given', () => {
        expect(unpushedWarning([hoursAgo(1), hoursAgo(25)], NOW)).toContain('the oldest 25 h old');
    });
});
