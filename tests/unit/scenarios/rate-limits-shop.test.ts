// requires-module: tasks
/**
 * @module
 * The contact-form budgets the live entry leaves at their real limits
 * (`scenarios/rate-limits.ts`): they belong to `tasks`, so this half goes with it when `demo:remove`
 * runs. The rest of the live entry's budgets are `rate-limits.test.ts`.
 */

import { enabledModules } from '../../../src/modules';
import { LIVE_SPEC_BUDGETS, SCRIPTED_RATE_LIMITS } from '@scenarios/rate-limits';

/** Every budget's environment variable a module owns. */
const moduleBudgetVariables: ReadonlySet<string> = new Set(
    enabledModules.flatMap((appModule) =>
        (appModule.rateLimits ?? []).map((budget) => budget.environmentVariable)
    )
);

describe('the live entry rate limits of the contact form', () => {
    it.each(LIVE_SPEC_BUDGETS.filter((name) => name.startsWith('NODE_SUBMISSION_')))(
        'keeps %s a budget that exists and is one the scripted run raises',
        (name) => {
            expect(moduleBudgetVariables.has(name)).toBe(true);
            expect(Object.keys(SCRIPTED_RATE_LIMITS)).toContain(name);
        }
    );
});
