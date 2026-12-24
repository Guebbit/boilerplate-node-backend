---
source: shared/rules/rate-limits.yaml
source_sha256: a887e2854a54e1567b00125786a599d36efc1d8d622676f350bac7602a9972e9
context_sha256: 2a88736e3f167c159c4f844ecb84b950245555befd2e88bf24e18c9e7663c3bc
generated_at: 2026-12-24T23:28:49.499487+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/rate-limits.yaml

## Purpose
Declares the kernel's rate-limit budgets as data: the browsing ("global") brake, the api-key brake and the image-upload brake. It is a source file for code generation, not a runtime config. Modules can declare their own budgets in their `module.yaml` under `rateLimits:`, using the same fields.

## Key elements
Each entry under `rateLimits:` is keyed by its `namespace` in camelCase. Fields: `name`, `namespace`, `environmentVariable`, `defaultMax`, `windowMs`, `bounds` (prose description of what the budget covers) and `audited`.

- **`global`** (namespace `global`): browsing brake, env `NODE_RATE_LIMIT_MAX`, default 100. It covers every request. A request carrying a valid api-key is refunded when it ends and counts against that key instead. A fake key gets no refund, and a personal token never does. `audited: false`.
- **`apiKey`** (namespace `api-key`): requests authenticated by an api-key or personal token. It is keyed on the credential, not the address, so each token has its own bucket. Env `NODE_API_KEY_RATE_LIMIT_MAX`, default 120. `audited: first`.
- **`uploads`** (namespace `uploads`): routes that accept an image upload. It exists because image processing (the `worker.image.digest` pipeline) is CPU-bound. Env `NODE_UPLOAD_RATE_LIMIT_MAX`, default 20. `audited: true`.

Field semantics:
- `windowMs` is in milliseconds, or `shared` to use `NODE_RATE_LIMIT_WINDOW_MS`. All three entries use `shared`.
- `audited` is `true` (every refusal is stored), `false`, or `first` (the first refusal per key per window is stored and the rest are log lines).

## Relationships
- `shared/contracts/openapi.root.yaml` is the only listed graph neighbor. Nothing in this file's content references it directly, so no interaction is visible here.

## Notes
- Not read at boot. Editing the YAML has no effect until you run `npm run regenerate`, which generates the code that enforces these budgets. The key generators, success criteria and skip logic stay in code rather than in this file.
- The `apiKey` entry stores only the first refusal per window because an over-limit key refuses every request until the window ends. Storing each refusal would add a write per request.
- The `global` budget is address-keyed, while `apiKey` is credential-keyed. This keeps partners behind a shared NAT or CDN from spending each other's allowance.
