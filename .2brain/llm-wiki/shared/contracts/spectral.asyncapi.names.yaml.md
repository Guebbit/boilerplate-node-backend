---
source: shared/contracts/spectral.asyncapi.names.yaml
source_sha256: fb3e34113f61d2f1912050066d728ca2f07a9bb5501716359a92da6774bf74f2
context_sha256: b9d059d26bc4e4e931413d32fd1a08492c182dd60c381876340a3da8ab5b9364
generated_at: 2026-12-29T05:58:33.394640+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.asyncapi.names.yaml

## Purpose
A Spectral ruleset that enforces US English spelling for machine-read names in the bundled AsyncAPI contract. It is run via `npm run lint:asyncapi:names`. It mirrors the `names-in-us-english-*` rules in `spectral.yaml` (AIP-190, Zalando #103). Only names are checked. Prose is not.

## Key elements
All rules have `severity: error`. They share one regex through the YAML anchor `&british` and the aliases `*british`.

- **`&british` pattern** (`notMatch`, case-insensitive): flags British spellings. It matches `cancelled/cancelling/cancellable`, `catalogue`, `fulfil` (not followed by another `l`), `colour`, `behaviour` and `licence`. It also matches `-ise/-ised/-ises/-ising/-isation` after stems such as organ, recogn, normal, serial, initial, author, synchron, categor, custom, minim, maxim, optim, sanit, summar, final, util, visual, local and standard.
- **`names-in-us-english-channels`**: checks the keys of `$.channels`.
- **`names-in-us-english-messages`**: checks the keys under `$.channels[*].messages` and `$.components.messages`.
- **`names-in-us-english-operations`**: checks the keys of `$.operations`.
- **`names-in-us-english-schemas`**: checks the keys of `$.components.schemas`.
- **`names-in-us-english-properties`**: checks the keys under `$..properties`.
- **`names-in-us-english-enum-values`**: checks the values at `$..enum[*]`. It applies the pattern to the value itself, with no `field`.

Every rule except the enum-values one applies the `pattern` function to `@key`.

## Relationships
- `shared/contracts/spectral.modules.yaml` is a neighbor in the dependency graph. This file's own content doesn't reference it.
- The file is the standalone twin of the `names-in-us-english-*` rules in `spectral.yaml`. That is a documented relationship in the header comment, not a graph neighbor.

## Notes
- There is deliberately no `extends`. The parser's own rules already run in `lint:asyncapi`, so this file only checks spelling.
- It targets the bundled contract, so the paths (`$.channels`, `$.operations`, `$.components.*`) assume a bundled AsyncAPI document.
- The `$..properties` and `$..enum[*]` rules match recursively at any depth.
- The `fulfil(?!l)` lookahead allows the US spelling `fulfill`.
- The stem list is finite. British spellings outside it, or other `-ise` stems, are not caught.
