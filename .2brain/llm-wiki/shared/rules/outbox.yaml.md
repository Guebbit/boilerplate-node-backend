---
source: shared/rules/outbox.yaml
source_sha256: e32b414be5c2ff216ab41e9bb6e7f1ef33e7f668a4739269c261015b7bab28a3
context_sha256: 5dd41d9926ebb3af1f6b46929117aaf0dedb6d5fb4428f8e16fc5a8a12e459c6
generated_at: 2026-12-14T07:33:49.630454+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/outbox.yaml

## Purpose
Declares the default retry and retention policy for the transactional outbox as plain data. The PHP twin copies these values. The file is not read at boot. `npm run regenerate` turns it into `src/kernel/outbox.ts`.

## Key elements
All keys live under the top-level `outbox:` mapping. Units are in the key names.
- `retentionDays: 7`: days a published row is kept before the TTL index on `publishedAt` expires it.
- `maxAttempts: 10`: number of failed dispatches before a row is parked as `dead`.
- `leaseSeconds: 60`: how long a relay's claim on a row lasts. It must outlast one dispatch, or a slow dispatch gets duplicated.
- `backoffBaseMs: 5000`: wait after the first failure. It doubles with each further failure.
- `backoffCapMs: 3600000`: upper bound on the wait (one hour), regardless of how many attempts have failed.

## Relationships
- `shared/rules/jobs.yaml` is a graph neighbor in the same `shared/rules/` directory. The file content shows no direct reference to it, so the nature of the link is not visible here.

## Notes
- `retentionDays`, `maxAttempts` and `leaseSeconds` can each be overridden by an environment variable (`NODE_OUTBOX_*`). The backoff pair (`backoffBaseMs`, `backoffCapMs`) is fixed and has no override.
- Edit this file and then run `npm run regenerate`. Do not hand-edit `src/kernel/outbox.ts`, because it is generated from this file.
- Keep `leaseSeconds` longer than the slowest expected dispatch.
