---
source: shared/rules/outbox.yaml
source_sha256: e32b414be5c2ff216ab41e9bb6e7f1ef33e7f668a4739269c261015b7bab28a3
context_sha256: 60de899ee5f8838f2c2b6bef9322a5e64787ac487cd90ea63a239f652bb323e4
generated_at: 2026-12-24T23:39:31.958409+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/outbox.yaml

## Purpose
Declares the default retry and retention policy for the transactional outbox as plain data, so the PHP twin can copy the same values. The file is not read at boot. `npm run regenerate` turns it into `src/kernel/outbox.ts`.

## Key elements
All keys sit under the top-level `outbox:` map. Units are in the key names.
- `retentionDays: 7` is how many days a published row is kept before the TTL index on `publishedAt` expires it.
- `maxAttempts: 10` is the number of failed dispatches after which a row is parked as `dead`.
- `leaseSeconds: 60` is how long a relay's claim on a row lasts. It must outlast one dispatch, or a slow dispatch gets duplicated.
- `backoffBaseMs: 5000` is the wait after the first failure. It doubles with each further failure.
- `backoffCapMs: 3600000` is the upper bound on the wait (one hour), however many attempts have failed.

## Relationships
- `shared/cases/outbox-backoff.cases.yaml` is the neighboring cases file for the backoff behavior. The values here are the defaults that behavior is described by.
- `shared/contracts/asyncapi.domain-events.yaml` is the domain-events contract in the same `shared/` area. This file contains no direct reference to it.

## Notes
- `retentionDays`, `maxAttempts` and `leaseSeconds` can be overridden by `NODE_OUTBOX_*` environment variables. The two backoff values are fixed.
- Edit this file, not the generated `src/kernel/outbox.ts`, and then rerun `npm run regenerate`. The PHP twin copies these values, so it needs the same change.
