---
source: shared/rules/outbox.yaml
source_sha256: e32b414be5c2ff216ab41e9bb6e7f1ef33e7f668a4739269c261015b7bab28a3
context_sha256: 0151e8106fa5379eb4ff506a983409def1ae5ee87dbf1d82d6577295c8107f4c
generated_at: 2026-12-14T10:23:50.797106+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/outbox.yaml

## Purpose
Data file holding the transactional outbox's retry policy defaults, written as data so the PHP twin implementation can copy it. It is not read at boot: `npm run regenerate` turns it into `src/kernel/outbox.ts`.

## Key elements
All keys live under `outbox:`; units are in the key names.
- `retentionDays: 7` – days a published row is kept before the TTL index on `publishedAt` expires it.
- `maxAttempts: 10` – failed dispatches before a row is parked as `dead`.
- `leaseSeconds: 60` – how long a relay's claim on a row lasts. It must outlast one dispatch, or a slow dispatch gets duplicated.
- `backoffBaseMs: 5000` – wait after the first failure; doubles with each further failure.
- `backoffCapMs: 3600000` – upper bound on the wait (one hour), however many attempts have failed.

## Relationships
- `shared/cases/outbox-backoff.cases.yaml` – shares the outbox/backoff domain by name; it is presumably the case data for the backoff values here, but the file content doesn't say how it is used.
- `shared/contracts/asyncapi.domain-events.yaml` and `src/modules/account/asyncapi.domain-events.yaml` – domain-event contract files linked in the graph. This file doesn't reference them directly, so the link is not visible in its content.

## Notes
- `retentionDays`, `maxAttempts` and `leaseSeconds` can be overridden by `NODE_OUTBOX_*` environment variables. The backoff pair (`backoffBaseMs`, `backoffCapMs`) is fixed.
- Edit this file and rerun `npm run regenerate` to update the generated TypeScript. Don't edit the generated output by hand.
- The PHP twin copies these values, so changes here need to be mirrored there.
