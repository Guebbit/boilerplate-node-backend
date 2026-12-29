---
source: src/modules/notes/module.yaml
source_sha256: 37d959f390c9de677e23f6b56efde9d54261b9474c46b38f5328afcc54b23a6b
context_sha256: d7bf7b21b757fc7cf336dbe842d05235136e7fd28be28ace15210509363d3b3c
generated_at: 2026-12-29T05:26:38.722908+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/module.yaml

## Purpose
Declarative manifest for the `notes` module. Its summary calls it the module to copy when starting a new domain, and the anchor of the core tests: a small note with a draft, published, archived life. It should stay standalone (no dependency in either direction) and should not change shape lightly.

## Key elements
- `summary`: human-readable description of the module's role and its stability constraints.
- `subdomain: generic`: classifies the module as a generic subdomain.
- `tags: [tier:core]`: marks it as core tier.
- `floor: platform`: places it on the `platform` floor.
- `dependsOn: []`: declares no dependencies.
- `rateLimits.noteCreate`: the single rate limit, with these fields:
  - `name`: "Note creation".
  - `namespace`: `note-create`.
  - `environmentVariable`: `NODE_NOTE_RATE_LIMIT_MAX`, which overrides the maximum.
  - `defaultMax`: 30.
  - `windowMs: shared`: the value is the literal `shared`, not a number of milliseconds.
  - `bounds`: covers notes created through `POST /notes`, "spent by success".
  - `audited: true`.

## Relationships
- `src/modules/notes/module.ts` is the only graph neighbor, and it sits alongside this manifest in the same module directory. The YAML itself contains no references to it. The `POST /notes` endpoint named in `bounds` is presumably implemented there, but this file does not show that.

## Notes
- `dependsOn: []` is deliberate. The summary says the module should stay standalone, so adding a dependency, or having another module depend on it, goes against that stated intent.
- `windowMs` is `shared` rather than a number. This file doesn't say what it refers to.
- "Spent by success" in `bounds` indicates the limit is consumed only by successful creations. The file does not explain the exact mechanics.
