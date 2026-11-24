/**
 * @module
 * The rate-limit budgets a SCRIPT driving this API needs, as opposed to a person browsing it.
 *
 * Two callers, one reason: `scenarios/run-server.ts` serves the paired e2e suite, and
 * `scenarios/apply.ts` drives several hundred requests of its own to build the shop's history.
 * Both arrive from a single address in seconds, which every rung of the anti-automation ladder is
 * built to refuse — and a refusal lands on whatever request happened to be next, so the failure
 * reads as "login is broken" rather than "out of allowance".
 *
 * EVERY budget, not just the global one: each rung carries its own, and one left at its human
 * default throttles a script exactly as the global one would.
 *
 * Never for a deployment. Both callers refuse a deployment — `run-server.ts` binds loopback with
 * throwaway secrets, and `apply.ts`'s first gate is `isRelaxedEnvironment()`.
 *
 * @see docs/understand/security.md#the-rate-limit-budgets
 */

/**
 * What each budget is raised to.
 *
 * Far above the suites' own `1000` because of `run-server.ts`: ONE process serves the paired e2e
 * suite end to end, so its counters accumulate across every spec inside a sixty-second window,
 * and building the shop is several hundred requests before the first spec has even started.
 * `apply.ts` is the short-lived half and would be happy with far less.
 */
const SCRIPTED_MAX = '100000';

/**
 * Count IN MEMORY, never in the deployment's Redis.
 *
 * Two directions, both wrong without this. A seeder sharing the live buckets SPENDS a real
 * visitor's allowance — several hundred requests from the host, against a budget sized for one
 * person. And it inherits what everyone else already spent, so the build dies on a 429 earned by
 * traffic that was not its own. A counter that lives and dies with the process is the only one
 * that describes the process.
 *
 * Blank rather than absent: a blank value set before dotenv runs beats the `.env` file's own
 * limits URL, which an unset variable could not.
 */
const PRIVATE_COUNTERS = { NODE_RATE_LIMIT_REDIS_URL: '' };

/**
 * Every rate-limit variable a scripted driver trips — every budget in the app
 * (`tests/cross-cutting/rate-limit-budgets.test.ts` asserts this list stays that complete),
 * except `NODE_MFA_CHALLENGE_MAX`: sized to a live challenge's own lifetime, not to request
 * volume, and no scripted driver holds a challenge open long enough to trip it.
 */
const RAISED_RATE_LIMIT_ENV_VARS = [
    'NODE_RATE_LIMIT_MAX',
    'NODE_AUTH_RATE_LIMIT_MAX',
    'NODE_AUTH_RATE_LIMIT_ADDRESS_MAX',
    'NODE_AUTH_RATE_LIMIT_BLOCK_MAX',
    'NODE_AUTH_RATE_LIMIT_DEVICE_MAX',
    'NODE_AUTH_RATE_LIMIT_SIGNED_IN_MAX',
    'NODE_SIGNUP_RATE_LIMIT_MAX',
    'NODE_SIGNUP_RATE_LIMIT_ADDRESS_MAX',
    'NODE_SIGNUP_RATE_LIMIT_BLOCK_MAX',
    'NODE_RESET_RATE_LIMIT_MAX',
    'NODE_RESET_RATE_LIMIT_ADDRESS_MAX',
    'NODE_RESET_RATE_LIMIT_BLOCK_MAX',
    'NODE_SUBMISSION_RATE_LIMIT_MAX',
    'NODE_SUBMISSION_RATE_LIMIT_EMAIL_MAX',
    'NODE_SUBMISSION_RATE_LIMIT_BLOCK_MAX',
    'NODE_UPLOAD_RATE_LIMIT_MAX',
    'NODE_PAYMENT_WEBHOOK_RATE_LIMIT_MAX',
    /**
     * `shop-history.ts` runs the `customer` account through a dozen `checkoutAndPay`s in one
     * process — well past the human-sized 5-per-hour confirm budget — and one declined card on
     * top of it. Without these four, the flow throws on its own retried-card case every run.
     */
    'NODE_PAYMENT_CONFIRM_RATE_LIMIT_MAX',
    'NODE_PAYMENT_DECLINE_RATE_LIMIT_MAX',
    'NODE_PAYMENT_DECLINE_BLOCK_RATE_LIMIT_MAX',
    'NODE_PAYMENT_INTENT_RATE_LIMIT_MAX',
    'NODE_INVOICING_RATE_LIMIT_MAX',
    'NODE_ORDER_EXPORT_RATE_LIMIT_MAX',
    'NODE_ORDER_NOTE_RATE_LIMIT_MAX',
    'NODE_CHECKOUT_RATE_LIMIT_MAX',
    'NODE_MAIL_RECIPIENT_RATE_LIMIT_MAX',
    'NODE_RETURNS_RATE_LIMIT_MAX',
    'NODE_EXAMPLE_RATE_LIMIT_MAX',
    'NODE_CART_MERGE_RATE_LIMIT_MAX',
    'NODE_API_KEY_RATE_LIMIT_MAX',
    'NODE_PASSWORD_CHECK_RATE_LIMIT_MAX',
    'NODE_PASSWORD_CHECK_RATE_LIMIT_BLOCK_MAX',
    'NODE_MFA_SEND_MAX',
    'NODE_MFA_ACCOUNT_SEND_MAX'
];

/** Every budget raised to {@link SCRIPTED_MAX}, plus {@link PRIVATE_COUNTERS}. */
export const SCRIPTED_RATE_LIMITS: Readonly<Record<string, string>> = {
    ...Object.fromEntries(RAISED_RATE_LIMIT_ENV_VARS.map((key) => [key, SCRIPTED_MAX])),
    ...PRIVATE_COUNTERS
};

/**
 * Budgets the LIVE run's specs read for real, so the live entry leaves them at the deployment's own
 * value. The rest of {@link SCRIPTED_RATE_LIMITS} is raised, because the shop is now built inside
 * the serving process and its limiters read their budgets once, at import.
 *
 *   NODE_SUBMISSION_RATE_LIMIT_MAX, _EMAIL_MAX, _BLOCK_MAX
 *       vi3-a-guest-writes-to-the-shop: the sixth contact message must be refused by the real budget
 *       (the demo run stubs the 429; a live run has no stub).
 *   NODE_MFA_SEND_MAX, NODE_MFA_ACCOUNT_SEND_MAX
 *       ac16-two-factor-awkward-edges and ac24-someone-is-guessing-my-codes: both sign in to an
 *       emailed challenge over and over and read the real limit of the codes it may send.
 *
 * `NODE_MFA_CHALLENGE_MAX` (the same two specs' guess limit) is not raised in the first place.
 * A new live spec that asserts a real 429 adds its budget here, with its name.
 */
export const LIVE_SPEC_BUDGETS: readonly string[] = [
    'NODE_SUBMISSION_RATE_LIMIT_MAX',
    'NODE_SUBMISSION_RATE_LIMIT_EMAIL_MAX',
    'NODE_SUBMISSION_RATE_LIMIT_BLOCK_MAX',
    'NODE_MFA_SEND_MAX',
    'NODE_MFA_ACCOUNT_SEND_MAX'
];

/**
 * What the live entry raises: every budget of {@link SCRIPTED_RATE_LIMITS} but {@link LIVE_SPEC_BUDGETS}.
 * Without {@link PRIVATE_COUNTERS}: a live run's counters stay in its Redis, where a restore clears them.
 */
export const LIVE_RATE_LIMITS: Readonly<Record<string, string>> = Object.fromEntries(
    RAISED_RATE_LIMIT_ENV_VARS.filter((key) => !LIVE_SPEC_BUDGETS.includes(key)).map((key) => [
        key,
        SCRIPTED_MAX
    ])
);

/**
 * Bank transfer at checkout, which `GET /payments/methods` offers only where a deployment names
 * both of the first two — and the `shop` scenario's `order.awaitingTransfer` guarantee needs it offered.
 *
 * Fictional values: nobody can send money to a demo. A deployment that names its own in `.env`
 * keeps them, since both callers apply these only where nothing is set.
 */
export const DEMO_BANK_TRANSFER: Readonly<Record<string, string>> = {
    NODE_BANK_TRANSFER_BENEFICIARY: 'Guebbit Demo Shop',
    NODE_BANK_TRANSFER_IBAN: 'IT60X0542811101000000123456',
    NODE_BANK_TRANSFER_BIC: 'UNCRITMM'
};
