---
source: shared/rules/rate-limits.yaml
source_sha256: 5c4bbe51fc2d1de42a34ff8230ae2ba71b20c4c2862aa604988fa3b81d38db83
context_sha256: bce66b8d9f119002761a8629bdcb03da19dd013343f30bb3eb90c7362da401bd
generated_at: 2026-12-14T10:24:01.560217+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/rate-limits.yaml

## Purpose
Declares the kernel's rate-limit budgets as data: the browsing (global) brake, the api-key brake and the upload brake. It is a source file for code generation, not read at boot. Modules declare their own budgets in their `module.yaml` under `rateLimits:` using the same fields.

## Key elements
Each entry under `rateLimits:` is keyed by its `namespace` in camelCase.

- `global` (namespace `global`): browsing brake. Env var `NODE_RATE_LIMIT_MAX`, default 100, shared window, `audited: false`. It applies to every request. A request with a valid api-key is refunded once it ends and is counted against that key instead. A fake key does not earn the refund.
- `apiKey` (namespace `api-key`): requests authenticated by an api-key, keyed on the credential rather than the address. Env var `NODE_API_KEY_RATE_LIMIT_MAX`, default 120, shared window, `audited: first`.
- `uploads` (namespace `uploads`): routes that accept image uploads, which feed the CPU-bound `worker.image.digest` pipeline. Env var `NODE_UPLOAD_RATE_LIMIT_MAX`, default 20, shared window, `audited: true`.

Field semantics (from the header comments):
- `windowMs`: milliseconds, or `shared` to use `NODE_RATE_LIMIT_WINDOW_MS`.
- `audited`: `true` stores every refusal. `false` stores none. `first` stores the first refusal of a key per window and logs the rest.
- `bounds`: prose description of what the budget covers.

## Relationships
- `shared/cases/rate-limit-keys.cases.yaml` and `src/modules/account/module.ts` are graph neighbors. The file's content does not show how they interact with it.

## Notes
- This file is the source for generated code, so edit it and regenerate with `npm run regenerate`. Edits to the generated output would be overwritten.
- Key generators, success counting and skip logic are not in this file. They stay in code.
- `apiKey` uses `audited: first` because a key over its limit is refused on every request until the window ends. One stored row per key and window records that, and storing every refusal would add a write per request.
- Every entry currently uses the `shared` window.
