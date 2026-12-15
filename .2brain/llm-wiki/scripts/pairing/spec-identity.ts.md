---
source: scripts/pairing/spec-identity.ts
generated_at: 2026-12-14T10:12:22.740451+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/pairing/spec-identity.ts

## Purpose
Implements the cross-repo contract check. A set of files (specs, generated YAML, TLS pems) must be byte-for-byte identical between this backend repo and the paired frontend. Codegen on both sides reads them, so a silent fork would go unnoticed by either CI. The check is deliberately about identity (sha256 of file bytes), not semantic equivalence. The frontend carries a copy of this file with the same list and comparison; only `THIS_REPO` differs, and the frontend's copy also exports a `fingerprint`.

## Key elements
- `RepoRole` – `'backend' | 'frontend'`.
- `SharedFile` – a pair of paths (`backend`, `frontend`), since an identical file can live at different locations on each side.
- `THIS_REPO` – this checkout's role (`'backend'`); the one value that differs from the frontend copy.
- `siblingRole(role)` – returns the opposite role.
- `SHARED_FILES` – the list of files that must match: `openapi.yaml`, the shared half of the async contract (backend path `asyncapi.public.yaml`, as written in the list, mapped to the frontend's `asyncapi.yaml`), the authorization-keys, frontend-links and cookies generated YAMLs, and the three webhook-sink TLS pem files (CA, cert, key).
- `SpecComparisonStatus` / `SpecComparison` – result of one comparison: `file`, `siblingFile`, optional `ours`/`theirs` hashes, and status `match | drift | missing-here | missing-there`.
- `hashFile(filePath)` – sha256 hex digest of a file.
- `compareSharedFiles(siblingRoot, here = process.cwd(), role = THIS_REPO)` – compares every shared file. It never throws on missing files and reports them as statuses instead.
- `sharedFileProblems(comparisons)` – filters out the `match` entries.
- `formatSharedFileProblems(comparisons, siblingRoot)` – builds the human-readable failure message. It returns `''` when there are no problems.

## Relationships
- `scripts/pairing/check-spec-identity.ts` and `scripts/pairing/sync-to-frontend.ts` are neighbors in the same directory. The message text refers to `npm run sync:frontend`, which copies the files across, and describes the check that these functions power. This file does not import either of them.
- `tests/unit/scripts/pairing/spec-identity.test.ts` is the unit test for this module.
- `tests/cross-cutting/contract-bundles.test.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are graph neighbors that relate to this file through the dependency graph. The file content shows no direct interaction beyond that.

## Notes
- Every entry in `SHARED_FILES` is produced in the backend and copied to the frontend, so there is never a question of which side is right. The failure message tells you to run `npm run contracts:bundle` and then `npm run sync:frontend` in the backend. After that, run `npm run gen:api && npm run gen:asyncapi` in each repo.
- Membership rule: a file earns a place only if a fork would break something silently. Files that are only kept identical for convenience, and anything regenerable from a listed file, are excluded. The generated asyncapi types file and the `contract.<tool>.*` collections are explicitly excluded.
- The backend's full `asyncapi.yaml` is not compared directly. Only its shared subset, the public half, is what maps to the frontend's `asyncapi.yaml`.
- A missing sibling checkout shows up as every entry being `missing-there`, whereas one deleted file shows up as a single entry.
- The hash is sha256 rather than md5, so the printed checksums don't prompt questions when pasted into issues.
- Adding a file means adding the same entry on both sides.
