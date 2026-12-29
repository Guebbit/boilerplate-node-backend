---
source: shared/rules/rate-limits.yaml
source_sha256: a887e2854a54e1567b00125786a599d36efc1d8d622676f350bac7602a9972e9
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T05:12:22.887765+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/rate-limits.yaml

## Purpose
Declares the kernel's rate-limit budgets as data: the browsing brake (`global`), the api-key brake (`apiKey`) and the upload brake (`uploads`). It keeps budget values (names, env vars, defaults, windows, audit mode) in one declarative place, separate from the behavior code. Modules declare their own budgets in their `module.yaml` under `rateLimits:`, using the same fields.

## Key elements
Each entry under `rateLimits:` is keyed by its `namespace` in camelCase and has these fields: `name`, `namespace`, `environmentVariable`, `defaultMax`, `windowMs`, `bounds` (a prose description of what the budget covers) and `audited`.

- **`global`** ("Browsing (global)"): namespace `global`, env `NODE_RATE_LIMIT_MAX`, default 100. It covers every request. A request carrying a valid api-key is refunded and counted against that key instead. A fake key gets no refund. A personal token never gets one.
- **`apiKey`** ("Api-key requests"): namespace `api-key`, env `NODE_API_KEY_RATE_LIMIT_MAX`, default 120. It applies to requests authenticated by an api-key or personal token. It is keyed on the credential rather than the address, so each token has its own bucket. `audited: first`.
- **`uploads`** ("Image uploads"): namespace `uploads`, env `NODE_UPLOAD_RATE_LIMIT_MAX`, default 20. It applies to routes that accept an image upload, because image processing (the `worker.image.digest` pipeline) is CPU-bound. `audited: true`.

Field semantics:
- `windowMs` is in milliseconds, or `shared` to use `NODE_RATE_LIMIT_WINDOW_MS`. All three entries use `shared`.
- `audited`: `true` stores every refusal. `false` stores none. `first` stores the first refusal of a key per window and logs the rest.

## Relationships
The dependency graph shows no neighbors. The header comments name two related files:
- `npm run regenerate` reads this file and writes `src/infrastructure/http/middlewares/rate-limits.generated.ts`.
- `rate-limit.ts` keeps the code-side logic: key generators, what counts as a success, and what is skipped.
- Module `module.yaml` files hold per-module budgets in the same format.

## Notes
- This file is not read at boot. Editing it has no effect until you run `npm run regenerate`.
- Key generation, success counting and skip logic are not configurable here. Change them in `rate-limit.ts`.
- The `bounds` text is descriptive documentation. It sits beside the numeric settings and the file does not show it enforcing anything.
