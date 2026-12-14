---
source: shared/rules/rate-limits.yaml
generated_at: 2026-12-14T07:34:01.095593+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/rate-limits.yaml

## Purpose
Declares the kernel's rate-limit budgets as data: the browsing brake (`global`), the api-key brake (`apiKey`) and the upload brake (`uploads`). It is not read at boot. `npm run regenerate` turns it into generated TypeScript under `src/infrastructure/http/middlewares/`. Key generators, what counts as a success and what is skipped stay in code (`rate-limit.ts`).

## Key elements
Each entry sits under `rateLimits:`, keyed by its `namespace` in camelCase. The fields are `name`, `namespace`, `environmentVariable`, `defaultMax`, `windowMs`, `bounds` and `audited`.

- **`global`** (`global`): "Browsing (global)". It covers every request across the whole surface. Env var `NODE_RATE_LIMIT_MAX`, default 100, `audited: false`. A request with a valid api-key is refunded once it ends and counts against that key instead. A fake key does not earn the refund.
- **`apiKey`** (`api-key`): "Api-key requests". It is keyed on the credential, not the address. Env var `NODE_API_KEY_RATE_LIMIT_MAX`, default 120, `audited: first`.
- **`uploads`** (`uploads`): "Image uploads". It covers routes that accept an image upload, which feed the CPU-bound `worker.image.digest` pipeline. Env var `NODE_UPLOAD_RATE_LIMIT_MAX`, default 20, `audited: true`.

Field semantics:
- `windowMs` is in milliseconds, or `shared` to use `NODE_RATE_LIMIT_WINDOW_MS`. All three entries use `shared`.
- `audited` is `true` (every refusal is stored), `false`, or `first`. With `first`, the first refusal of a key per window is stored and the rest are log lines.
- `bounds` is a prose description of what the budget covers.

## Relationships
- `src/modules/notes/module.ts` is a graph neighbor. The file content does not show a direct interaction.
- `shared/rules/defaults.yaml` is a graph neighbor. The file content does not show a direct interaction.

## Notes
- Editing this file has no effect until `npm run regenerate` rewrites the generated TypeScript. Do not edit the generated output by hand.
- Behavior that is not data, such as key generation, success counting and skipping, must be changed in `rate-limit.ts`.
- A module's own budgets are declared separately in its `module.yaml` under `rateLimits:`, with the same fields as this file.
- The `apiKey` brake uses `audited: first` because a key over its limit is refused until the window ends. One stored row per key and window records that, and storing every refusal would add a write per request.
