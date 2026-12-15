---
source: tests/support/webhook-events.ts
source_sha256: d71ff06aab9dc93011275cf6a860c5c8a3ab96fe53f24267f7e286755adc4789
context_sha256: f2fe5eca317023e05cd05027aca39e33a92a7cdcd0317fc1bfbd300a879edccc
generated_at: 2026-12-14T13:34:20.021950+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/webhook-events.ts

## Purpose
Test helper that derives the list of webhook events the system declares by reading each module's `asyncapi.webhooks.yaml` fragment directly from disk. Tests therefore never hard-code event names: if a module is removed, its events drop out of the expectation just as they drop out of the contract. It uses relative imports only (like `paths.ts`) and never loads the app.

## Key elements
- `declaredWebhookEvents(moduleNames?)` is the only export. It takes an optional list of module names and defaults to every module folder in the checkout. For each module it reads the fragment, collects the keys of the YAML `channels` object, and returns all channel names as a sorted array. Modules without a fragment are skipped. A fragment with no `channels` contributes nothing.
- `fragmentOf(moduleName)` (private) builds `<MODULES_ROOT>/<module>/asyncapi.webhooks.yaml`. The file may not exist.
- `deployedModules()` (private) lists the directory entries under `MODULES_ROOT` and keeps only directories.

## Relationships
- `./paths` supplies `MODULES_ROOT`, which is the base for all fragment lookups.
- The neighbors below sit in the dependency graph and are the likely consumers of the event list. This file doesn't show how they use it:
  - `src/modules/webhooks/tests/contract/webhooks.contract.test.ts`
  - `src/modules/webhooks/tests/unit/catalog.test.ts`
  - `tests/cross-cutting/webhook-event-producers-core.test.ts`
  - `tests/unit/scripts/mutation/ci/waves.test.ts`

## Notes
- Reads are synchronous (`readFileSync`, `readdirSync`, `existsSync`) and parse with the `yaml` package.
- Passing explicit `moduleNames` limits the result to those modules. Names with no fragment are silently ignored rather than raising an error.
- The result uses `toSorted()`, so it depends on a runtime that supports it (Node 20+).
