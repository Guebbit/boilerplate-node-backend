---
source: tests/unit/kernel/permissions-modules.test.ts
source_sha256: 7408bbd374ab7927c3fd53866dfb5e44fad1aff235d77d2c7ce7a6eb8b1ffbbd
context_sha256: 2289283f1a79b8ec52986deae1396bb8617ac6445ecf3f24171cfcb88db07981
generated_at: 2026-12-14T14:01:12.518340+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/permissions-modules.test.ts

## Purpose
Unit tests for authorization rules that exist only when optional modules (`access`, `observability`, `locales`) are built in. It was split out of `permissions.test.ts` so that builds omitting those modules don't run cases that depend on their rules or roles. The `// requires-module: access, observability, locales` header at the top of the file declares this dependency.

## Key elements
- **`the real shared authorization files`**: checks that `AUDIENCE_ROLES.guest.permissions` is non-empty.
- **`role management`**: filters `PRESET_ROLES` for roles holding `assign:Role`. It expects exactly `['admin', 'system']`, where `system` is the actor that aliases admin. The comment says a staff role is only a list of sets, and that `assign:Role` protects people instead of a rank.
- **`the audience of a caller`**: checks that `keysInScope('operator', 'platform', 'customer')` returns only `['read:ObservabilitySnapshot']`. So a platform caller gets no shop rule from its audience.

## Relationships
- Imports `AUDIENCE_ROLES`, `keysInScope` and `PRESET_ROLES` from `@kernel/permissions` (`src/kernel/permissions.ts`), and asserts directly on their real data and output.

## Notes
- The `requires-module` header tells the test setup which modules the build must include. The file isn't meant to run without all three.
- The tests assert on the actual preset data, with no mocks. Changing preset roles or the `assign:Role` holders in the kernel will break them.
