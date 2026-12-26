---
source: shared/rules/rate-limits.yaml
source_sha256: a887e2854a54e1567b00125786a599d36efc1d8d622676f350bac7602a9972e9
context_sha256: 4b14f774c3f19d53d91216819139101f801c385faf273f0b108a00dbfc68d457
generated_at: 2026-12-24T23:39:43.656291+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/rate-limits.yaml

## Purpose
Declares the kernel's rate-limit budgets as data: the browsing ("global") brake, the api-key brake and the image-upload brake. Modules declare their own budgets in their `module.yaml` under `rateLimits:`, using the same fields.

## Key elements
All entries sit under `rateLimits:`, keyed by camelCase `namespace`.
- `global` (namespace `global`): browsing brake over every request. Env var `NODE_RATE_LIMIT_MAX`, default 100, `windowMs: shared`, `audited: false`. A request with a valid api-key is refunded once it ends and counts against that key instead. A fake key earns no refund. A personal token never does.
- `apiKey` (namespace `api-key`): requests authenticated by an api-key or personal token. Keyed on the credential, not the address, so each token has its own bucket. Env var `NODE_API_KEY_RATE_LIMIT_MAX`, default 120, `windowMs: shared`, `audited: first`.
- `uploads` (namespace `uploads`): routes that accept an image upload. These feed the CPU-bound `worker.image.digest` pipeline. Env var `NODE_UPLOAD_RATE_LIMIT_MAX`, default 20, `windowMs: shared`, `audited: true`.
- Per-entry fields: `name`, `namespace`, `environmentVariable`, `defaultMax`, `windowMs`, `bounds` (prose on what the budget covers), `audited`.
- `windowMs` is either a number in milliseconds or `shared`, which means `NODE_RATE_LIMIT_WINDOW_MS`.
- `audited` is `true` (every refusal stored), `false`, or `first`. With `first`, the first refusal of a key per window is stored and the rest are log lines.

## Relationships
- `shared/cases/rate-limit-keys.cases.yaml` and `shared/contracts/openapi.root.yaml` are graph neighbors. The file content shows no direct reference to either, so no interaction is documented here.

## Notes
- The file is not read at boot. A generator (`npm run regenerate`) turns it into generated TypeScript, so edit this file and re-run the generator rather than hand-editing the output.
- Key generators, what counts as a success and what is skipped stay in code, not in this file.
- All three budgets use the shared window, so `NODE_RATE_LIMIT_WINDOW_MS` changes all of them together.
- The `global` budget is address-keyed. `apiKey` is credential-keyed. The refund on `global` is what keeps partners behind a shared exit address from spending each other's allowance.
