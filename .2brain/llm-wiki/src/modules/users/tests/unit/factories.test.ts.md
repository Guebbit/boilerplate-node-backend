---
source: src/modules/users/tests/unit/factories.test.ts
source_sha256: 80b590a8c5f45b542086a99279c9c7e0e85e038984f80c3dce75a82e40cb7bc6
context_sha256: 94ab3dbf98373083fcb92c99f511e659285fb1fc97c0c3c6367206de56a600d0
generated_at: 2026-12-14T12:30:57.208814+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/unit/factories.test.ts

## Purpose
Unit tests for the user test fixtures. They cover `makeUser`, the account fixture builder, and the shared password constants. The password tests check the constants against the real signup password policy. If the policy changes, a failure names the constant that stopped working, so the other signup failures don't look like unrelated 422s.

## Key elements
- **`HEX`**: a fixed valid ObjectId string, used so expectations can name an id.
- **`satisfiesPolicy(password)`**: returns whether `SignupBody.shape.password.safeParse` succeeds, i.e. the real policy as a yes/no.
- **`describe('makeUser')`**: verifies that `makeUser`:
  - builds a user with an `ObjectId` `_id`, `username` `'testuser'` and `email` `'user@example.com'` when given no overrides;
  - stores `PLAIN_PASSWORD` in plaintext, because the model's pre-save hook hashes it;
  - lets overrides replace any default;
  - omits `role`, `verifiedAt` and `deletedAt` when they aren't specified, so schema defaults apply;
  - keeps an explicit `active: false`, so falsy values aren't stripped;
  - converts a `deletedAt` ISO string to a `Date`;
  - takes an `id` override and sets `createdAt` from that ObjectId's timestamp.
- **`describe('the password vocabulary')`**: verifies that:
  - `PLAIN_PASSWORD`, `REPLACEMENT_PASSWORD`, `MINIMAL_PASSWORD` and `PASSPHRASE_PASSWORD` pass the policy;
  - `WEAK_PASSWORD` fails it;
  - `MINIMAL_PASSWORD` has exactly `signupBodyPasswordMin` characters;
  - all five constants are distinct.

## Relationships
- **`src/modules/users/factories.ts`**: provides `makeUser` and `PLAIN_PASSWORD`, which this file tests.
- **`src/modules/users/tests/factories.ts`**: provides `PASSPHRASE_PASSWORD`, `MINIMAL_PASSWORD`, `REPLACEMENT_PASSWORD` and `WEAK_PASSWORD`, which this file validates.

## Notes
- Fixtures store the password in plaintext on purpose. A pre-hashed value would be hashed again by the model hook, so login tests would fail in a way that looks like a broken login.
- The `MINIMAL_PASSWORD` length test and the distinctness test guard the boundary and "password changed" tests. A longer or colliding constant would make those tests pass without testing anything.
