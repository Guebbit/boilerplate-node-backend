---
source: tests/unit/scripts/eslint/no-side-effects-outside-services.test.ts
source_sha256: 27bf68dcce88ba3db752dc98b1fb50a86ee183330a3441ca38eb5f2210ea2bc1
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T09:27:21.346605+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/no-side-effects-outside-services.test.ts

## Purpose
Verifies that the "side effects belong to the service layer" `no-restricted-imports` block in `eslint.config.ts` works. It runs the real `eslint` binary against temporary probe files under `src/modules/notes/` and checks that four side-effect imports are refused in a controller but allowed in a service-layer file. It uses the real binary, as `no-factories-import-in-production.test.ts` does, and uses real files because `parserOptions.project` resolves against the physical TypeScript program.

## Key elements
- `ESLINT_BIN`: path to the `eslint` executable installed under `REPO_ROOT`'s `node_modules` (`.bin/eslint`).
- `CONTROLLER_PROBE`: `src/modules/notes/controllers/__side-effect-probe-<uuid>.ts`, the covered location.
- `SERVICE_PROBE`: `src/modules/notes/__side-effect-probe-<uuid>.ts`, the service-layer location that must stay allowed.
- `PROBE_SOURCE`: source that imports `enqueueEmail` (`@infrastructure/adapters/mailer`), `recordAudit` (`@infrastructure/observability/audit`), `emitAnalyticsEvent` (`@infrastructure/observability/analytics`) and `emitDomainEvent` (`@kernel/events`). It then references them in a `void [...]` expression so none are unused.
- `lintFile(relativePath, source)`: writes the file, runs `eslint --format json --no-warn-ignored` with `cwd` set to `REPO_ROOT`, and resolves with the first result's `messages` array (or `[]`).
- Tests:
  - "refuses all four in a controller" expects exactly 4 `no-restricted-imports` messages.
  - "allows them in a service-layer file" expects none.
- `afterEach` removes both probe files with `rmSync(..., { force: true })`.

## Relationships
- Imports `REPO_ROOT` from `@tests/paths` (`tests/support/paths.ts`). It uses it to locate the eslint binary, to place and delete the probe files, and as the child process `cwd`.

## Notes
- A lint finding makes eslint exit non-zero. The `execFile` callback therefore ignores the error and only rejects if the JSON output can't be parsed.
- Probe filenames include a `randomUUID()`, so runs don't collide. The probes are written into the real source tree and cleaned up only in `afterEach`.
- Only `no-restricted-imports` messages are counted. Other rule messages on the probe files are ignored.
