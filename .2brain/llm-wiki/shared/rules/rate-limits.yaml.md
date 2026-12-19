---
source: shared/rules/rate-limits.yaml
generated_at: 2026-12-19T04:37:25.313542+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/rate-limits.yaml

## Purpose
Declares the kernel's rate-limit budgets as data: the browsing ("global") brake, the api-key brake and the image-upload brake. It isn't read at boot. `npm run regenerate` generates a TypeScript rate-limits file from it, written to the `src/infrastructure/http/middlewares/` directory. Key generators, success counting and skip logic stay in code (`rate-limit.ts`).

## Key elements
Entries sit under `rateLimits:`, keyed by the camelCase form of their `namespace`. Each entry has these fields:
- `name`: human-readable label.
- `namespace`: the namespace string, kebab-case (`api-key`).
- `environmentVariable`: env var that overrides the max.
- `defaultMax`: the default request budget.
- `windowMs`: milliseconds, or `shared` to use `NODE_RATE_LIMIT_WINDOW_MS`.
- `bounds`: prose describing what the limit covers.
- `audited`: `true` (every refusal is stored), `false`, or `first` (only the first refusal per key per window is stored, the rest are log lines).

Entries:

| Key | Env var | Default max | Window | Audited |
|---|---|---|---|---|
| `global` | `NODE_RATE_LIMIT_MAX` | 100 | shared | `false` |
| `apiKey` | `NODE_API_KEY_RATE_LIMIT_MAX` | 120 | shared | `first` |
| `uploads` | `NODE_UPLOAD_RATE_LIMIT_MAX` | 20 | shared | `true` |

- `global` covers every request. A request carrying a valid api-key is refunded once it ends and counts against that key instead. A fake key earns no refund.
- `apiKey` is keyed on the credential, not the address. A partner behind one NAT is one caller, and ten partners behind one CDN are ten.
- `uploads` covers routes that accept an image upload. The `worker.image.digest` image processing is CPU-bound, so this brake is separate from the global one.

## Relationships
- `src/modules/notes/module.ts`: the file header says a module's own budgets are declared under `rateLimits:` in its `module.yaml`, using the same fields as this file. Nothing else in this file shows a direct interaction with the notes module.
- `shared/rules/defaults.yaml`: it sits alongside this file in `shared/rules/`. Nothing in this file shows a direct interaction with it.

## Notes
- Editing this file has no effect until `npm run regenerate` rewrites the generated TypeScript file. Don't edit that output by hand.
- Every entry uses `windowMs: shared`, so one env var, `NODE_RATE_LIMIT_WINDOW_MS`, sets the window for all three.
- `audited: first` on `apiKey` is deliberate. A key over its limit is refused until the window ends, so one stored row per key and window is enough. Storing every refusal would mean a write per request.
