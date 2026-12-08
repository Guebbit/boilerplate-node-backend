/**
 * The live entry's rate-limit exclusions (`scenarios/rate-limits.ts`): the budgets a live spec
 * reads for real. A renamed or removed budget must fail here, not silently start being raised.
 */

import { enabledModules } from '../../../src/modules';
import { INFRASTRUCTURE_RATE_LIMITS } from '@infrastructure/http/middlewares/rate-limit';
import { LIVE_RATE_LIMITS, LIVE_SPEC_BUDGETS, SCRIPTED_RATE_LIMITS } from '@scenarios/rate-limits';

/** Every budget's environment variable, module-owned and infrastructure-owned. */
const realBudgetVariables: ReadonlySet<string> = new Set([
    ...enabledModules.flatMap((appModule) =>
        (appModule.rateLimits ?? []).map((budget) => budget.environmentVariable)
    ),
    ...INFRASTRUCTURE_RATE_LIMITS.map((budget) => budget.environmentVariable)
]);

describe('the live entry rate limits', () => {
    it('keeps every excluded budget one that exists and one the scripted run raises', () => {
        for (const name of LIVE_SPEC_BUDGETS) {
            expect(realBudgetVariables.has(name)).toBe(true);
            expect(Object.keys(SCRIPTED_RATE_LIMITS)).toContain(name);
        }
    });

    it('raises every declared budget but the challenge guess limit', () => {
        expect(
            Object.keys(SCRIPTED_RATE_LIMITS)
                .filter((name) => name !== 'NODE_RATE_LIMIT_REDIS_URL')
                .toSorted()
        ).toEqual(
            [...realBudgetVariables].filter((name) => name !== 'NODE_MFA_CHALLENGE_MAX').toSorted()
        );
    });

    it('raises every other scripted budget, and leaves the excluded ones alone', () => {
        const expected = Object.keys(SCRIPTED_RATE_LIMITS).filter(
            (name) => name !== 'NODE_RATE_LIMIT_REDIS_URL' && !LIVE_SPEC_BUDGETS.includes(name)
        );

        expect(Object.keys(LIVE_RATE_LIMITS).toSorted()).toEqual(expected.toSorted());
    });

    it('keeps the counters in Redis, where a restore clears them', () => {
        expect(Object.keys(LIVE_RATE_LIMITS)).not.toContain('NODE_RATE_LIMIT_REDIS_URL');
    });
});
