---
source: scripts/contracts/check-asyncapi-breaking.ts
source_sha256: 7f1ec78913bb98c9a4f9f725271190631ec2d96b04dbba89a27ab66960cc1004
context_sha256: 26e835281431c3dcf7b8b8a0a39c2fb0775f1e144a44b3648ecb25db5095f175
generated_at: 2026-12-19T04:27:32.742993+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/check-asyncapi-breaking.ts

## Purpose
A CLI gate (run via `npm run check:contracts`) that fails when the public AsyncAPI bundle, the partner-facing webhook event catalogue, drops or narrows something subscribers already depend on. It compares the bundle on disk against the bundle built at the merge-base with `origin/main`, which is the same "what would this ship" comparison `scripts/mutation/run-diff.ts` uses. The `--base=<ref>` flag overrides the base ref.

## Key elements
- `BUNDLE`: the one bundle file the gate checks, the generated public AsyncAPI bundle at the repo root (not committed).
- `base`: the comparison ref. It comes from `flagValue('base')` and defaults to `origin/main`.
- `bundleAt(ref)`: builds the bundle as it would have been at `ref`. The bundle isn't committed, so it can't use `git show`. Instead it:
  - runs `git archive` to export the tree to a temp dir and extracts it with `tar`;
  - symlinks the repo's `node_modules` into the extracted tree;
  - runs that tree's own bundle build script (`scripts/contracts/build-bundles.ts asyncapi-public`) via `npx tsx`;
  - reads the resulting file and removes the temp dir.
  - It returns `undefined` on any failure, but rethrows `CommandTimeoutError`.
- `describe(change)`: formats a breaking change as `path (action): before -> after`.
- `majorVersion(version)`: returns the leading major segment of an AsyncAPI version string.
- Top-level flow:
  - Resolve the merge-base commit.
  - Build the `before` bundle and read the `after` bundle from disk.
  - Parse both with `@asyncapi/parser`.
  - Call `breakingChanges` on the two `.json()` documents.
  - Print the results and set the exit code.

## Relationships
- `../git-base` (`mergeBase`): resolves the base commit. The label `'asyncapi-breaking'` is passed in.
- `./asyncapi-breaking` (`breakingChanges`): does the actual diff. It also handles ignoring `/info/version`.
- `./run-with-timeout` (`runWithTimeout`, `CommandTimeoutError`): wraps the `git`, `tar` and `npx` child processes.
- `../modules-on-disk` (`REPO_ROOT`): locates the repo, its `node_modules` and the bundle on disk.
- `../cli` (`flagValue`): parses `--base`.

## Notes
- Exit codes:
  - `0` means pass. That covers: no merge-base; the bundle didn't exist or couldn't be built at the base; the bytes are identical; a major AsyncAPI version change; no breaking changes found.
  - `1` means breaking changes were found.
  - `2` means a parse failure or an unexpected error. For a parse failure it suggests running `npm run lint:asyncapi`.
- A build failure at the base reads as "didn't exist" and passes. A hung child process instead throws `CommandTimeoutError`, so it fails the gate loudly rather than passing silently.
- A major-version bump is treated as the deliberate, reviewed break. The script skips the diff because `@asyncapi/diff` throws a `TypeError` across major versions.
- Both documents are parsed with `@asyncapi/parser` first because `@asyncapi/diff` needs dereferenced input.
- The "after" side is read from disk, so run `npm run regenerate` first to refresh it.
- The module runs at import time with top-level side effects and `process.exit` calls, so it is not importable as a library.
