---
source: scenarios/support/doubles/account/development.ts
source_sha256: 5fd588318e5aa1bda85d8f84392d7b8bbfabb8b9075eedac490feec6a3fbb1a5
context_sha256: 9a431397b9a88e060b4973484b594498766842b68f261b9258eae3feafb0bfaa
generated_at: 2026-12-14T09:53:40.213005+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/doubles/account/development.ts

## Purpose
The `account` module's development double: it makes the fake OAuth provider available under the name `fake`. It lives in its own folder, alongside `./oauth-fake`, so the module owns its stand-in.

## Key elements
- `registerDevelopmentDouble()`: takes no arguments and returns `void`. It calls `registerOAuthProvider('fake', () => fakeOAuthProvider)`. It is a hook that a generated collection file gathers from every folder that declares it.

## Relationships
- `./oauth-fake` (`scenarios/support/doubles/account/oauth-fake.ts`): provides `fakeOAuthProvider`, the provider object that gets registered.
- `@modules/account/oauth/providers` (`src/modules/account/oauth/providers/index.ts`): provides `registerOAuthProvider`, which adds the provider to the OAuth registry.

## Notes
- The registration is a factory (`() => fakeOAuthProvider`), not a value. The OAuth registry re-asks "is it configured" on every call, and this provider always is.
- Per the module comment, only one script, `scenarios/support/development-doubles.ts`, calls the collected list of doubles. Jest's register file (`scenarios/support/doubles/register.ts`) does not, so a test that wants the fake must import and register it by hand.
