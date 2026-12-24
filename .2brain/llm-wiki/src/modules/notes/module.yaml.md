---
source: src/modules/notes/module.yaml
source_sha256: 4a49baf1604f56f80606ce8795f2cd1f128a33f70496906970be4d627207c4d5
context_sha256: 3d53b021328e8f5bee2a9a0c50357204cc44744e6e4177cf3f244f502abd955a
generated_at: 2026-12-24T23:34:23.672642+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/module.yaml

## Purpose
Declarative manifest for the `notes` module. It describes the module (summary, subdomain, tags, dependencies) and declares its rate limit. The module is meant to be copied as a template when starting a new domain, and it anchors the core tests with a simple note that moves through draft, published and archived states.

## Key elements
- `summary`: states the module's role as the copy-me template and core-test anchor. It says the module SHOULD stay standalone (no dependency either way) and SHOULD NOT change shape lightly.
- `subdomain: generic`: classifies the module's subdomain.
- `tags: [tier:core]`: marks it as a core-tier module.
- `dependsOn: []`: no declared dependencies.
- `rateLimits.noteCreate`: the only rate limit.
  - `name`: "Note creation".
  - `namespace`: `note-create`.
  - `environmentVariable`: `NODE_NOTE_RATE_LIMIT_MAX`, which overrides the maximum.
  - `defaultMax`: `30`.
  - `windowMs`: `shared`.
  - `bounds`: covers notes created through `POST /notes`, "spent by success".
  - `audited`: `true`.

## Relationships
- `src/modules/notes/module.ts`: the code side of the same module. The manifest's rate-limit entry and metadata describe what that code implements. The file content alone doesn't show how `module.ts` consumes it.
- `src/modules/notes/openapi.yaml`: the API spec for the module. The `bounds` text refers to the `POST /notes` endpoint.

## Notes
- `dependsOn: []` is deliberate. The summary says the module should have no dependency in either direction.
- Per the `bounds` text, the limit is spent only on successful creations.
- `windowMs: shared` is a symbolic value, not a number of milliseconds. The file doesn't say where the shared window is defined.
