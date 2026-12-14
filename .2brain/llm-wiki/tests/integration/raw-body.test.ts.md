---
source: tests/integration/raw-body.test.ts
source_sha256: 297ebf21639d89fb518b3420f1c11117533283d0f5895d40b2d4454f1f5a0d57
context_sha256: 9af0a0cedeec62c5de3a6f5d8f1de291d861c1d089109270d0980db531eb75b9
generated_at: 2026-12-14T08:41:08.873403+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/raw-body.test.ts

## Purpose
Integration test for how `installRequestParsing` handles a module's `rawBodyPaths` (`AppModule.rawBodyPaths`). It checks that a matching request body stays on the request as `rawBody` (exact bytes). It also checks that the match respects the module's mount, segment boundaries and case-insensitivity, and that other paths get no `rawBody`.

## Key elements
- **`jest.mock('../../src/modules', ...)`**: replaces the module list with one fake module (`name: 'fake'`, `personalData: 'none'`, mount `basePath: '/hooks'` with an empty router, `rawBodyPaths: ['/webhook']`). It also supplies an empty `servedModuleNames` set. The paths under test are therefore this test's own, not any real module's.
- **`echoRaw`**: handler that responds with `{ raw: request.rawBody?.toString() ?? null }`.
- **`appWithParsing`**: dynamically imports `installRequestParsing` from `src/app/security` (after the mock is in place), builds a bare Express app, installs the parsing, and registers `echoRaw` as a POST catch-all (`/{*path}`).
- **`describe('rawBodyPaths')`**, two cases, each posting JSON via `supertest`:
  - **Kept:** `/hooks/webhook`, `/Hooks/WebHook`, `/hooks/webhook?x=1` and `/hooks/webhook/sub` all return the exact original string. The string is deliberately oddly spaced (`'{ "b":1,   "a":2 }'`), so any re-serialisation would show.
  - **Not kept:** `/hooks/other`, `/hooks/webhook-test` and `/webhook` (unmounted) return `{ raw: null }`.

## Relationships
- **`src/app/security.ts`**: the only subject. The test calls its `installRequestParsing(app)`, which reads `enabledModules` from the mocked `src/modules`. Nothing else from it is exercised.

## Notes
- The import of `security` is dynamic inside `appWithParsing` so that it resolves against the mocked `src/modules`.
- Prefix matching is at a segment boundary: `/hooks/webhook/sub` matches, but `/hooks/webhook-test` does not.
