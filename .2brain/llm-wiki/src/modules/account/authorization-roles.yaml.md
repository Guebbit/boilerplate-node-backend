---
source: src/modules/account/authorization-roles.yaml
source_sha256: a1d9ded770a960c367cf7f24d5ec3f07eb907856b9aaebeedda3848ba703c549
context_sha256: 7f2b00afaaccd76001a7d3811276fdd1ede913ba27bab02a1324fd134c1e0e4c
generated_at: 2026-12-29T06:16:00.099188+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/authorization-roles.yaml

## Purpose
Declares which authorization grants each role or audience holds from the `account` module. Its entries are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The header comment points to `docs/understand/authorization-model.md` for the model behind it.

## Key elements
- `grants`: top-level map from role or audience name to a list of grant names.
  - `unverified`: holds `AccountOwn`.
  - `customer`: holds `AccountOwn`.

## Relationships
- `src/modules/account/authorization.yaml` is the neighbor in the same module. This file doesn't reference it directly. The two are presumably the module's authorization definitions, but the file content doesn't show how they connect.
- The generated file `shared/rules/authorization-roles.generated.yaml` is the output this file feeds into.

## Notes
- The merged output is generated, so change this source file and rerun `npm run regenerate`. Don't edit the generated file by hand.
- `AccountOwn` is only referenced by name here. Its definition isn't in this file.
