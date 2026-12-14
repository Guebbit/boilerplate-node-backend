---
source: scenarios/rate-limits.ts
source_sha256: f45d26b93891523021227a74c0b68da278e95f55eecefe168c732f0c5f41e828
context_sha256: 58e216775a4a12b6ec0b5fc32f189dbeca5a73ffdacf4b5371a80e9180a1501f
generated_at: 2026-12-14T07:03:37.320443+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/rate-limits.ts

## Purpose
Defines the rate-limit environment overrides that scripted drivers of this API need, as opposed to human browsing. `scenarios/run-server.ts` serves the paired e2e suite from one address within seconds, which every rung of the anti-automation ladder would refuse. A refusal lands on whatever request comes next, so it looks like "login is broken". The file raises every budget, not just the global one, because any budget left at its human default throttles a script. It is never meant for a deployment.

## Key elements
- `SCRIPTED_MAX` (private): the value every budget is raised to, `'100000'`. It is far above the suites' own `1000` because one `run-server.ts` process serves the whole e2e suite and its counters accumulate within a sixty-second window.
- `PRIVATE_COUNTERS` (private): `{ NODE_RATE_LIMIT_REDIS_URL: '' }`. It forces in-memory counting so a script neither spends a real visitor's allowance nor inherits others' usage in the deployment's Redis.
- `RAISED_RATE_LIMIT_ENV_VARS` (private): the list of environment-variable names to raise. It is built from the shared `rate-limits` rules plus every module descriptor's `rateLimits`, taking each budget's `environmentVariable`, and excludes `NODE_MFA_CHALLENGE_MAX`.
- `SCRIPTED_RATE_LIMITS` (export): every budget in the list set to `SCRIPTED_MAX`, plus `PRIVATE_COUNTERS`.
- `LIVE_SPEC_BUDGETS` (export): budgets the live run's specs read for real, which the live entry leaves at the deployment's value. It is currently empty, because no live spec asserts a real 429.
- `LIVE_RATE_LIMITS` (export): the raised budgets minus `LIVE_SPEC_BUDGETS`, and without `PRIVATE_COUNTERS`.

## Relationships
- `src/infrastructure/config/shared-rules/load.ts` and `rate-limits.ts`: `loadSharedRules('rate-limits', rateLimitsSchema)` reads the globally declared budgets.
- `scripts/docs/module-descriptor.ts`: `readAllModuleDescriptors` supplies each module's `rateLimits`.
- `scripts/modules-on-disk.ts`: `MODULES_ROOT` is the directory scanned for module descriptors.
- `scenarios/run-server.ts`: the caller named in the module doc, which serves the paired e2e suite and needs the raised budgets.
- `scenarios/run-live.ts`: the live entry, which per the doc comments on the `LIVE_*` exports uses `LIVE_RATE_LIMITS`.
- `tests/unit/scenarios/rate-limits.test.ts`: the unit test for this module.

## Notes
- Budget names are read from YAML (`shared/rules/rate-limits.yaml` and each module's descriptor), not from `enabledModules`. Importing modules builds their limiters, and a limiter reads its budget once at import, so the names are needed before that import. A module that is on disk but not enabled is raised too, which has no effect.
- `NODE_MFA_CHALLENGE_MAX` is skipped because it is sized to a challenge's lifetime, not to request volume.
- `NODE_RATE_LIMIT_REDIS_URL` is blank rather than unset. A blank value set before dotenv runs beats the `.env` file's own URL, which an unset variable could not.
- The live entry keeps counters in its Redis, where a restore clears them, so it omits `PRIVATE_COUNTERS`.
- A new live spec that asserts a real 429 should add its budget to `LIVE_SPEC_BUDGETS`.
- See `docs/understand/security.md#the-rate-limit-budgets`.
