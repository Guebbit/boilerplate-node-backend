---
source: src/infrastructure/runtime/provider-registry.ts
source_sha256: 5f9519a4eb156f5d055765d97bbd28d2d0cba26b1a347fa3685c02e882231d80
context_sha256: 5042523be8e95d6048b64df528f055fefa27387f13ff59ca8cee2a16d6fcb1ef
generated_at: 2026-12-19T06:14:59.168515+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/provider-registry.ts

## Purpose
A tiny generic "name in, implementation out" registry used as a common seam for antibot, analytics, OAuth and similar pluggable providers. It only stores and looks up. Whether an unknown name throws or resolves to `undefined` is left to each caller.

## Key elements
- **`ProviderRegistry<T>`** is the interface every registry exposes:
  - `register(name, provider)` adds an implementation, or overrides one in a test.
  - `names()` lists registered names in insertion order.
  - `resolve(name)` returns the implementation, or `undefined`.
- **`createProviderRegistry(initial?)`** builds a private registry backed by a new `Map`, seeded from a `Record<string, T>`. `T` is unconstrained. It can be a plain implementation or a lazy factory such as `() => OAuthProvider | undefined`. The registry never invokes `T`.
- **`createSharedProviderRegistry(name, initial?)`** builds a registry whose backing `Map` lives on `globalThis`. The slot is keyed by `Symbol.for("boilerplate-node-backend.provider-registry.<name>")`. Calls with the same `name` share one map. `initial` applies only to the call that creates the map.
- **`requireProvider(registry, variable, name, developmentNames?)`** is the strict resolver. It returns the provider or throws an `Error`.
  - A plain unknown name gives `Unknown <variable>: "<name>". Allowed: <names>.`
  - A name listed in `developmentNames` gets a message saying it is a development double, loaded only when `NODE_ENV=development`.
- `registryOver` is a private helper that wraps a `Map` in the `ProviderRegistry` shape. Both factories use it.

## Relationships
The neighbor files are the registry's consumers or related modules. The file itself imports nothing.
- `src/infrastructure/adapters/antibot-providers/index.ts`, `src/infrastructure/observability/analytics/index.ts` and `src/modules/account/oauth/providers/index.ts` correspond to the antibot, analytics and OAuth ports named in the docs. Antibot and analytics use the strict `requireProvider` path. OAuth tolerates unknown names.
- `src/infrastructure/adapters/mail-transports.ts` is likely a consumer too. The docs mention a "mail log" double and an `smtp` allowed name. The file content doesn't show how it uses the registry.
- `tests/unit/infrastructure/runtime/provider-registry.test.ts` covers this module.
- `src/infrastructure/adapters/pinned-https.ts` and `src/infrastructure/runtime/settle.ts` are graph neighbors, but this file doesn't reference them.

## Notes
- **Shared registries exist for test doubles.** Doubles are registered before the app loads, for example by development doubles or jest `setupFiles`. A private map would come back empty after `jest.resetModules` or `isolateModules` re-evaluates the module. The `globalThis` storage avoids that. The docs compare it to the config store's state in `src/infrastructure/config/store.ts`.
- **Failing fast is the intent.** The docs say the app tier probes `requireProvider` at boot, so a typo in a selector variable fails at startup instead of on the first request. Silently downgrading a security control is what this prevents.
- **`register` overwrites.** It uses `Map.set`, so re-registering a name replaces the earlier entry.
