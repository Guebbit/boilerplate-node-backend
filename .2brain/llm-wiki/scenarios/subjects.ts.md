---
source: scenarios/subjects.ts
source_sha256: 5667ac15ccd34ee42ccc665ff9df77117aed4bfc84505e5eeaf756e6c432a219
context_sha256: 4d4c24e3c78d8c561ebb8ebcc9f3a83cfeca7431d784a7129c2fddcf70501c77
generated_at: 2026-12-14T07:04:21.003973+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/subjects.ts

## Purpose
Exposes the seeded ids and login credentials of Core's two accounts (admin and ordinary user) for consumers that can't import module code but still need to target a specific seeded row. The main consumers are generated API client collections. It is deliberately free of any import from generated code.

## Key elements
- `SUBJECTS` (const, `as const`): an object with two entries, `admin` and `user`. Each entry holds `id`, `email` and `password`. The ids come from `SEED_ADMIN_ID` / `SEED_USER_ID`, and the email and password come from `seedCredentials.admin` / `seedCredentials.user`.

## Relationships
- Imports `SEED_ADMIN_ID`, `SEED_USER_ID` and `seedCredentials` from `@scenarios/accounts` (`scenarios/accounts.ts`). That file is the single source of truth for these credentials, and `SUBJECTS` re-exports them rather than duplicating them.
- `scripts/contracts/client-collections-bundle.ts` and `tests/unit/scripts/contracts/client-collections-values.test.ts` are graph neighbors. Nothing in this file shows how they use it, but the header says the client collections that read it are loaded on demand.

## Notes
- The file must not import anything from `api.generated/`. The bundler must never reach that directory, and `.dependency-cruiser.bootstrap.cjs` guards this.
- It covers Core's two accounts only. A module's own pinned rows live beside that module's fixtures.
- The seed credentials must stay fixed against the paired frontend's own `.env` copy. This is why they are defined only in `@scenarios/accounts`.
