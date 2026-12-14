---
source: src/infrastructure/config/shared-rules/cookies.ts
source_sha256: 399703fb8ea7418bc7fbeb726a2edbd44b253bad561864dbdfd704888630293c
context_sha256: 23cbdc84fd48b78b8949c052fd9402b4b5fc390a9389de5ac217eafc7b299f40
generated_at: 2026-12-14T07:47:09.960846+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/cookies.ts

## Purpose
Defines the Zod schemas for the cookie inventory: every cookie (or, in the frontend's own file, browser storage item) an app sets. One row format serves both the per-module fragment files and the joined generated inventory. It uses relative imports only (see `load.ts`).

## Key elements
- `cookieRowSchema` (not exported): strict object describing one row.
  - `name`: non-empty wire name.
  - `setter`: `backend`, `frontend` or `library`.
  - `kind`: `cookie`, `localStorage` or `sessionStorage`.
  - `purpose`: non-empty plain sentence, printed in the GDPR table.
  - `necessity`: `necessary` (the ePrivacy Art. 5(3) exemption) or `preference`.
  - `secret`: boolean; the log scrubber never writes the value of a secret.
  - `maxAgeMs`: optional positive integer lifetime in ms.
  - `lifetime`: optional `sessionTier` or `challenge`, for lifetimes that are not constants.
- `rowId` (not exported): camelCase key regex `^[a-z][A-Za-z0-9]*$`. The frontend uses it as a translation key.
- `cookiesFragmentSchema`: shape of a module's own cookie fragment file, a strict `{ cookies: record<rowId, row> }`. Per-fragment, it checks no whole-inventory rules.
- `cookiesSchema`: shape of the joined inventory file. It has the same record, plus three refinements:
  - the inventory must not be empty;
  - no row may set both `maxAgeMs` and `lifetime`;
  - no `name` may appear twice.

## Relationships
- `scripts/contracts/fragments.ts` and `cookies-bundle.test.ts`: fragments are joined into the generated inventory by `npm run regenerate`. The bundle test covers that scripts/contracts step.
- `registry.ts` in the same folder is a neighbor, presumably where shared-rule schemas are registered.
- `cookies-schema.test.ts` unit-tests these schemas.

## Notes
- Both schemas are strict, so an unknown key is rejected as a typo or as behaviour that belongs in code.
- The duplicate-name check lives only on `cookiesSchema`. A name can clash across two fragments, so it can only be caught after joining.
- The `eslint-disable` comments for `@typescript-eslint/no-deprecated` exist because zod 4 still accepts `message` in `refine`.
