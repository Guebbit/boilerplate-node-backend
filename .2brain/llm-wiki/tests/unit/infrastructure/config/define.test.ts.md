---
source: tests/unit/infrastructure/config/define.test.ts
source_sha256: 8383b50d5c5b7355945cf88660bdb544731885f55f73e7ce42ba6ad343f05ff7
context_sha256: 7fdc5230a0f84924bcc3a66f1402f075d6a38934f8e31899fe26299d1b47a5d3
generated_at: 2026-12-14T09:02:35.633013+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/define.test.ts

## Purpose
Unit tests for `src/infrastructure/config/define.ts`: the config slice accessor, `isRelaxedIn`, and the boot gate `assertConfigIn`. The tests pin the gate's contract: all mistakes reported in one message, shape rules enforced everywhere, presence rules relaxed only in development/test, and credentials never echoed in errors.

## Key elements
- **`slice`**: a sample `defineConfig` slice (`sample`) with one field of each kind (`int`, `flag`, production-only `secret`, required `text`) plus a `check` that rejects a limit above 100 while the `NODE_SAMPLE_ON` flag is true.
- **`GOOD`**: a production-shaped environment that satisfies `slice`.
- **`isRelaxedIn`**: a table test. `development` and `test` are relaxed. `production`, `staging` and an undefined `NODE_ENV` are not.
- **Accessor tests**:
  - Returns typed values with defaults filled in.
  - Sees overrides set via `setEnvironment` on the next call.
  - Ignores later writes to `process.env`, because the environment is read once.
  - Returns the same object while nothing has changed, and that object is frozen.
  - Throws `ConfigError` naming the variable and the offending value.
  - Never echoes values of fields marked `sensitive`.
- **`readIn`**: parses the environment it is given rather than the store, and returns `undefined` for a misfit value instead of throwing.
- **`assertConfigIn` tests**:
  - Passes a good deployment.
  - Produces a single "Refusing to boot" message that groups invalid values and missing/too-short/placeholder values.
  - Runs the slice `check` on parsed values, but skips it when a value is already invalid.
  - Production-only rules apply outside development/test, including `staging` and an unset `NODE_ENV`.
  - Plain presence rules apply in development but not in test.
  - Shape errors are still refused under test.
  - Key rings (comma-separated) are checked member by member.
  - `skipWhen` on a secret: the presence rule is enforced unless the other variable (for example `NODE_SAMPLE_MODE=opaque`) skips it, and a skipped placeholder is not flagged.
  - `minBytes` keys: 32 bytes are accepted as hex, base64 or base64url, including versioned ring entries (`v2:...`). Values that are long in characters but short in bytes are refused, as are values that are not valid hex or base64. One weak ring entry refuses the whole ring.
  - `slice.slice.fields` lists fields in declaration order, for the generated config page.

## Relationships
- **`src/infrastructure/config/define.ts`**: the module under test. It supplies `defineConfig`, `assertConfigIn`, `isRelaxedIn`, `ConfigError`, and the `.slice`/`.readIn` members of the accessor.
- **`src/infrastructure/config/fields.ts`**: supplies the field builders `int`, `flag`, `secret` and `text` used to declare the sample slices.
- **`tests/support/environment.ts`**: imported as `@tests/environment`. It provides `setEnvironment`, `setProcessEnvironment` and `resetEnvironment` for manipulating the environment the accessor reads. `resetEnvironment` runs in `afterEach` for the accessor and `readIn` suites.

## Notes
- `assertConfigIn` tests pass explicit environment objects and never touch the store. Only the accessor and `readIn` suites need `resetEnvironment`.
- The error-message regexes are anchored and exact in places, so changing message wording or group order in `define.ts` will break them.
- The byte-length tests include comments explaining why: 40 hex characters would overcount as base64, and `Buffer.from(x, "base64")` silently skips bad characters.
