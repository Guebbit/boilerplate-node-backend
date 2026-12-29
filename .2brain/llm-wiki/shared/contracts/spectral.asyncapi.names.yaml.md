---
source: shared/contracts/spectral.asyncapi.names.yaml
source_sha256: fb3e34113f61d2f1912050066d728ca2f07a9bb5501716359a92da6774bf74f2
context_sha256: 0362518ab17b3f18b97ebeb2ada5abfbc7c737183a85b28f96c41019f39d2a63
generated_at: 2026-12-29T05:11:38.160295+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.asyncapi.names.yaml

## Purpose
A Spectral ruleset that checks that machine-read names in the bundled AsyncAPI contract are spelled in US English. It is run with `npm run lint:asyncapi:names`. It mirrors the `names-in-us-english-*` rules in `spectral.yaml` (AIP-190, Zalando #103). It deliberately has no `extends`, because the parser's own rules already run in `lint:asyncapi`. Prose such as descriptions is not checked.

## Key elements
- `names-in-us-english-channels`: checks the keys (`@key`) of `$.channels`.
- `names-in-us-english-messages`: checks the keys of `$.channels[*].messages` and `$.components.messages`.
- `names-in-us-english-operations`: checks the keys of `$.operations`.
- `names-in-us-english-schemas`: checks the keys of `$.components.schemas`.
- `names-in-us-english-properties`: checks the keys of every `$..properties`.
- `names-in-us-english-enum-values`: checks the value of every `$..enum[*]`. This is the only rule that tests values instead of keys.
- `&british` / `*british`: a YAML anchor on the first rule's `functionOptions`. It holds a single case-insensitive `notMatch` regex, and all six rules reuse it through the alias.

All rules use the `pattern` function with severity `error`.

## Relationships
- The target is the bundled async contract. `asyncapi.root.yaml` is the root of that contract, and this ruleset lints its names. Its `$.channels`, `$.operations` and `$.components.*` paths match that document's structure.
- It is the counterpart of the `names-in-us-english-*` rules in `spectral.yaml`.

## Notes
- The regex flags these British spellings:
  - cancelled, cancelling and cancellable
  - catalogue
  - fulfil (not "fulfill")
  - colour
  - behaviour
  - licence
  - `-ise`, `-ised`, `-ises`, `-ising` and `-isation` after a fixed list of stems: organ, recogn, normal, serial, initial, author, synchron, categor, custom, minim, maxim, optim, sanit, summar, final, util, visual, local and standard.
- Because the spelling check is a list of stems and not a dictionary, other British spellings are not caught. New ones must be added to the regex in one place, the anchored `functionOptions`.
- Matching is a substring match, so a name is flagged if the pattern appears anywhere in it.
- Keep this file and the rules in `spectral.yaml` in sync by hand.
