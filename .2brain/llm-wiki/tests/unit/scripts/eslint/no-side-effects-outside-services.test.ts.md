---
source: tests/unit/scripts/eslint/no-side-effects-outside-services.test.ts
source_sha256: 27bf68dcce88ba3db752dc98b1fb50a86ee183330a3441ca38eb5f2210ea2bc1
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T14:12:44.607239+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/no-side-effects-outside-services.test.ts

## Purpose
Verifies that the "side effects belong to the service layer" `no-restricted-imports` block in `eslint.config.ts` works. Rather than inspecting the config, it runs the real `eslint` binary against temporary probe files under `src/modules/notes/`. This way `parserOptions.project` resolves against the actual TypeScript program. It follows the same live-CLI approach as `no-factories-import-in-production.test.ts`.

## Key elements
- `ESLINT_BIN`: path to the `eslint` executable, built from `REPO_ROOT` plus `node_modules` and `.bin`.
- `CONTROLLER_PROBE`: path of a probe file in `src/modules/notes/controllers/`, named with a random UUID (a covered location).
- `SERVICE_PROBE`: path of a probe file directly in `src/modules/notes/`, also UUID-named (a location that must stay allowed).
- `PROBE_SOURCE`: source that imports four side-effect calls and references them in a `void [...]` expression so nothing is flagged as unused. The calls are `enqueueEmail` (`@infrastructure/adapters/mailer`), `recordAudit` (`@infrastructure/observability/audit`), `emitAnalyticsEvent` (`@infrastructure/observability/analytics`) and `emitDomainEvent` (`@kernel/events`).
- `lintFile(relativePath, source)`: writes the source to disk, runs `eslint --format json --no-warn-ignored` through `execFile` with `cwd` set to `REPO_ROOT`, and resolves with the parsed `messages` array (`ruleId`, `message`) of the first result.
- Test suite:
  - `refuses all four in a controller`: expects exactly 4 `no-restricted-imports` messages.
  - `allows them in a service-layer file`: expects no `no-restricted-imports` messages.
  - An `afterEach` hook deletes both probe files with `rmSync(..., { force: true })`.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT` (imported via the `@tests/paths` alias). It is used to locate the eslint binary, as the working directory for the run, and to build absolute probe file paths.

## Notes
- eslint exits non-zero when it finds violations, which is the case under test. The `execFile` callback therefore ignores the error and rejects only if eslint's JSON output cannot be parsed.
- The probe files are written into the real source tree, so the lint is type-aware. The UUID in each name avoids collisions, and cleanup runs after each test.
- Only the `no-restricted-imports` rule is asserted. Other messages in the output are ignored.
