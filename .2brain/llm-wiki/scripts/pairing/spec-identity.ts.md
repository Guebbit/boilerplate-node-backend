---
source: scripts/pairing/spec-identity.ts
source_sha256: 12aee8162a41339152e60239371d82b4c58e9f3a36bb8f2fc2917c231b54bbab
context_sha256: 98d78408a0ce35f595ac52f37a019efcbbc4c0f58306bfd40611aaf21ab7f825
generated_at: 2026-12-14T07:22:56.165303+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/pairing/spec-identity.ts

## Purpose
Implements the cross-repo contract check. A set of files (specs, TLS pair, generated YAML) must be byte-for-byte identical in this backend repo and the paired frontend. A one-line edit on one side would silently fork what both sides' codegen believes they share, and a forked spec is still a valid spec, so neither CI would notice. The check tests IDENTITY (sha256 equality), not semantic equivalence.

## Key elements
- `RepoRole` (`'backend' | 'frontend'`): which side a checkout is.
- `SharedFile`: one shared file with a `backend` path and a `frontend` path. Two paths are needed because identity does not imply the same location.
- `THIS_REPO`: set to `'backend'`. The frontend's copy of this file differs here.
- `siblingRole(role)`: returns the opposite role.
- `SHARED_FILES`: the list of files that must match. Entries:
  - `openapi.yaml`
  - The public half of the async contract (backend path differs from the frontend path; the frontend receives it under its own name)
  - `authorization-keys.generated.yaml`
  - `frontend-links.generated.yaml` (the frontend's copy lives under `contracts/` with a different name)
  - `cookies.generated.yaml` (the frontend's copy lives under `contracts/` with a different name)
  - Three webhook-sink TLS `.pem` files: CA, cert and key.
- `SpecComparisonStatus` / `SpecComparison`: the result of one comparison. Status is `match`, `drift`, `missing-here` or `missing-there`. A comparison carries both paths and the sha256 of each side when the file exists.
- `hashFile(path)`: sha256 hex digest of a file.
- `compareSharedFiles(siblingRoot, here = cwd, role = THIS_REPO)`: compares every shared file. It never throws on a missing file and reports a status instead.
- `sharedFileProblems(comparisons)`: filters out the `match` results.
- `formatSharedFileProblems(comparisons, siblingRoot)`: builds the human-readable failure message. It returns `''` when nothing is wrong. The message includes the remediation commands.

## Relationships
- `check-spec-identity.ts` is the check script that consumes `compareSharedFiles` and the formatter to report problems.
- `sync-to-frontend.ts` is the `sync:frontend` step the failure message points to. Because every entry is produced in the backend, syncing applies the single correct direction.
- `tests/unit/scripts/pairing/spec-identity.test.ts` unit-tests this module.
- `tests/cross-cutting/contract-bundles.test.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are related through the dependency graph. The file does not itself show how they use it.

## Notes
- The frontend keeps a near-copy of this file. `THIS_REPO` differs, and the frontend version also exports a `fingerprint`. Per the header, a file added on one side is a one-line copy on the other.
- Membership rule: NECESSITY, meaning a fork would break something silently. Every entry is produced in the backend and copied to the frontend. Files kept identical only for convenience, and anything regenerable from a listed file, are excluded. Examples are the generated async-contract types file and the `contract.<tool>.*` collections.
- Missing files are separate statuses, not exceptions. If every entry is `missing-there`, the sibling checkout is probably in the wrong place. A single missing entry means a file was deleted.
- `describe` (not exported) prints `file ↔ siblingFile` when the two paths differ.
- The remediation text says to run `npm run contracts:bundle`, then `npm run sync:frontend`, then `npm run gen:api && npm run gen:asyncapi` in each repo. Those last outputs are repo-local and not shared.
- The file's header comment links to a design-rationale page on the shared file list and what earns a place on it.
