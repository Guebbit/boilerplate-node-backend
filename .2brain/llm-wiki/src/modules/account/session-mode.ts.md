---
source: src/modules/account/session-mode.ts
source_sha256: a9c004e0194dda7ea02c1c1750b59e3a0cf5438b6c154e299315fc7bd543eaef
context_sha256: 853f9ef5668c8bc94352bf8b0b01894c68911bbdc759d7d23e1e2b52c4005740
generated_at: 2026-12-29T06:24:40.678339+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session-mode.ts

## Purpose
Defines the two ways a deployment can keep people signed in. It is a dependency-free leaf module. The schema (a row's `mode`), the configuration (`NODE_SESSION_MODE`) and the session strategies can all refer to the same set of modes without importing each other. The file points to `docs/understand/sessions.md#which-one-to-pick` for guidance on choosing a mode.

## Key elements
- `SESSION_MODES` is a readonly tuple, `['jwt', 'cookie']`.
  - `jwt` uses a short access token plus a rotating refresh token. It is the default.
  - `cookie` uses one random session id, stored hashed, in an HttpOnly cookie or a `ses_…` bearer.
- `SessionMode` is the union type derived from `SESSION_MODES`, so it is `'jwt' | 'cookie'`.

## Relationships
The file has no imports, and the code shown does not reference the neighbors listed for it. The module comment names three consumers: the schema (a row's `mode`), the `NODE_SESSION_MODE` configuration, and the strategies. These most plausibly correspond to `model.ts`/`repository.ts`, `session/config.ts` and `session/strategy.ts`, but the file itself doesn't confirm that mapping.

## Notes
- It is kept as a leaf on purpose. Adding imports here would bring back the circular-dependency problem it exists to avoid.
- To add a mode, extend the `SESSION_MODES` tuple. `SessionMode` updates automatically.
