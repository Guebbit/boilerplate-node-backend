---
source: tests/cross-cutting/locale-namespaces.test.ts
source_sha256: 6e2b767cbdd381f2cc5704d62046b06cc9f8de3fb735777fdbe6e8ccd8565b34
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T08:29:49.380371+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/locale-namespaces.test.ts

## Purpose
Guards locale ownership across modules. Each module ships its own dictionaries under `src/modules/<name>/locales/`, and `infrastructure` deep-merges them onto the shared dictionary at boot with last-writer-wins semantics. That merge can silently produce wrong copy, so this test catches two failure modes: a module shadowing a shared key, and two modules colliding on the same key. Language parity is checked in a separate cross-cutting locale-parity test.

## Key elements
- `SHARED_LOCALES`: the `shared/locales` folder under `REPO_ROOT`.
- `flatten(value, prefix)`: returns every dotted leaf key of a nested dictionary, e.g. `account.email.reset-request.subject`.
- `readDictionary(file)`: reads and parses a JSON dictionary.
- `moduleKeys()`: scans `MODULES_ROOT` and returns a `Map` of module name to the flattened keys of its English dictionary. Modules are discovered from disk, and modules without that dictionary are skipped.
- `CO_OWNED_NAMESPACES`: prefixes that more than one module may write into: `tasks.task-kind.`, `tasks.task-category.` and `validation.attributes.`.
- The `describe('locale namespaces across modules')` block has four tests:
  - **Canary:** `MODULES_ROOT` is non-empty and at least one module has a dictionary. It deliberately avoids pinning an exact count.
  - **No shadowing:** no module key may also exist in the shared English dictionary.
  - **No collisions:** no key may be claimed by two modules.
  - **Namespace ownership:** every module key must start with `<moduleName>.`, unless it falls under a co-owned prefix.

## Relationships
- Imports `MODULES_ROOT` and `REPO_ROOT` from `@tests/paths` (`tests/support/paths.ts`) to locate module folders and the shared locales folder.

## Notes
- Only the English dictionaries are checked.
- Co-owned prefixes are shared at the prefix level only. Each individual key must still have exactly one owning module, as the collision test enforces.
- A handful of shared `generic.error-*` keys (including `generic.error-internal-server-error`) form a contract with the paired frontend, which reads them via `GET /locales/:locale`. Overriding them changes text the other repo depends on.
