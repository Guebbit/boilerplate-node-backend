---
source: src/infrastructure/runtime/provider-registry.ts
generated_at: 2026-12-14T10:55:41.936756+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/runtime/provider-registry.ts

## Purpose
A small, generic "name in, implementation out" registry used behind several provider seams (antibot, analytics, OAuth, per the module doc). It only stores and looks up. Whether an unknown name throws or resolves to `undefined` is left to each caller.

## Key elements
- **`ProviderRegistry<T>`**: the interface every registry exposes.
  - `register(name, provider)` adds or overrides an entry (overriding is the test use case).
  - `names()` lists registered names in insertion order.
  - `resolve(name)` returns the implementation, or `undefined` if none is registered.
- **`createProviderRegistry(initial?)`**: builds a private registry backed by a new `Map`, seeded from a `Record<string, T>`. `T` is unconstrained. It can be a plain implementation or a lazy factory such as `() => OAuthProvider | undefined`. The registry never invokes `T`.
- **`createSharedProviderRegistry(name, initial?)`**: builds a registry whose map is stored on `globalThis`. The slot key is `Symbol.for("boilerplate-node-backend.provider-registry.<name>")`. Every copy of the module in the process therefore sees the same entries for a given `name`. `initial` is applied only by the call that first creates the map.
- **`requireProvider(registry, variable, name, developmentNames?)`**: strict resolution. It returns the provider, or throws an `Error` for an unknown name.
  - The message is `Unknown <variable>: "<name>". Allowed: <names>.`
  - If `name` is in `developmentNames`, the message instead says it is a development double loaded only when `NODE_ENV=development`.
- `registryOver` (private): wraps a `Map` in the `ProviderRegistry` interface. Both factories use it.

## Relationships
The neighbor files below are, per the module doc, the consumers of this seam. Only the doc comments in this file describe them, and the exact wiring lives in those files.
- `src/infrastructure/adapters/antibot-providers/index.ts` and `src/infrastructure/observability/analytics/index.ts`: strict-resolution ports. Per the docs, `requireProvider` serves these, and the app tier probes it at boot so a typo fails at startup.
- `src/modules/account/oauth/providers/index.ts`: the lenient case. Unknown or unconfigured names resolve to `undefined`, and entries can be lazy factories.
- `src/infrastructure/adapters/mail-transports.ts` and `src/infrastructure/adapters/pinned-https.ts`: related through the dependency graph. The comments mention a "mail log" double and the `smtp` / `log` names, which fit the mail transports.
- `tests/unit/infrastructure/runtime/provider-registry.test.ts`: unit tests for this module.
- `src/infrastructure/runtime/settle.ts`: a graph neighbor. This file contains no visible interaction with it.

## Notes
- Choosing between throwing and returning `undefined` is deliberate. An unknown antibot or analytics name must not silently downgrade a security control, so those callers use `requireProvider`. OAuth callers use plain `resolve()`.
- Use the shared variant when doubles are registered before the app loads, for example by development doubles or jest `setupFiles`. `jest.resetModules` and `isolateModules` re-evaluate the module, which would leave a private map empty.
- The shared registry's `initial` seed is ignored if the `globalThis` slot already exists.
- The shared registry follows the same `globalThis` pattern as the config store (`config/store.ts`).
