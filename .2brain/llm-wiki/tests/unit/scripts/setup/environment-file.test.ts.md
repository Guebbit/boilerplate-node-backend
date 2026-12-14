---
source: tests/unit/scripts/setup/environment-file.test.ts
source_sha256: a3b3e6688c3a25cb8b029e23a59f4f9c7d0409c594ea011bf87b710b599eaef0
context_sha256: 8685fe125a6109763422a4c935e7738ac202c954f7e15c2a50883d7e472ebf9f
generated_at: 2026-12-14T09:32:24.263552+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/setup/environment-file.test.ts

## Purpose
Unit tests for the pure, text-level part of `npm run setup`: `fillPlaceholders` and `generateSecret` from `scripts/setup/environment-file`. No filesystem is touched.

## Key elements
- **`describe('fillPlaceholders')`** – checks that the function takes env-file text, a list of `{ key, placeholder }` entries and a secret generator callback, and returns `{ content, filled }`. Cases:
  - An exact `KEY=placeholder` line is replaced with the generated value, and the key is listed in `filled`.
  - A key already set to a real value is left untouched, and `filled` is empty.
  - It is idempotent: a second pass over its own output changes nothing and fills nothing.
  - A line that only contains the placeholder as a substring (e.g. `change-me-but-longer`) is never modified.
  - Several keys are filled independently in one pass. The generator receives the key (`generated-for-A`), unrelated lines are kept, and `filled` preserves order (`['A', 'C']`).
- **`describe('generateSecret')`** – checks that the secret contains neither `,` nor `:`, is at least 32 characters long, and differs on every call.

## Relationships
- Imports `fillPlaceholders` and `generateSecret` from `scripts/setup/environment-file.ts`, the only module under test.

## Notes
- The tests say `generateSecret` must avoid `,` and `:` because they are the "key-ring separator" and "placeholder-list separator". This implies secrets are used in comma- or colon-delimited values.
- The generator is injected as a callback in the `fillPlaceholders` tests, which makes the output deterministic.
- The header comment says `first-run.test.ts` covers the real `.env-example` end to end, so this file stays at the pure text level.
