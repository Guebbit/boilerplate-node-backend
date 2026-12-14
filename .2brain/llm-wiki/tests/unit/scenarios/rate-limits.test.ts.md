---
source: tests/unit/scenarios/rate-limits.test.ts
source_sha256: 51df60117f8cd823a91124eb2fa8116ca1d86f3cecf34202bcf5f97e8b7f308f
context_sha256: c3f9e2ca6fa6479d886931811cb865622f5a97f44ee034aaac1b93fac63150a6
generated_at: 2026-12-14T09:18:31.609465+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/rate-limits.test.ts

## Purpose
Unit test guarding the live entry's rate-limit exclusions defined in `scenarios/rate-limits.ts`. It makes sure a renamed or removed budget fails here rather than silently starting to be raised in the live run.

## Key elements
- `realBudgetVariables`: a `Set` of every real budget environment variable, collected from each enabled module's `rateLimits` (if any) plus `INFRASTRUCTURE_RATE_LIMITS`.
- Test "keeps every excluded budget one that exists and one the scripted run raises": every name in `LIVE_SPEC_BUDGETS` must be a real budget variable and a key of `SCRIPTED_RATE_LIMITS`.
- Test "raises every declared budget but the challenge guess limit": the keys of `SCRIPTED_RATE_LIMITS` (minus `NODE_RATE_LIMIT_REDIS_URL`) must equal the real budget variables (minus `NODE_MFA_CHALLENGE_MAX`), compared sorted.
- Test "raises every other scripted budget, and leaves the excluded ones alone": the keys of `LIVE_RATE_LIMITS` must equal the `SCRIPTED_RATE_LIMITS` keys minus `NODE_RATE_LIMIT_REDIS_URL` and minus anything in `LIVE_SPEC_BUDGETS`.
- Test "keeps the counters in Redis, where a restore clears them": `LIVE_RATE_LIMITS` must not contain `NODE_RATE_LIMIT_REDIS_URL`.

## Relationships
- `scenarios/rate-limits.ts` (imported as `@scenarios/rate-limits`): supplies `LIVE_RATE_LIMITS`, `LIVE_SPEC_BUDGETS` and `SCRIPTED_RATE_LIMITS`, the objects under test.
- `src/infrastructure/http/middlewares/rate-limit.ts`: supplies `INFRASTRUCTURE_RATE_LIMITS`, the infrastructure-owned budgets treated as ground truth.
- `src/modules.ts`: supplies `enabledModules`, whose `rateLimits` are the module-owned ground truth.

## Notes
- `NODE_MFA_CHALLENGE_MAX` (the challenge guess limit) is the only real budget the scripted run deliberately does not raise.
- `NODE_RATE_LIMIT_REDIS_URL` appears in `SCRIPTED_RATE_LIMITS` but is not a budget. The tests filter it out of the budget comparisons, and `LIVE_RATE_LIMITS` must not contain it.
- Adding a new module or infrastructure budget will fail the second test until `SCRIPTED_RATE_LIMITS` raises it, or the exemption is added to this test.
