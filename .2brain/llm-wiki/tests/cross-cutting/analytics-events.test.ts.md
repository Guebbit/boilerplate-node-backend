---
source: tests/cross-cutting/analytics-events.test.ts
source_sha256: 846880ad56073a31e66fac734d16c9e96e395dc5764a5007331a8d74e7734382
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T08:25:58.467948+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/analytics-events.test.ts

## Purpose
A cross-module sweep test guarding the analytics event vocabulary. All server-emitted event names land in a single Umami website that counts per name, so a name claimed by two modules would produce indistinguishable rows. The file is the analytics twin of `audit-actions.test.ts` and discovers every module's `analytics.ts` and checks for collisions.

## Key elements
- `listAnalyticsFiles()` — reads `MODULES_ROOT`, maps each entry to `<module>/analytics.ts`, and keeps only those that exist. Modules are discovered, not listed by hand.
- `readEvents(file)` — dynamically imports a module's analytics file and returns the first export that is an object whose values are all strings. The constant name differs per module (e.g. `accountAnalyticsEvents`, `cartAnalyticsEvents`), so it is found by shape. It falls back to `{}` if nothing matches. The import is real, so a module that fails to load fails the test.
- Test: "finds a vocabulary in every module that declares one" — a canary. It asserts that `MODULES_ROOT` is non-empty, that at least one analytics file is found, and that each file yields at least one event.
- Test: "never lets two modules claim the same constant name" — collects constant keys across modules and fails on any duplicate, naming both owners.
- Test: "never lets two modules claim the same event string" — the same check on the string values. The test comments call this the collision that actually reaches Umami.

## Relationships
- `tests/support/paths.ts` — supplies `MODULES_ROOT` (imported via the `@tests/paths` alias), the directory scanned for module folders.

## Notes
- `readEvents` takes the first matching export. A module whose analytics file also exports another all-string object could be misread. A module exporting an empty object also matches the shape check, and the canary then fails because it has no keys.
- The suite uses global `describe`/`it`/`expect`, with no explicit imports for them.
