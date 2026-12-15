---
source: src/modules/users/password-hash.ts
source_sha256: a82aec4568121da256a79d601cce5690efdb1348df5c29abf9696cdfd4459594
context_sha256: e7aa482dd173fa50038f9767978d01f71950c6336535090e3fca3fd5a4a38f2c
generated_at: 2026-12-14T12:19:44.191854+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/password-hash.ts

## Purpose
Password hashing for the users module, built on argon2id from `node:crypto` (Node 24.7+). Node provides only the primitive. This file adds the salt, the PHC-string storage format and a constant-time comparison. It needs no extra hashing dependency and has no 72-byte input limit.

## Key elements
- `hashPassword(password)` returns `Promise<string>`. It generates a 16-byte random salt, derives a 32-byte tag with async argon2id (threadpool, off the event loop) and returns a PHC string: `$argon2id$v=19$m=…,t=…,p=…$<salt>$<hash>`. The base64 has no padding.
- `hashPasswordSync(password)` is the same as `hashPassword` but synchronous. Per its doc comment, it is meant only for the value computed at import time (the unknown-email decoy).
- `verifyPassword(password, stored)` returns `Promise<boolean>`. It parses `stored` with `PHC_PATTERN` and re-derives the hash using the cost parameters and salt embedded in the string. It then compares in constant time with `timingSafeEqual`, after checking that the lengths match. A stored value that isn't an argon2id v=19 PHC string resolves to `false`.
- Private helpers:
  - `parametersFor` builds the argon2 parameter object.
  - `encode` serialises the PHC string.
  - `derive` is the promisified `argon2`.
  - `PHC_PATTERN`, `SALT_BYTES` (16) and `TAG_BYTES` (32) are constants.

## Relationships
- The graph neighbors are `src/modules/users/friends/account.ts`, `src/modules/users/model.ts` and three unit tests: `src/modules/users/tests/unit/password-hash.test.ts`, `src/modules/users/tests/unit/password-hash-conformance.test.ts` and `src/modules/users/tests/unit/schema-contract.test.ts`. This file imports none of them. Their exact usage of these exports isn't visible from this file.

## Notes
- The cost parameters (`memoryKib`, `passes`, `parallelism`) are imported from a generated rules module. The comments say they come from a shared rules file that a PHP twin also reads.
- Stored hashes carry their own parameters, so changing the cost constants doesn't break verification of existing hashes. Verification doesn't rehash or upgrade old ones.
- `verifyPassword` reads `m`, `t` and `p` from the stored string without bounds-checking them. They are used as given.
- The parallelism is held at one lane, per the comment on the cost constants.
- `PHC_PATTERN` accepts only `v=19` and the characters `[\w+/]`, so standard base64 with `+` and `/` works. URL-safe `-` is not accepted.
