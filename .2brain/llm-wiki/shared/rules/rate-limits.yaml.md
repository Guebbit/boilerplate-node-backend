---
source: shared/rules/rate-limits.yaml
source_sha256: a887e2854a54e1567b00125786a599d36efc1d8d622676f350bac7602a9972e9
context_sha256: 59c43667049aa00844e2707bba6cce5ea963cf62d2999245a9fce3724d071dc0
generated_at: 2026-12-29T05:59:20.829069+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/rate-limits.yaml

## Purpose
Declares the kernel's rate-limit budgets as data: the browsing ("global") brake, the api-key brake and the image-upload brake. It keeps budget values (names, namespaces, env vars, defaults, window, audit mode) in one declarative place. Modules declare their own budgets in their `module.yaml` under `rateLimits:` using the same fields.

## Key elements
Each entry sits under `rateLimits:`, keyed by its `namespace` in camelCase. Fields: `name`, `namespace`, `environmentVariable`, `defaultMax`, `windowMs`, `bounds` (prose description of what the budget covers), `audited`.

- `global` (namespace `global`): "Browsing (global)". Env var `NODE_RATE_LIMIT_MAX`, default 100. Covers every request. A request with a valid api-key is refunded once it ends and counts against that key instead. A fake key gets no refund, and a personal token never does. `audited: false`.
- `apiKey` (namespace `api-key`): "Api-key requests". Env var `NODE_API_KEY_RATE_LIMIT_MAX`, default 120. Applies to requests authenticated by an api-key or personal token, keyed on the credential rather than the address, so each token has its own bucket. `audited: first`.
- `uploads` (namespace `uploads`): "Image uploads". Env var `NODE_UPLOAD_RATE_LIMIT_MAX`, default 20. Covers routes that accept an image upload, whose processing (the `worker.image.digest` pipeline) is CPU-bound. `audited: true`.
- All three use `windowMs: shared`, meaning the value of `NODE_RATE_LIMIT_WINDOW_MS`. A number would be milliseconds.
- `audited` values: `true` stores every refusal, `false` stores none, and `first` stores the first refusal of a key per window and logs the rest.

## Relationships
- `shared/cases/rate-limit-keys.cases.yaml` is the related case file in the graph. This file doesn't reference it directly. Judging by its name, it covers rate-limit keys, which this file leaves to code.
- Per the header comments, `npm run regenerate` reads this file and writes `src/infrastructure/http/middlewares/rate-limits.generated.ts`.

## Notes
- The file is not read at boot. Editing it has no effect until `npm run regenerate` is run.
- Key generators, what counts as a success, and what is skipped are not in this file. They stay in code (`rate-limit.ts`).
- The `apiKey` entry is audited as `first` because a key over its limit refuses every request until the window ends. One stored row per key and window records that, and storing every refusal would add a write per request.
