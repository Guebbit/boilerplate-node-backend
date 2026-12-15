---
source: tests/unit/scenarios/rate-limits.test.ts
source_sha256: 51df60117f8cd823a91124eb2fa8116ca1d86f3cecf34202bcf5f97e8b7f308f
context_sha256: c3f9e2ca6fa6479d886931811cb865622f5a97f44ee034aaac1b93fac63150a6
generated_at: 2026-12-14T14:03:40.427941+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/rate-limits.test.ts

## Purpose
Unit test guarding the live entry's rate-limit exclusions defined in `scenarios/rate-limits.ts`. It ensures the budgets a live spec reads for real stay consistent with the budgets the app actually declares, so a renamed or removed budget fails here instead of silently being raised.

## Key elements
- `realBudgetVariables` — a set of every budget environment variable, collected from each enabled module's `rateLimits` and from `INFRASTRUCTURE_RATE_LIMITS`.
- Test: excluded budgets exist and are scripted — each name in `LIVE_SPEC_BUDGETS` must be in `realBudgetVariables` and be a key of `SCRIPTED_RATE_LIMITS`.
- Test: scripted run covers all declared budgets — the keys of `SCRIPTED_RATE_LIMITS` (minus `NODE_RATE_LIMIT_REDIS_URL`) must equal `realBudgetVariables` (minus `NODE_MFA_CHALLENGE_MAX`, the challenge guess limit), compared sorted.
- Test: `LIVE_RATE_LIMITS` is the scripted set minus `LIVE_SPEC_BUDGETS` and minus `NODE_RATE_LIMIT_REDIS_URL`.
- Test: `LIVE_RATE_LIMITS` does not contain `NODE_RATE_LIMIT_REDIS_URL`, so counters stay in Redis, where a restore clears them.

## Relationships
- `scenarios/rate-limits.ts` — supplies `LIVE_RATE_LIMITS`, `LIVE_SPEC_BUDGETS` and `SCRIPTED_RATE_LIMITS`, the values under test.
- `src/infrastructure/http/middlewares/rate-limit.ts` — supplies `INFRASTRUCTURE_RATE_LIMITS`, the infrastructure-owned budgets.
- `src/modules.ts` — supplies `enabledModules`, whose `rateLimits` entries are the module-owned budgets.

## Notes
- `NODE_MFA_CHALLENGE_MAX` is the only real budget the scripted run intentionally does not raise.
- `NODE_RATE_LIMIT_REDIS_URL` is a key in `SCRIPTED_RATE_LIMITS` but is not a budget, so the tests filter it out of the comparisons. It is also kept out of `LIVE_RATE_LIMITS`.
- Budget identity is the `environmentVariable` string, so a rename on the source side breaks these assertions.
