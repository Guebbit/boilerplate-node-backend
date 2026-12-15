---
source: tests/unit/scenarios/personas.test.ts
source_sha256: bc26e888b10d8fea2fc4babb7adcfb3c890fb26a354a01e2f239f73ca59beccb
context_sha256: 3738f2cf8e1cf98a98866588ad167812a87b9c93c5faa45a8d07d4cdc8643872
generated_at: 2026-12-14T14:03:34.360016+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/personas.test.ts

## Purpose
Unit test that checks the internal consistency of the generated persona data (`shared/scenarios/personas.generated.yaml`, loaded through `@scenarios/personas-schema`) against the generated authorization roles file. It guards against personas being granted undefined roles, inconsistent authenticator setup, or duplicate identities.

## Key elements
- `definedRoles`: a `Set` of `scope:name` strings, built by reading and parsing `shared/rules/authorization-roles.generated.yaml` (resolved from `process.cwd()`) with `yaml`.
- `memberships`: a flat list of `scope:role` strings covering every membership of every account in `PERSONA_NAMES`.
- Test "only grants roles the roles file defines": each membership must be in `definedRoles`.
- Test "arms an authenticator on exactly the accounts that hold a staff role": the accounts with `state.authenticator` set must equal (in order) the accounts with at least one membership.
- Test "gives every account its own address and username": `email` and `username` must each be unique across all accounts.

## Relationships
- Imports `PERSONA_NAMES` and `personas` from `scenarios/personas-schema.ts` (via the `@scenarios` alias). These supply the account names and the persona data under test.

## Notes
- The roles file is read directly from disk, not through the schema module, and is located via `process.cwd()`, so the test assumes it runs from the repo root.
- The authenticator test uses `toEqual` on arrays built in `PERSONA_NAMES` order, so it compares membership of the two sets and also relies on both lists being filtered from the same ordering.
- `describe`/`it`/`expect` are used without imports, so they come from the test runner's globals.
