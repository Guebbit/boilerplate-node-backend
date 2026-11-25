/**
 * `src/modules/cart/rate-limits.ts` — the checkout and merge budgets spend on EVERY request, the
 * answer's status never excuses it: a refused checkout (409) still read the basket and the stock,
 * and a merge's cost is the request, not its outcome. Whether a budget with neither option set
 * really counts a request is `express-rate-limit`'s own behaviour, covered once in
 * `tests/unit/infrastructure/http/middlewares/rate-limit-build.test.ts`.
 */
import { cartRateLimits } from '@modules/cart/rate-limits';
import { budgetIn } from '@tests/rate-limit-budgets';

describe.each(['checkout', 'cart-merge'])('the %s budget', (namespace) => {
    it('counts every request, whatever it answered', () => {
        const budget = budgetIn(cartRateLimits, namespace);

        expect(budget.skipSuccessfulRequests).toBeUndefined();
        expect(budget.skip).toBeUndefined();
    });
});
