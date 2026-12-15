---
source: tests/unit/scripts/scaffold/options.test.ts
source_sha256: a77e935e03129333e9a8f531c393bd7df04cb688773873da7093d71966b7b05d
context_sha256: 88d3a30d249638f5f9db3cf4f61a1f6d944f7f43657fa8544929a4f883d7d78a
generated_at: 2026-12-14T14:17:03.343307+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/scaffold/options.test.ts

## Purpose
Unit tests for the scaffold script's command-line parsing. They pin down the defaults, every supported flag, and each refusal case, so the CLI shell that calls the parser can stay untested.

## Key elements
- **`describe('parseArguments')`** – the only suite, with three groups of cases.
- **Defaults test** – `parseArguments(['field-notes'])` returns `name: 'field-notes'`, `tier: 'core'`, `summary: 'TODO: one sentence on what field-notes is for.'`, `audit: true`, `regenerate: true`. No `entity` key is present.
- **All-flags test** – covers `--tier shop`, `--entity Box`, `--summary '...'`, `--no-audit` and `--no-regenerate`. The flags are given in an order where `--tier shop` comes before the positional name `boxes`. This checks that a flag's value is not mistaken for the module name.
- **Refusal table (`it.each`)** – each case checks that `isRefusal(result)` is true and that `result.error` matches a message:
  - `[]` → "name is required"
  - `['a', 'b']` → `Unexpected argument "b"`
  - `['Bad_Name']` → "not a usable module name"
  - `['notes', '--entity', 'lower']` → "not a PascalCase"
  - `['notes', '--tier', 'other']` → `"core" or "shop"`

## Relationships
Imports `parseArguments` and `isRefusal` from `scripts/scaffold/options.ts`, the only module under test. `parseArguments` returns either the parsed options or a refusal object with an `error` string. `isRefusal` tells the two apart.

## Notes
- Refusals are returned as values, not thrown. Tests check them with `isRefusal` and a regex match on `error`.
- The default summary is a placeholder that interpolates the module name.
