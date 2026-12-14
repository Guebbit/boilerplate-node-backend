---
source: tests/unit/scenarios/personas.test.ts
source_sha256: bc26e888b10d8fea2fc4babb7adcfb3c890fb26a354a01e2f239f73ca59beccb
context_sha256: 3738f2cf8e1cf98a98866588ad167812a87b9c93c5faa45a8d07d4cdc8643872
generated_at: 2026-12-14T09:18:25.206132+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/personas.test.ts

## Purpose
Unit test that checks the internal consistency of the generated persona scenarios (`shared/scenarios/personas.generated.yaml`, loaded through `@scenarios/personas-schema`). It checks the personas against the generated authorization roles file and against a few invariants on accounts.

## Key elements
- `definedRoles`: a `Set` of `scope:name` strings. It is built at module load by reading and parsing `shared/rules/authorization-roles.generated.yaml` (resolved from `process.cwd()`) with `yaml`.
- `memberships`: every membership of every account in `PERSONA_NAMES`, flattened to `scope:role` strings.
- Test "only grants roles the roles file defines": each membership must be in `definedRoles`.
- Test "arms an authenticator on exactly the accounts that hold a staff role": the accounts with `state.authenticator` set must equal, in order, the accounts with at least one membership.
- Test "gives every account its own address and username": `email` and `username` must each be unique across all accounts.

## Relationships
- Imports `PERSONA_NAMES` and `personas` from `scenarios/personas-schema.ts` (via the `@scenarios` alias). The tests use these to enumerate account names and look up each account's data.

## Notes
- The file path is built from `process.cwd()`, so the tests must be run from the repository root.
- Test globals (`describe`, `it`, `expect`) are not imported, so the test runner must provide them globally.
- The authenticator test compares the two lists with `toEqual`, so it depends on both being in `PERSONA_NAMES` order.
- The "staff role" wording in the test name is equated with having any membership. The test doesn't check which roles those are.
- The roles test also depends on `shared/rules/authorization-roles.generated.yaml`, which it reads directly from disk rather than through an import.
