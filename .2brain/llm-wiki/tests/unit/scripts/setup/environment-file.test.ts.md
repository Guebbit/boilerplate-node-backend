---
source: tests/unit/scripts/setup/environment-file.test.ts
source_sha256: 347ea982d4a693fb756ff9b914fe546a717cef37986083e81557534aadf3d309
context_sha256: 8685fe125a6109763422a4c935e7738ac202c954f7e15c2a50883d7e472ebf9f
generated_at: 2026-12-14T14:17:42.218130+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/setup/environment-file.test.ts

## Purpose
Unit tests for the pure, text-level helpers behind `npm run setup`: filling placeholder values in `.env`-style content, generating secrets, and reading values back. No filesystem access is involved.

## Key elements
- **`describe('fillPlaceholders')`**: checks that
  - an exact `KEY=placeholder` line is replaced with the output of the supplied generator, and `filled` lists the key;
  - a key already set to a real value is left untouched;
  - a second pass over its own output is a no-op (idempotent);
  - a line that merely contains the placeholder as a substring (e.g. `change-me-but-longer`) is not touched;
  - several keys, each with its own placeholder, are filled independently in one pass. The generator receives the key name.
- **`describe('generateSecret')`**: the secret contains no `,` or `:`, is at least 32 characters, and differs on each call.
- **`describe('readEnvironmentValue')`**: returns a key's current value, returns `undefined` for a key the file never sets, and returns `undefined` for a commented-out (`#SECRET=x`) key.

## Relationships
Imports `fillPlaceholders`, `generateSecret` and `readEnvironmentValue` from `scripts/setup/environment-file.ts` and tests them directly.

## Notes
- `fillPlaceholders` takes `(content, [{ key, placeholder }], generator)` and returns `{ content, filled }`. Injecting the generator makes output deterministic.
- The `,` and `:` exclusions in `generateSecret` are described in the test as avoiding the key-ring separator and the placeholder-list separator.
- The file header comment says the real `.env-example` is covered end to end by a separate `first-run.test.ts`.
