/**
 * @module
 * In any module: its rate-limit budgets as data (`RateLimitBudget`, listed on `module.ts`'s
 * `rateLimits`), turned into middleware by the one `buildRateLimiter` every module uses.
 * Here: a create budget per caller.
 * Delete it if: the module needs no budget (and its route mount).
 *
 * @see docs/understand/security.md#the-rate-limit-budgets
 */

import type { RequestHandler } from 'express';
import type { RateLimitBudget } from '@types';
import { buildRateLimiter, ACCOUNT_KEYING } from '@infrastructure/http/middlewares/rate-limit';
import { notesRateLimitData } from './rate-limits.generated';

/**
 * Notes one account may create per window. Keyed on the account, not the address: the route is
 * signed in, and an address-keyed budget would let one noisy account starve everyone behind the
 * same address. A successful create spends it — the abuse is a well-formed write repeated.
 */
const CREATE_NOTE_BUDGET: RateLimitBudget = {
    ...notesRateLimitData.noteCreate,
    ...ACCOUNT_KEYING
};

/** The budget for `POST /notes` — see {@link CREATE_NOTE_BUDGET}. */
export const createNoteLimiter: RequestHandler = buildRateLimiter(CREATE_NOTE_BUDGET);

/** This module's declared budgets — listed on `./module.ts`'s `rateLimits`. */
export const notesRateLimits: readonly RateLimitBudget[] = [CREATE_NOTE_BUDGET];
