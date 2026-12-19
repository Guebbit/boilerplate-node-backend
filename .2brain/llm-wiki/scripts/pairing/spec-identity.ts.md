---
source: scripts/pairing/spec-identity.ts
source_sha256: 12aee8162a41339152e60239371d82b4c58e9f3a36bb8f2fc2917c231b54bbab
context_sha256: 98d78408a0ce35f595ac52f37a019efcbbc4c0f58306bfd40611aaf21ab7f825
generated_at: 2026-12-19T06:06:43.271565+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/pairing/spec-identity.ts

## Purpose
Implements the cross-repo contract check. A fixed set of files (OpenAPI/AsyncAPI specs, authorization keys, frontend links, cookies, demo webhook TLS pair) must be byte-for-byte identical in this backend repo and the paired frontend. Codegen on both sides reads these files, and a forked spec is still a valid spec, so neither CI would notice the fork. The check compares identity (hash equality), not semantic equivalence. The frontend carries a near-copy of this file.

## Key elements
- `RepoRole` (`'backend' | 'frontend'`): which side a checkout is.
- `SharedFile`: one shared file with a `backend` path and a `frontend` path. Two paths are needed because the locations can differ.
- `THIS_REPO`: set to `'backend'`. This is the value that differs in the frontend's copy.
- `siblingRole(role)`: returns the opposite role.
- `SHARED_FILES`: the list of files that must match. Each is produced in the backend and copied to the frontend. Entries:
  - `openapi.yaml`
  - the public half of the async contract, which lands in the frontend as `asyncapi.yaml`
  - the authorization keys
  - `frontend-links`
  - `cookies`
  - three webhook-sink TLS files (CA, cert, key)
- `SpecComparisonStatus` (`match | drift | missing-here | missing-there`) and `SpecComparison` (`file`, `siblingFile`, `ours`, `theirs`, `status`): the shape of one comparison result.
- `hashFile(path)`: returns the sha256 hex digest of a file.
- `compareSharedFiles(siblingRoot, here = process.cwd(), role = THIS_REPO)`: compares every shared file against the sibling checkout. It never throws on a missing file and reports a status instead.
- `sharedFileProblems(comparisons)`: filters out the `match` results.
- `formatSharedFileProblems(comparisons, siblingRoot)`: builds the human-readable failure message. It returns `''` when there are no problems. The message lists forked files with both hashes, files absent here, and files absent from the sibling. It ends with remediation commands: `npm run contracts:bundle`, `npm run sync:frontend`, then `npm run gen:api && npm run gen:asyncapi`.
- `describe` (internal): names a pair as one path, or as `a ↔ b` when the paths differ.

## Relationships
The neighbor list gives no import edges, so these links are inferred from file names and from the text of this file.
- `check-spec-identity.ts` is the likely CLI entry point that runs the comparison and prints the formatted problems.
- `sync-to-frontend.ts` is the likely counterpart that copies the files. The failure message tells users to run `sync:frontend`, and it relies on the rule that every entry is produced in the backend.
- Tests: `tests/unit/scripts/pairing/spec-identity.test.ts` covers this module. `tests/cross-cutting/contract-bundles.test.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are also graph neighbors.

## Notes
- Membership rule: a file belongs on the list only if forking it would silently break something, and it must be produced in the backend. Convenience copies and anything regenerable from a listed file are excluded. The file's header comments point to a pairing-and-ports doc for the reasoning.
- The generated async types file and the `contract.<tool>.*` collections are deliberately absent. They are outputs of listed files, and the types file is gitignored.
- A `missing-there` result for every entry means the sibling checkout was not found where expected. A single `missing-there` result means one file was deleted. The "never throws" design exists to keep these two cases distinct.
- The frontend's copy of the file also exports a `fingerprint`, which this repo does not need.
- `sha256` is used instead of `md5` so that digests pasted into issues and commit messages do not raise questions about a deprecated algorithm.
- The failure message states the file count from `SHARED_FILES.length`.
