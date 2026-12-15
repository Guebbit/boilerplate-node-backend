---
source: scenarios/rate-limits.ts
source_sha256: af3fb077c2290db8f1272a37ad8e6146724c92ce53fced42ed6e37d1ed356f54
context_sha256: 58e216775a4a12b6ec0b5fc32f189dbeca5a73ffdacf4b5371a80e9180a1501f
generated_at: 2026-12-14T09:52:00.186569+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/rate-limits.ts

## Purpose
Defines the rate-limit environment overrides a scripted driver (the e2e server runner, the live runner) needs, as opposed to a person browsing. A script hits the API from a single address within seconds, which every rung of the anti-automation ladder refuses. A refusal lands on an arbitrary request and looks like "login is broken". This file raises every budget, not just the global one. It is never meant for a deployment.

## Key elements
- `SCRIPTED_RATE_LIMITS` (exported): a map of every rate-limit environment variable set to `'100000'` (`SCRIPTED_MAX`), plus `NODE_RATE_LIMIT_REDIS_URL: ''`. It is used when the server runner serves the paired e2e suite.
- `LIVE_SPEC_BUDGETS` (exported): `NODE_MFA_SEND_MAX` and `NODE_MFA_ACCOUNT_SEND_MAX`. Live specs (ac16, ac24) read the real limits of these two, so the live entry leaves them alone.
- `LIVE_RATE_LIMITS` (exported): `SCRIPTED_RATE_LIMITS`' raised variables minus `LIVE_SPEC_BUDGETS`, and without the private-counter override.
- `SCRIPTED_MAX` (internal): the raised value, `'100000'`. It is far above the suites' own `1000` because one process serves the whole e2e suite inside a sixty-second window.
- `PRIVATE_COUNTERS` (internal): a blank `NODE_RATE_LIMIT_REDIS_URL`, so counters live in memory rather than in the deployment's Redis.
- `RAISED_RATE_LIMIT_ENV_VARS` (internal): the list of environment variable names, built at module load from the shared rules and the module descriptors (see Relationships), minus `NODE_MFA_CHALLENGE_MAX`.

## Relationships
- `src/infrastructure/config/shared-rules/load.ts` and `rate-limits.ts`: `loadSharedRules('rate-limits', rateLimitsSchema)` reads the app-wide rate-limit budgets from the shared rules data.
- `scripts/docs/module-descriptor.ts` and `scripts/modules-on-disk.ts`: `readAllModuleDescriptors(MODULES_ROOT)` reads each module's declared `rateLimits`.
- `scenarios/run-server.ts`: the caller the file is written for. It serves the e2e suite from one process and needs the scripted budgets.
- `scenarios/run-live.ts`: the live entry, which uses the live variant that leaves the MFA send budgets at the deployment's value.
- `tests/unit/scenarios/rate-limits.test.ts`: the unit test for these exports.

## Notes
- Names are read from the declared data, not from `enabledModules`. Importing modules builds their limiters, and a limiter reads its budget once at import, so the names must be known before that import. Modules that are on disk but not enabled are raised too, which does nothing.
- `NODE_MFA_CHALLENGE_MAX` is excluded everywhere. It is sized to a live challenge's lifetime, not request volume, and no scripted driver holds a challenge open long enough to trip it.
- The Redis URL is blanked rather than left unset. A blank value set before dotenv runs beats the `.env` file's limits URL, which an unset variable could not.
- Private in-memory counters keep a seeder from spending a real visitor's allowance and from inheriting what others already spent.
- A new live spec that asserts a real 429 should add its budget to `LIVE_SPEC_BUDGETS`.
- Details are in `docs/understand/security.md#the-rate-limit-budgets`.
