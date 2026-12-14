---
source: tests/unit/scripts/scaffold/options.test.ts
source_sha256: a77e935e03129333e9a8f531c393bd7df04cb688773873da7093d71966b7b05d
context_sha256: 88d3a30d249638f5f9db3cf4f61a1f6d944f7f43657fa8544929a4f883d7d78a
generated_at: 2026-12-14T09:31:43.889773+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/scaffold/options.test.ts

## Purpose
Unit tests for the scaffold script's command-line parsing. They cover the defaults, every flag, and each refusal case. Because of this coverage, the CLI shell that calls the parser can stay untested.

## Key elements
- **`describe('parseArguments')`**: the single test suite, with three kinds of test.
- **Defaults test**: `parseArguments(['field-notes'])` returns `name: 'field-notes'`, `tier: 'core'`, `summary: 'TODO: one sentence on what field-notes is for.'`, `audit: true` and `regenerate: true`. No `entity` key is present.
- **All-flags test**: parses `--tier shop`, `--entity Box`, `--summary "Things in boxes."`, `--no-audit` and `--no-regenerate`. The flags are placed around the positional name `boxes`, and the test checks that flag values are not mistaken for the name.
- **Refusal table (`it.each`)**: each case checks that `isRefusal(result)` is true and that `result.error` matches a message pattern:
  - `[]` gives "name is required".
  - `['a', 'b']` gives `Unexpected argument "b"`.
  - `['Bad_Name']` gives "not a usable module name".
  - `['notes', '--entity', 'lower']` gives "not a PascalCase".
  - `['notes', '--tier', 'other']` gives `"core" or "shop"`.

## Relationships
Imports `parseArguments` and `isRefusal` from `scripts/scaffold/options.ts`, the only module under test. `parseArguments` returns either parsed options or a refusal object with an `error` string, and `isRefusal` tells the two apart.

## Notes
- Tests pass a plain `argv` array, with no `process.argv` involved.
- Refusals are returned as values, not thrown. The tests check `isRefusal` and then the `error` text.
- Error messages are matched by regex, so only the key phrases are pinned, not the full wording.
