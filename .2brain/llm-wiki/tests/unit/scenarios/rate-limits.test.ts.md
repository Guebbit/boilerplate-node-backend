---
source: tests/unit/scenarios/rate-limits.test.ts
source_sha256: 0cbbc87f7a320a49926e81204ae7e8fff1140b84c45547de117fedb0fe03fb40
context_sha256: c3f9e2ca6fa6479d886931811cb865622f5a97f44ee034aaac1b93fac63150a6
generated_at: 2026-12-24T23:43:20.922738+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/rate-limits.test.ts

## Purpose
Unit test that guards the live entry's rate-limit configuration in `scenarios/rate-limits.ts`. It makes sure the budgets a live spec reads for real actually exist, so a renamed or removed budget fails here instead of silently starting to be raised.

## Key elements
- `realBudgetVariables`: a `Set` of every real budget environment variable. It combines each enabled module's `rateLimits` (`environmentVariable`) with `INFRASTRUCTURE_RATE_LIMITS`.
- Test 1, "keeps every excluded budget one that exists and one the scripted run raises": each name in `LIVE_SPEC_BUDGETS` must be in `realBudgetVariables` and must be a key of `SCRIPTED_RATE_LIMITS`.
- Test 2, "raises every declared budget but the challenge guess limit": the keys of `SCRIPTED_RATE_LIMITS`, minus `NODE_RATE_LIMIT_REDIS_URL`, must equal `realBudgetVariables` minus `NODE_MFA_CHALLENGE_MAX`. Both sides are sorted.
- Test 3, "raises every other scripted budget, and leaves the excluded ones alone": the keys of `LIVE_RATE_LIMITS` must equal the keys of `SCRIPTED_RATE_LIMITS`, minus `NODE_RATE_LIMIT_REDIS_URL` and minus everything in `LIVE_SPEC_BUDGETS`.

## Relationships
- `scenarios/rate-limits.ts` (imported as `@scenarios/rate-limits`): the module under test. It provides `LIVE_RATE_LIMITS`, `LIVE_SPEC_BUDGETS` and `SCRIPTED_RATE_LIMITS`.
- `src/infrastructure/http/middlewares/rate-limit.ts`: provides `INFRASTRUCTURE_RATE_LIMITS`, the infrastructure-owned budgets in the set of real budgets.
- `src/modules.ts`: provides `enabledModules`. Each module's optional `rateLimits` supplies the module-owned budgets.

## Notes
- Two names are special-cased. `NODE_RATE_LIMIT_REDIS_URL` is a key of `SCRIPTED_RATE_LIMITS` but is not treated as a budget. `NODE_MFA_CHALLENGE_MAX` (the challenge guess limit) is a real budget that the scripted run intentionally does not raise.
- `LIVE_RATE_LIMITS` is the scripted set minus `LIVE_SPEC_BUDGETS`, so the excluded budgets keep their normal limits in the live run.
- Adding a new module or infrastructure budget fails test 2 until it is added to `SCRIPTED_RATE_LIMITS` (or deliberately exempted).
