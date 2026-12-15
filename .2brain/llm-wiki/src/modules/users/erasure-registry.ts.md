---
source: src/modules/users/erasure-registry.ts
source_sha256: efbf6b6766b1b276a84140f30046861031b6cdf3d6975f4c2e696f3bdce8ab57
context_sha256: 1dbec5cfe5e4f1876c37e72ac1beaedf7374730ebfef614da5067b0e2d3d07d8
generated_at: 2026-12-14T12:17:57.328883+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/erasure-registry.ts

## Purpose
Holds the `personalData.erase` registry as the `users` module sees it: two module-level lists, one of personal-data erasers and one of minimisers. Both are supplied once at boot and never assembled here. `users` cannot import `src/modules/*` to collect other modules' manifest entries, so the app tier builds the lists and hands them in.

## Key elements
- `setPersonalDataErasers(registered)` replaces the stored `PersonalDataEraser[]`. It is called once at boot. Tests call it again to install a fixture and to restore an empty list.
- `personalDataErasers()` returns the registered erasers in declaration order. The list is empty until set.
- `setPersonalDataMinimisers(registered)` replaces the stored `PersonalDataMinimiser[]`, with the same boot-time and test usage as the erasers setter.
- `personalDataMinimisers()` returns the registered minimisers in declaration order. The list is empty until set.

## Relationships
- `src/kernel/registry.ts` supplies the `PersonalDataEraser` and `PersonalDataMinimiser` types, imported as types only.
- `src/modules/users/module.ts`: its `onRegistered` hook builds the list with `resolvePersonalDataErasers(modules)` once every enabled module is known. It then hands the list in here. The file's doc comment names this hook as the caller.
- `src/modules/users/services/reaper.ts` and `src/modules/users/services/remove.ts` are users-module services in the graph neighbors. The file doesn't name them. They are presumably the readers of the getters.
- `src/modules/users/tests/integration/erasure-roles.test.ts` and `service.test.ts` are integration tests. They presumably use the setters to install fixtures and reset to empty, as the setter comments describe.

## Notes
- State is plain module-level `let` variables. Each setter overwrites the whole list rather than appending, so a second call discards the first.
- Nothing is registered until the app tier calls the setters, so the getters return empty arrays before then.
- The doc comment points to `src/modules/account/services/personal-data-registry.ts`, which is built around the same import restriction.
