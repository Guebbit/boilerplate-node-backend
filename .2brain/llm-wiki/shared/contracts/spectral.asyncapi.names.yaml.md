---
source: shared/contracts/spectral.asyncapi.names.yaml
generated_at: 2026-12-14T07:31:30.550864+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.asyncapi.names.yaml

## Purpose
A Spectral ruleset that checks that machine-read names in the bundled AsyncAPI contract are spelled in US English. It is run by `npm run lint:asyncapi:names`. It mirrors the `names-in-us-english-*` rules in `spectral.yaml` (AIP-190, Zalando #103). It deliberately has no `extends`, because the parser's own rules already run in `lint:asyncapi`. Only spelling is checked, and prose is not.

## Key elements
All rules have `severity: error` and use the `pattern` function with `notMatch`. Except for enum values, they check each key (`field: '@key'`).

- `names-in-us-english-channels`: keys of `$.channels`.
- `names-in-us-english-messages`: keys under `$.channels[*].messages` and `$.components.messages`.
- `names-in-us-english-operations`: keys of `$.operations`.
- `names-in-us-english-schemas`: keys of `$.components.schemas`.
- `names-in-us-english-properties`: keys of any `$..properties`.
- `names-in-us-english-enum-values`: each value in `$..enum[*]`, with no `field`, so the value itself is matched.
- `&british` YAML anchor: defined on the channels rule and reused with `*british` by the other five. It holds the case-insensitive regex of British spellings that are rejected:
  - `cancell` followed by `ed`, `ing` or `able`
  - `catalogue`
  - `fulfil` not followed by another `l`
  - `colour`
  - `behaviour`
  - `licence`
  - `-ise`, `-ised`, `-es`-style (`ises`), `-ising` and `-isation` forms for a list of stems (organ, recogn, normal, serial, initial, author, and others)

## Relationships
- `shared/contracts/asyncapi.root.yaml` is the contract that this ruleset targets. The `$.channels`, `$.operations` and `$.components` paths in the rules match an AsyncAPI document, and the header says the target is the bundled contract.
- `shared/contracts/spectral.asyncapi.modules.yaml` is a sibling Spectral ruleset. This file's `lint:asyncapi:names` run is separate from the `lint:asyncapi` run, so the two rulesets stay independent.

## Notes
- To add or remove a flagged spelling, edit the single `&british` regex. All six rules pick up the change.
- The regex only catches the listed stems, so it is not a general British-spelling detector.
- The `$..properties` rule can also match a schema property that is itself named `properties`.
