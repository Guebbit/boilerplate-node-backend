---
source: shared/contracts/spectral.asyncapi.names.yaml
source_sha256: fb3e34113f61d2f1912050066d728ca2f07a9bb5501716359a92da6774bf74f2
context_sha256: b6ed932472fa48a5893dbfe0842e19648c62485b731f978869ca3d69d970edf9
generated_at: 2026-12-19T04:36:27.833338+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.asyncapi.names.yaml

## Purpose
A Spectral ruleset that checks that names in the bundled AsyncAPI contract are spelled in US English. It is run with `npm run lint:asyncapi:names`. It is the AsyncAPI counterpart of the `names-in-us-english-*` rules in `spectral.yaml` (AIP-190, Zalando #103). It covers channels, messages, operations, schemas, properties and enum values. Prose such as descriptions is not checked.

## Key elements
All rules have `error` severity and use Spectral's `pattern` function with a `notMatch` regex.

- **Shared regex (`&british` anchor):** a case-insensitive pattern for common British spellings. It matches:
  - `cancell` followed by `ed`, `ing` or `able`
  - `catalogue`
  - `fulfil` not followed by another `l`
  - `colour`, `behaviour` and `licence`
  - `-ise`, `-ised`, `-ises`, `-ising` and `-isation` forms of a fixed list of stems, such as `organ`, `recogn`, `normal`, `serial`, `initial`, `author`, `synchron`, `categor`, `custom`, `minim`, `maxim`, `optim`, `sanit`, `summar`, `final`, `util`, `visual`, `local` and `standard`
- **`names-in-us-english-channels`:** checks the key of each entry under `$.channels`.
- **`names-in-us-english-messages`:** checks message keys under `$.channels[*].messages` and `$.components.messages`.
- **`names-in-us-english-operations`:** checks the keys under `$.operations`.
- **`names-in-us-english-schemas`:** checks the keys under `$.components.schemas`.
- **`names-in-us-english-properties`:** checks the keys of every `properties` object, found with `$..properties`.
- **`names-in-us-english-enum-values`:** checks each enum value, found with `$..enum[*]`. It checks the value itself, not a key.

## Relationships
- Neighbors `shared/contracts/asyncapi.root.yaml` and `shared/contracts/spectral.asyncapi.modules.yaml` appear in the dependency graph. This file does not reference either one.
- The header says the ruleset lints the bundled async contract. Its `$.channels`, `$.operations` and `$.components` paths match the shape of an AsyncAPI document.
- The header says it has no `extends`, because the parser's own rules already run in `lint:asyncapi`. This file adds only the spelling check.

## Notes
- The regex is a fixed word list. It does not detect British spellings outside that list.
- The `-ise` stems are matched as substrings, so a name that merely contains a stem plus an `-ise` form would also be flagged. For example, `finalise` is flagged, and a hypothetical name containing `localised` would be too.
- All rules share one regex through the YAML anchor `&british` (defined in the channels rule) and the alias `*british`. Update the list in the anchor, and every rule picks it up.
- Keep this file in sync with the `names-in-us-english-*` rules in `spectral.yaml`.
