---
source: scenarios/subjects.ts
source_sha256: 5667ac15ccd34ee42ccc665ff9df77117aed4bfc84505e5eeaf756e6c432a219
context_sha256: 4d4c24e3c78d8c561ebb8ebcc9f3a83cfeca7431d784a7129c2fddcf70501c77
generated_at: 2026-12-14T09:52:45.392075+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/subjects.ts

## Purpose
Exposes the ids and login credentials of Core's two seeded accounts (admin and ordinary user) for consumers that cannot import module code but still need to target a specific seeded row. The main consumer is a generated API client collection. The file deliberately imports only `@scenarios/accounts` and nothing generated. The collections that read it are loaded on demand, and the bundler must never reach `api.generated/` (guarded by `.dependency-cruiser.bootstrap.cjs`).

## Key elements
- `SUBJECTS` (the only export, declared `as const`):
  - `admin`: `{ id, email, password }`, built from `SEED_ADMIN_ID` and `seedCredentials.admin`.
  - `user`: `{ id, email, password }`, built from `SEED_USER_ID` and `seedCredentials.user`.

## Relationships
- `scenarios/accounts.ts`: the source of `SEED_ADMIN_ID`, `SEED_USER_ID` and `seedCredentials`. `SUBJECTS` re-exports these values rather than duplicating them. Per the file's comment, `accounts.ts` is the one place where credentials must stay fixed against the paired frontend's own `.env` copy. The seed passwords come from app config.
- `scripts/contracts/client-collections-bundle.ts` and `tests/unit/scripts/contracts/client-collections-values.test.ts` are graph neighbors. This file's content does not show how they use `SUBJECTS`. By its description, the generated client collections that read it are loaded on demand.

## Notes
- Covers only Core's two accounts. A module's own pinned rows live beside its fixtures, not here.
- Do not add imports from generated code (`api.generated/`). It would break the bundler's dependency boundary.
- Change credentials in `scenarios/accounts.ts`, not here.
