---
source: tests/cross-cutting/locale-namespaces.test.ts
source_sha256: 6e2b767cbdd381f2cc5704d62046b06cc9f8de3fb735777fdbe6e8ccd8565b34
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T12:57:09.256702+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/locale-namespaces.test.ts

## Purpose
A cross-cutting test suite guarding locale ownership across modules. Each module ships its own dictionaries under `src/modules/<name>/locales/`, and `infrastructure` deep-merges them onto the shared dictionary at boot (last writer wins). That merge fails silently with wrong copy rather than an error, so these tests catch two cases. The first is a module shadowing a shared key. The second is two modules colliding on the same key. Shared keys such as `generic.error-internal-server-error` are a contract with the paired frontend.

## Key elements
- `SHARED_LOCALES`: path to `shared/locales` under `REPO_ROOT`.
- `flatten(value, prefix)`: returns every dotted leaf key of a nested dictionary, e.g. `account.email.reset-request.subject`.
- `readDictionary(file)`: reads and parses a JSON dictionary file.
- `moduleKeys()`: scans `MODULES_ROOT` and returns a `Map` of module name to the flattened English keys. It reads each module's English dictionary under `locales/` if one exists, so modules are discovered from disk rather than listed.
- `CO_OWNED_NAMESPACES`: the prefixes that more than one module may write into: `tasks.task-kind.`, `tasks.task-category.` and `validation.attributes.`.
- Tests in `describe('locale namespaces across modules')`:
  - **Canary:** `MODULES_ROOT` is non-empty and at least one module ships a dictionary.
  - **No shadowing:** no module key may exist in the shared English dictionary.
  - **No collisions:** no key may be claimed by two modules.
  - **Namespace discipline:** every module key must start with `<moduleName>.` or fall under a co-owned prefix.

## Relationships
- Imports `MODULES_ROOT` and `REPO_ROOT` from `@tests/paths`, which is `tests/support/paths.ts`. These locate the module folders and the shared locales folder.
- Its header comment refers to a separate language-parity test that checks all languages declare the same keys against the merged dictionaries. This file does not do that check.

## Notes
- Only the English dictionaries are inspected. Other languages are not checked here.
- Co-owned prefixes are exempt from the "own namespace" rule, but individual keys under them must still be claimed by exactly one module, which the collision test enforces.
- The canary deliberately avoids pinning a module count, so adding a module doesn't break a locale test.
- Failures are reported as lists of human-readable clash strings, compared with `toEqual([])`.
