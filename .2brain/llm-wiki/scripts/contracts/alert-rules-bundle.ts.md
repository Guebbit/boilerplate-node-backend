---
source: scripts/contracts/alert-rules-bundle.ts
source_sha256: 2b7f43776945ddd5b352b5bb9b5c0a7735bcc22392972dbbcbc763e5d5137e77
context_sha256: 6c44484755d162561098b224da7573dc7f64d42626e5b592dcd728a136ee5300
generated_at: 2026-12-14T09:57:31.924884+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/alert-rules-bundle.ts

## Purpose
A `tsx` script that produces the Prometheus alert-rules file (`docker/observability/prometheus.alert-rules.yaml`) and its test file (`prometheus.alert-rules.test.yaml`). Each is assembled from a root file plus one fragment per module. It runs as part of `npm run regenerate`. With `--check`, it asserts that both files are not stale instead of writing them.

## Key elements
- `OBSERVABILITY`: the `docker/observability` folder under `REPO_ROOT`. It holds the root inputs and the generated outputs.
- Call to `assembleAlertRules({ rulesRootFile, testsRootFile, modulesRoot })`: returns `{ rules, tests }`, the text of the two files. The inputs are `prometheus.alert-rules.root.yaml`, `prometheus.alert-rules.test.root.yaml` and `MODULES_ROOT`.
- Two `writeOrCheck(...)` calls: one for `prometheus.alert-rules.yaml` with `rules`, one for `prometheus.alert-rules.test.yaml` with `tests`. Both pass `'its fragments'` and `'npm run regenerate'` as the remaining arguments.

The script exports nothing. Everything runs at module top level.

## Relationships
- `./alert-rules-assembly`: provides `assembleAlertRules`, which builds the rules and tests text from the root files and the per-module fragments.
- `./generated-file`: provides `writeOrCheck`, which writes each output or, in check mode, verifies it is up to date.
- `../modules-on-disk`: provides `REPO_ROOT` and `MODULES_ROOT`. These give the output location and where the module fragments are found.

## Notes
- The `--check` handling is not in this file. It is described in the header comment, so presumably `writeOrCheck` handles it.
- Do not edit the two output YAML files by hand. Change the root files or the module fragments, then regenerate.
- The header comment has a `@see` pointer to a regeneration doc. That path does not exist in the repository, so it is not linked here.
