---
source: tests/cross-cutting/analytics-events.test.ts
source_sha256: 846880ad56073a31e66fac734d16c9e96e395dc5764a5007331a8d74e7734382
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T12:52:43.360564+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/analytics-events.test.ts

## Purpose
A cross-module sweep test guarding the analytics event vocabulary. All server-emitted event names land in a single Umami website that counts per name, so a name claimed by two modules would produce indistinguishable rows. The test discovers every module's `analytics.ts` and checks for collisions. It is described as the twin of `audit-actions.test.ts`.

## Key elements
- `listAnalyticsFiles()` scans `MODULES_ROOT` and returns `{ module, file }` for each `src/modules/<name>/analytics.ts` that exists. Files are discovered, not listed by hand.
- `readEvents(file)` dynamically imports the module and returns the first exported value that is a non-null object whose members are all strings. The constant's name differs per module, so it is found by shape. It returns `{}` if nothing matches. Because the import is real, a module that fails to load makes the test fail.
- Test `finds a vocabulary in every module that declares one` is a canary. It asserts that the modules directory is non-empty, that at least one analytics file exists, and that each discovered file yields at least one event.
- Test `never lets two modules claim the same constant name` collects duplicate keys across modules.
- Test `never lets two modules claim the same event string` collects duplicate string values across modules. This is the collision that actually reaches Umami.

## Relationships
- Imports `MODULES_ROOT` from `@tests/paths`, which is `tests/support/paths.ts`. It is the root directory scanned for module folders.

## Notes
- The canary in the first test separates "no module declares names" from "the sweep itself broke".
- `describe`, `it` and `expect` are used without imports, so they are presumably test-runner globals.
- Because the vocabulary is found by shape, a module whose `analytics.ts` exports more than one all-string object could be matched on the wrong export. Only the first match is used.
