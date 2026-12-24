---
source: shared/rules/outbox.yaml
source_sha256: e32b414be5c2ff216ab41e9bb6e7f1ef33e7f668a4739269c261015b7bab28a3
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:28:38.504443+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/outbox.yaml

## Purpose
Declares the default retry-policy values for the transactional outbox as plain data. The comment describes it as the source the PHP twin copies. It is not read at boot. `npm run regenerate` uses it to write a generated TypeScript file in `src/kernel/`.

## Key elements
All keys sit under the top-level `outbox:` map. Units are in the key names.
- `retentionDays: 7`: days a published row is kept before the TTL index on `publishedAt` expires it.
- `maxAttempts: 10`: failed dispatches before a row is parked as `dead`.
- `leaseSeconds: 60`: how long a relay's claim on a row lasts. It must outlast one dispatch, or a slow dispatch is duplicated.
- `backoffBaseMs: 5000`: wait after the first failure. It doubles with each further failure.
- `backoffCapMs: 3600000`: upper bound on the wait (one hour), however many attempts have failed.

## Relationships
The dependency graph lists no neighbors. The file's own comments name two connections outside the graph:
- `npm run regenerate` generates a TypeScript file in `src/kernel/` from this file.
- The PHP twin copies these values.

## Notes
- Edit this file, not the generated TypeScript. Re-run `npm run regenerate` afterwards.
- `retentionDays`, `maxAttempts` and `leaseSeconds` can each be overridden by an environment variable (`NODE_OUTBOX_*`). The file doesn't give the exact variable names.
- The two backoff values are fixed and have no override.
- Keep `leaseSeconds` longer than a single dispatch takes.
