---
source: src/infrastructure/runtime/provider-registry.ts
source_sha256: 5f9519a4eb156f5d055765d97bbd28d2d0cba26b1a347fa3685c02e882231d80
context_sha256: 2ba4f5a0d9250dd74bc04635663fdddf267921f9eec4dbe2cebeb5e4ad03c292
generated_at: 2026-12-14T08:04:02.580530+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/provider-registry.ts

## Purpose
A small, generic "name in, implementation out" registry used as the single seam behind interchangeable providers (antibot, analytics, OAuth, and mail transports/test doubles). It only stores and looks up. Whether an unknown name throws or returns `undefined` is left to each caller.

## Key elements
- `ProviderRegistry<T>`: interface with `register(name, provider)` (also used to override in tests), `names()` (insertion order), and `resolve(name)` (returns `T | undefined`).
- `registryOver(map)`: private helper that wraps a `Map` in the `ProviderRegistry` interface. Both factories use it.
- `createProviderRegistry(initial?)`: builds a registry with its own private map, seeded from a record.
- `createSharedProviderRegistry(name, initial?)`: builds a registry whose map is stored on `globalThis` under `Symbol.for("boilerplate-node-backend.provider-registry.<name>")`. Calls with the same `name` share one map, and `initial` is applied only by the call that creates it.
- `requireProvider(registry, variable, name, developmentNames?)`: strict resolver. It returns the provider or throws an `Error`. For an unknown name, the message is `Unknown <variable>: "<name>". Allowed: <names>.`. If the name is in `developmentNames`, the message says it is a development double loaded only when `NODE_ENV=development`.

## Relationships
The provided graph lists these neighbors, but the file itself has no imports. Based on its doc comments, it serves antibot, analytics, OAuth and mail/test-double registries.
- `src/infrastructure/adapters/antibot-providers/index.ts`, `src/infrastructure/observability/analytics/index.ts`, `src/infrastructure/adapters/mail-transports.ts`: the doc comments name antibot, analytics and mail doubles as users of this seam. Antibot and analytics use the throwing `requireProvider` policy.
- `tests/unit/infrastructure/runtime/provider-registry.test.ts`: unit tests for this module.
- `src/infrastructure/adapters/pinned-https.ts` and `src/infrastructure/runtime/settle.ts`: no interaction is visible in this file.

## Notes
- `T` is unconstrained and never invoked by the registry. OAuth stores lazy factories (`() => OAuthProvider | undefined`) so "configured" can change between calls.
- The shared registry exists so doubles registered before app load (by development doubles or jest `setupFiles`) survive `jest.resetModules` / `isolateModules`. A private map would come back empty after a module re-evaluation.
- `requireProvider` is meant to be probed at app boot, so a typo in a selector variable fails at startup rather than on the first request.
