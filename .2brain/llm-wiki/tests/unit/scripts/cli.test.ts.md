---
source: tests/unit/scripts/cli.test.ts
source_sha256: 878dd50a1aad1e65f453fcfd0668a37e17543e847d0858e7fd38497bcf3f9216
context_sha256: 3e329361d3f0c4b5be7e634db3ce9be5efc4b7f8ac1766f4d0dc9107669589aa
generated_at: 2026-12-19T04:48:19.121728+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/cli.test.ts

## Purpose
Unit tests for the script command-line helpers in `scripts/cli.ts`. These helpers read switches and values from `process.argv`. The tests check that parsing is lenient: flags the script doesn't know (for example ones added by npm or by a sibling script) never cause an error.

## Key elements
- `originalArguments`: the runner's `process.argv`, saved at module load.
- `startedWith(...rest)`: sets `process.argv` to `['node', <script name>, ...rest]` to simulate a script launch.
- `afterEach`: restores `process.argv` so cases don't affect each other.
- `describe('hasFlag')`: checks that:
  - a given switch (`--check`) returns true;
  - an absent switch returns false;
  - a switch is found among a positional argument and unknown flags (`--unknown=1 --dry-run`);
  - a valued flag with a different name (`--only=shard-03`) isn't mistaken for the switch `force`.
- `describe('flagValue')`: checks that:
  - both `--limit 2` and `--limit=3` are read;
  - a missing flag returns `undefined`.

## Relationships
- Imports `hasFlag` and `flagValue` from `scripts/cli.ts`, the only module under test. The tests call them with bare flag names, without the leading `--`.

## Notes
- The tests mutate the global `process.argv` and rely on `afterEach` to restore it.
- `describe`, `it`, `expect` and `afterEach` are not imported, so they come from the test runner's globals.
