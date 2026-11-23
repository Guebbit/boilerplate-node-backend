/**
 * `src/infrastructure/adapters/job-kinds.ts`: which worker role takes which kind of work.
 *
 * The split is the behaviour: a mail must never queue behind an image decode, and a decode must
 * never run in the process sized for mail.
 */
import { JOB_KINDS, isServedBy } from '@infrastructure/adapters/job-kinds';

describe('isServedBy', () => {
    it.each(JOB_KINDS)('serves a %s job from exactly one role', (kind) => {
        const roles = (['standard', 'heavy'] as const).filter((role) => isServedBy(role, { kind }));

        expect(roles).toHaveLength(1);
    });

    it('leaves heavy work to the heavy worker', () => {
        expect(isServedBy('heavy', { kind: 'heavy' })).toBe(true);
        expect(isServedBy('standard', { kind: 'heavy' })).toBe(false);
    });

    it.each(['light', 'external'] as const)('leaves %s work to the standard worker', (kind) => {
        expect(isServedBy('standard', { kind })).toBe(true);
        expect(isServedBy('heavy', { kind })).toBe(false);
    });
});
