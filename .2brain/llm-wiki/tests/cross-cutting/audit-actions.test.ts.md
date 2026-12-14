---
source: tests/cross-cutting/audit-actions.test.ts
source_sha256: 42248f68f443e2337a62304d135739c79538b331ee8865ace55317fcdcd43d06
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T08:26:34.411995+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/audit-actions.test.ts

## Purpose
A cross-module test of the audit action vocabulary. Each module owns its actions in `src/modules/<name>/audit.ts`, so the test checks two properties structurally instead of listing every action by name. That way the test doesn't couple itself to every domain. The two properties are that the sweep actually finds audit files, and that no two modules declare the same action string.

## Key elements
- `listAuditFiles()` reads `MODULES_ROOT` and returns `{ module, file }` for each module directory that has an `audit.ts`. Files are discovered, not listed.
- `readActions(file)` dynamically imports the file and returns the first exported object whose values are all strings. The export name varies per module, so it is found by shape. It returns `{}` if none matches.
- Test `finds an audit vocabulary in every module that emits one` is a canary:
  - `MODULES_ROOT` must contain at least one entry.
  - At least one `audit.ts` must be found.
  - Every discovered file must export at least one action.
- Test `never lets two modules claim the same action string` records the first module to claim each action in a map. It collects a `"<action>" claimed by both X and Y` message for every duplicate and expects the list to be empty.

## Relationships
- It imports `MODULES_ROOT` from `@tests/paths`, which is the shared test path helper in `tests/support/paths.ts`. That is where the modules directory is located.

## Notes
- The canary deliberately avoids a hard-coded module count. A literal floor would go stale when a domain is added or removed.
- Each `audit.ts` is imported for real rather than parsed, so a module that fails to load fails the test instead of silently contributing nothing.
- Duplicate action strings are worth catching because they type-check. The union collapses them, but the audit trail can no longer show which domain acted.
- The dotted-name format (`noun.noun`, lower snake_case, 2–4 segments) is not checked here. ESLint enforces it for `audit.ts` files (`eslint.config.ts`). The `rules.yaml` and core `security.*` actions are shape-checked by their schemas when `regenerate` runs.
- `describe` and `it` are used without imports, so they come from global test setup.
