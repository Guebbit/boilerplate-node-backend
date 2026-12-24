---
source: shared/contracts/spectral.asyncapi.names.yaml
source_sha256: fb3e34113f61d2f1912050066d728ca2f07a9bb5501716359a92da6774bf74f2
context_sha256: 354bfa1a486a1e0f1c8d4dde212b8c5f4c6bf894d6b9246b5f83289bb0400bf4
generated_at: 2026-12-24T23:26:15.064550+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.asyncapi.names.yaml

## Purpose
A standalone Spectral ruleset, run via `npm run lint:asyncapi:names`, that checks machine-read names in the bundled AsyncAPI contract are spelled in US English. It is the twin of the `names-in-us-english-*` rules in `spectral.yaml` (AIP-190, Zalando #103). It has no `extends` on purpose: the parser's own rules already run in `lint:asyncapi`, and this file only checks spelling. Prose is not checked.

## Key elements
All rules have `severity: error` and use Spectral's `pattern` function with `notMatch`. The shared regex is defined once as the YAML anchor `&british` and reused through `*british`.

- **`&british` pattern**: a case-insensitive regex that flags British spellings:
  - `cancell` followed by `ed`, `ing` or `able`
  - `catalogue`
  - `fulfil` not followed by another `l`
  - `colour`
  - `behaviour`
  - `licence`
  - `-ise`, `-ised`, `-ises`, `-ising` and `-isation` forms for the stems organ, recogn, normal, serial, initial, author, synchron, categor, custom, minim, maxim, optim, sanit, summar, final, util, visual, local and standard
- **`names-in-us-english-channels`**: checks the keys of `$.channels`.
- **`names-in-us-english-messages`**: checks the keys of `$.channels[*].messages` and `$.components.messages`.
- **`names-in-us-english-operations`**: checks the keys of `$.operations`.
- **`names-in-us-english-schemas`**: checks the keys of `$.components.schemas`.
- **`names-in-us-english-properties`**: checks the keys of every `$..properties`.
- **`names-in-us-english-enum-values`**: checks each value in `$..enum[*]`. It matches the value itself and does not use `field: '@key'`.

## Relationships
- `asyncapi.root.yaml` is the source of the AsyncAPI contract. The file header says these rules run against the bundled contract, and the `$.channels`, `$.operations` and `$.components.*` paths follow its structure.
- `spectral.modules.yaml` is a sibling Spectral config. This file does not extend it or any other ruleset.

## Notes
- Because the rules lint the bundled output, they inspect the assembled document rather than individual source modules.
- The regex covers a fixed list of words and stems. A British spelling outside that list will not be caught.
- Any change to the word list must be mirrored in `spectral.yaml`, since the two are twins. The YAML anchor only shares the pattern within this file.
