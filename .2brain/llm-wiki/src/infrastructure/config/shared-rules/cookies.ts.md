---
source: src/infrastructure/config/shared-rules/cookies.ts
source_sha256: 399703fb8ea7418bc7fbeb726a2edbd44b253bad561864dbdfd704888630293c
context_sha256: 23cbdc84fd48b78b8949c052fd9402b4b5fc390a9389de5ac217eafc7b299f40
generated_at: 2026-12-14T10:37:52.464492+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/cookies.ts

## Purpose
Defines the Zod schemas for the cookie inventory: every cookie (or, in the frontend's own file, browser storage item) an app sets. One row format serves both the per-module fragment files and the joined `shared/rules/cookies.generated.yaml`. It imports only `zod` (the header says relative imports only, see `load.ts`).

## Key elements
- `cookieRowSchema` (not exported): a strict object describing one row. Fields:
  - `name`: the wire name, non-empty.
  - `setter`: `backend`, `frontend` or `library`.
  - `kind`: `cookie`, `localStorage` or `sessionStorage`.
  - `purpose`: a non-empty one-sentence description, printed in the GDPR table.
  - `necessity`: `necessary` (the ePrivacy Art. 5(3) exemption) or `preference`.
  - `secret`: boolean. When true, the log scrubber never writes the value.
  - `maxAgeMs`: optional positive integer lifetime in ms.
  - `lifetime`: optional `sessionTier` or `challenge`, for lifetimes that are not constants.
- `rowId` (not exported): row keys must match `/^[a-z][A-Za-z0-9]*$/` (camelCase), because the frontend uses the id as a translation key.
- `cookiesFragmentSchema`: the shape of a module's own `cookies.yaml`, `{ cookies: Record<rowId, row> }`. It is joined into the generated file by `npm run regenerate`. It applies no whole-inventory rules.
- `cookiesSchema`: the shape of `shared/rules/cookies.generated.yaml`, the same record plus three checks:
  - the inventory is not empty;
  - no row has both `maxAgeMs` and `lifetime`;
  - no `name` appears twice.

## Relationships
- `scripts/contracts/fragments.ts` and `tests/unit/scripts/contracts/cookies-bundle.test.ts` sit on the fragment-to-bundle side. This is the `npm run regenerate` join described in the file's comments.
- `src/infrastructure/config/shared-rules/registry.ts` is the shared-rules registry neighbor. The file content does not show how the two connect.
- `tests/unit/infrastructure/config/cookies-schema.test.ts` tests these schemas.

## Notes
- All objects are `strictObject`, so an unknown key is rejected. The comment says an extra key is a typo, or a behaviour that belongs in code.
- Duplicate-name checking lives only in `cookiesSchema`, not in the fragment schema. A name can clash across two fragments, so it can only be caught after the join.
- The `refine` calls use `message` with an `eslint-disable` for the deprecation rule. The comments say zod 4 still accepts `message`, and that moving every refine to `error` is a separate sweep.
