---
source: src/modules/users/tests/unit/schema-contract.test.ts
source_sha256: ada4e3ca22139c7a66b7bf10ff0278207945c3eb9f3766ca3db17a983cde3be9
context_sha256: 591415e64128106129d28ec107368ff1e3b6c6cf3b2f6c1b51b37a46492a2864
generated_at: 2026-12-14T12:32:17.636444+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/unit/schema-contract.test.ts

## Purpose
Unit tests pinning the contract of the user Mongoose schema (`userSchema`), described in the file as the most security-sensitive schema in the codebase. They check required fields, defaults, credential-hiding layers, OAuth identity sub-schema, indexes, and the `pre('save')` password-hashing hook. No database is involved. The schema is inspected directly.

## Key elements
- **Field and default tests** — Only `email` and `username` are required (OAuth-only signups have no password). The email `match` pattern is exercised as a compiled regex. It accepts plus-tags and long TLDs, and it is anchored, so display names, extra addresses, whitespace, and newline/Bcc injection are rejected. `active` defaults to `true` and `verifiedAt` to `null`. `locale` defaults to `NODE_DEFAULT_LOCALE ?? 'en'`. `imageUrl` has no default. `deletedAt` has no default and is typed `Date`. `timestamps` is enabled.
- **`it.each` locale-override test** — Calls `setEnvironment`, then reloads `@modules/users/model` inside `jest.isolateModulesAsync`. This is needed because defaults are captured at module load, and the checkout's env values equal the fallbacks, so the plain default test can't distinguish a working `??` from a broken one.
- **Credential tests** — `password.select` is `false`, which is the first layer. `applyUserTransform` strips `password` and `oauthAccounts` while still renaming `_id` to `id`, which is the second layer. A JSON round trip must not contain the hash string.
- **OAuth sub-schema tests** — `provider`, `providerId`, and `connectedAt` are required. `oauthAccounts` has `select: false` and defaults to `[]`.
- **Index tests** — Exactly four indexes are expected: `users_email`, `users_oauth_identity`, `users_pending_email`, and `users_purge_at`. Their options are also asserted: the first three are unique, and the last three use partial filter expressions.
- **`preSaveHook()`** — Helper that reads `schema.s.hooks._pres` (via `asStub`), filters the `save` hooks to those whose source contains `isModified('password')`, and throws unless exactly one is found. It returns that hook's function.
- **Pre-save hook tests** — With `isModified` mocked to `true`, the hook replaces `password` with an `$argon2id$` hash that `verifyPassword` accepts. A further case, "leaves an untouched password alone", begins in the visible content, but the rest isn't shown.

## Relationships
- `@modules/users/model` — Supplies `userSchema` and `applyUserTransform`, the subjects under test. It is also re-imported in isolation for the locale test.
- `@modules/users/factories` — Supplies `PLAIN_PASSWORD` for the hook tests.
- `password-hash.ts` — Supplies `hashPassword` and `verifyPassword`. `verifyPassword` is used to check the hook's output.
- `@tests/schema` — Schema-introspection helpers: `defaultOf`, `indexOptionSpecs`, `indexSpecs`, `optionsOf`, `pathOptions`, `requiredPaths`, `subSchema`, `typeOf`.
- `@tests/stub` — `asStub` casts the schema to the internal hooks shape.
- `@tests/environment` — `setEnvironment` overrides env vars for the reload test.
- `@infrastructure/config/store` — `currentEnvironment()` supplies the expected locale default.

## Notes
- Mongoose registers its own pre-save hooks first, so the hook is selected by matching `isModified('password')` in its source rather than by index. If it's removed or Mongoose moves its middleware storage, the helper throws a descriptive error instead of silently skipping assertions.
- Comments in the file reference the `PUT /account` collision check, the OAuth callback, and the purge job as consumers of the indexes. They also reference `assignDefaultRole` in `@modules/access`, which grants the role, since the schema has no default for it.
