---
source: src/modules/users/tests/contract/api.contract.test.ts
source_sha256: bc8326484d671a5dfb27b069f7374ee5bbb6b637394166ef02d3b1c2a47e1f8f
context_sha256: d3b26953250dbabb1bd37d53de960003fdb2b56756e495183b2124cd6dd469e0
generated_at: 2026-12-14T12:25:53.296501+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/contract/api.contract.test.ts

## Purpose
Contract tests for the `/users` and `/account` HTTP endpoints. Its main job is to guard against credential leaks: the `User` schema in `openapi.yaml` declares `additionalProperties: false`, so any undeclared field on a user response (a password, an argon2 hash) fails here, not only the fields someone thought to name.

## Key elements
- `setupTestDb()`: sets up the test database for the suite.
- `jest.mock('@infrastructure/observability/audit', ...)`: replaces the audit port with `auditPortMock()` from `@tests/ports`. It is replaced rather than spied on because `jest.spyOn` can't redefine the non-configurable getter a CommonJS namespace import exposes under swc.
- `assertNoCredentials(payload)`: serializes a response body and asserts it contains neither `password` nor `$argon2`.
- `activeOf(id)` and `roleOf(id)`: helpers that read an account's stored `active` flag and its current tenant role (via `accessService.rolesOf` for `DEPLOYMENT_TENANT_ID`).
- `storePhone(userId, phone)`: stores a phone encrypted with `encryptPii` under `phoneAad(userId)`, as production does. The user factory writes plaintext, which no code path reads back.
- `describe` blocks visible in this part of the file:
  - `GET /users`:
    - checks that no credentials are exposed;
    - checks that each list item carries `role`, as `GET /users/:id` does;
    - checks the `deleted` query values (absent, `only`, `include`);
    - checks that list items omit `phone`, `website` and `pendingEmail` but include `actions`.
  - `GET /users/{id}`: contract check plus no credentials.
  - `GET /account`: contract check, no credentials, and `Cache-Control: no-store`.
  - `POST /account/signup`: a 201 for a new account with no credentials, and a 409 for an already-registered email.
  - `POST /users` (admin create):
    - a null `imageUrl` gets a 422;
    - a `locale` such as `PT-br` is stored as `pt-BR`, and a malformed tag like `en-a` gets a 422;
    - an account is created without a password, and `USER_SETUP_REQUESTED` is emitted for it;
    - a `password` or `sendSetupEmail` in the body gets a 422;
    - undeclared columns (`verifiedAt`, `analyticsConsent`, `phone`) get a 422 and no user is created.
  - `PUT /users/{id}`: begins at the end of the visible content.

## Relationships
- `@tests/http` (`api`, `authenticateAs`, `authenticateAsRole`) and `@tests/contract` drive authenticated requests and apply the contract validation. The `@tests/http` and `@tests/contract` modules are not among the listed neighbors.
- `src/modules/users/tests/factories.ts` provides `createUser`, `PLAIN_PASSWORD` and `userRepository`. `userRepository` is also used for direct reads and writes (`findById`, `findOne`, `updateMany`).
- `src/modules/access/index.ts` provides `accessService`, and `src/modules/access/tests/factories.ts` provides `membershipModel`.
- `src/kernel/access/tenant.ts` provides `DEPLOYMENT_TENANT_ID`, used when resolving roles.
- `src/kernel/events.ts` provides `markDomainEventsWired`, `onDomainEvent` and `resetDomainEvents`. The tests use them to observe `USER_SETUP_REQUESTED`, which comes from `src/modules/users/events.ts`.
- `src/kernel/outbox.ts` provides `settleOutboxNudges`, which the tests await before asserting on events.
- `src/infrastructure/security/pii-encryption.ts` provides `encryptPii`, and `src/modules/users/model.ts` provides `phoneAad`. Both are used in `storePhone`.
- `src/infrastructure/observability/audit.ts` is mocked at module level, as described above.
- `src/kernel/config.ts` provides `reauthWindowSeconds`, and `tests/support/clock.ts` provides `freezeDate` and `advanceDate`. Both are imported and presumably used in tests beyond the visible part.
- `tests/support/api.ts` backs the HTTP helpers.

## Notes
- `?role=` filtering on `GET /users` was deliberately removed. Role is now a membership fact rather than a document column, and no caller needs the filter.
- `POST /users` never accepts a password. The owner chooses one through the setup email, and `tests/contract/password-set-paths.test.ts` lists the paths that can set a password.
- The `POST /users` suite calls `resetDomainEvents()` in `afterEach`, so event handlers registered in one test don't leak into the next.
