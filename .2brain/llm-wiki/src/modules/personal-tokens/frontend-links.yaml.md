---
source: src/modules/personal-tokens/frontend-links.yaml
source_sha256: 60e10b142249878ef20e88fb3ea3cb167a37679421512e38cd1d94754d3bc57b
context_sha256: 779673dd86b3b7a71a097b2a42427bd4827279e1a293dbbabe09cca2f7926340
generated_at: 2026-12-29T06:32:41.656384+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/frontend-links.yaml

## Purpose
A small YAML file that declares the frontend link paths used by the personal-tokens module. It keeps the frontend route in configuration instead of hard-coding it in module code.

## Key elements
- `links` — top-level map of named frontend links.
- `links.personalTokens` — set to `account/personal-tokens`. This is the person's own tokens page. A comment in the file says the three mails about tokens link to it.

## Relationships
- `src/modules/personal-tokens/module.ts` is the neighboring module file. Based on the graph relationship, it is the module this link config belongs to. The YAML content doesn't show how it is loaded or used.

## Notes
- The value is a relative path with no leading slash and no host. Whatever consumes it has to resolve it against the frontend base URL. The file doesn't show how that happens.
- The `personalTokens` key is the only entry. Anything that builds token-related mail links presumably refers to this key by name.
