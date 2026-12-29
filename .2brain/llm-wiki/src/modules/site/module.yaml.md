---
source: src/modules/site/module.yaml
source_sha256: 3c1b427ad3dce48177cf638b3bfade78f2d91cccac0fa3d20a057bccf5f0f524
context_sha256: 217220c9a86d2ddfe8f933f8a9e484d91b9616da59d31b2d47cb9d3f02ba5b5d
generated_at: 2026-12-29T05:27:16.794022+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/module.yaml

## Purpose
Declarative manifest for the `site` module. It describes the module's role: it holds the operator identity (who runs the site), which `GET /config` publishes once it is set and which other modules print.

## Key elements
- `summary`: human-readable description of the module's role (operator identity exposed via `GET /config` and used by other modules).
- `subdomain: generic`: classifies the module under the generic subdomain.
- `tags: [tier:core]`: marks the module as core tier.
- `floor: platform`: places the module on the platform floor (layer).
- `dependsOn: []`: declares no dependencies on other modules.

## Relationships
- Sits next to `src/modules/site/module.ts`, the module's code. This manifest is the metadata for that implementation. The file's content doesn't show how the two are linked.
- The summary says `GET /config` and "other modules" consume the operator identity. The manifest names no specific consumers.

## Notes
- `dependsOn` is empty, so `site` is declared as a leaf with no module dependencies. Other modules can rely on it without creating a cycle through it.
