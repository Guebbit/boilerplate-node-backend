---
source: tests/integration/raw-body.test.ts
source_sha256: 297ebf21639d89fb518b3420f1c11117533283d0f5895d40b2d4454f1f5a0d57
context_sha256: 9af0a0cedeec62c5de3a6f5d8f1de291d861c1d089109270d0980db531eb75b9
generated_at: 2026-12-14T13:14:53.374056+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/raw-body.test.ts

## Purpose
Integration test for the `rawBodyPaths` feature of `AppModule`. It checks that `installRequestParsing` (from `src/app/security.ts`) leaves the unparsed body on the request as `rawBody` for the paths a module declares. Matching must happen at a segment boundary, under the module's own mount, and without regard to case.

## Key elements
- **`jest.mock('../../src/modules', ...)`**: replaces the module list with one fake module. It is named `fake`, has `personalData: 'none'`, a mount at `/hooks` with an empty router, and `rawBodyPaths: ['/webhook']`. It also sets `servedModuleNames` to an empty `Set`.
- **`echoRaw`**: a handler that responds with JSON `{ raw: <rawBody as string, or null> }`.
- **`appWithParsing`**: dynamically imports `installRequestParsing`, builds a bare Express app, installs only that parsing, and adds a catch-all `POST /{*path}` route that uses `echoRaw`.
- **`describe('rawBodyPaths')`** with two tests:
  - **Positive:** a JSON body with irregular spacing (`'{ "b":1,   "a":2 }'`) comes back byte-for-byte for `/hooks/webhook`, `/Hooks/WebHook`, `/hooks/webhook?x=1` and `/hooks/webhook/sub`.
  - **Negative:** `raw` is `null` for `/hooks/other`, `/hooks/webhook-test` and `/webhook` (the unmounted path).

## Relationships
- Tests `installRequestParsing` in `src/app/security.ts`. It is imported dynamically so that it picks up the mocked `../../src/modules`.
- It never loads the real module list. The paths under test come from the fake module and don't correspond to any real module.

## Notes
- The `jest.mock` factory has to be in place before `security` is imported. This is why the import happens inside `appWithParsing` and not at the top of the file.
- Requests use `supertest` and set `Content-Type: application/json`. Raw bytes are kept for matching paths even though the body is JSON.
