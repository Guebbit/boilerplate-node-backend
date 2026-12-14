---
source: tests/unit/scripts/contracts/asyncapi-breaking.test.ts
source_sha256: ca953a0fcc363ba49e457444db75927aa3da4685793e793e87cd3d598318becd
context_sha256: 68813db4a3acfb38376e68e11d18399d7ba1beb2324c11b37543305644cb568b
generated_at: 2026-12-14T09:20:09.372121+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/asyncapi-breaking.test.ts

## Purpose
Unit tests for the `breakingChanges` function from `scripts/contracts/asyncapi-breaking`. They check which differences between two AsyncAPI 3 documents are reported as breaking changes, and how acknowledged breaks are filtered out.

## Key elements
- `document(version, channels?)`: local helper that builds a minimal AsyncAPI `3.0.0` document with `info.title` "Events", the given `info.version`, and `channels` (default: a single `order.created` channel).
- `describe('breakingChanges')` cases:
  - Changing `info.version` is not breaking, including a "downgrade" from `2.0.0` to `0.1.0`.
  - Removing a channel (`order.created` replaced by `order.shipped`) is reported, with a change `path` of `/channels/order.created`.
  - The removal is still reported when `info.version` changes in the same edit, and it is the only change returned.
  - A third argument lists acknowledged breaks (`{ path, reason }`). A change whose `path` matches exactly (`/channels/order.created`) is omitted, while other removals (`/channels/order.paid`) are still reported.

## Relationships
- Imports `breakingChanges` from `scripts/contracts/asyncapi-breaking.ts`, the only module under test. The tests rely on its signature `(previous, next, acknowledged?)`, which returns an array of objects with a `path` field.

## Notes
- The tests only look at `path` (via `.map(({ path }) => path)`), not at other fields of the returned changes.
- The tests use the global `describe`/`it`/`expect` with no explicit imports, so they assume a test runner that provides these globals.
