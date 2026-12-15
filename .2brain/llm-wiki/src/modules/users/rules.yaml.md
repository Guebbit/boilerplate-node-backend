---
source: src/modules/users/rules.yaml
source_sha256: c28a9ae36e6369b0306dc511123f592863b45e9c882944317dc630489222fd57
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T12:21:03.306568+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/rules.yaml

## Purpose
Holds the argon2id cost parameters used when hashing new user passwords. It is plain data so that the PHP twin can copy the same values. It is not read at boot. `npm run regenerate` writes a generated TypeScript file from it.

## Key elements
- `passwordHash.memoryKib`: `19456` (19 MiB), the argon2id memory cost `m`.
- `passwordHash.passes`: `2`, the iteration count `t`.
- `passwordHash.parallelism`: `1`, the lane count `p`.

## Relationships
- No dependency-graph neighbors are listed.
- `npm run regenerate` produces a generated TypeScript file from this file, per the file's header comment.
- The "PHP twin" copies these values. The file doesn't name it.

## Notes
- The values follow the second argon2id profile in the OWASP Password Storage Cheat Sheet. The file says this keeps a login under about 50 ms on ordinary hardware.
- The parameters apply only to new hashes. A stored hash carries its own parameters, so verifying a password never depends on these values. Changing them doesn't invalidate existing hashes.
- Edit this file, not the generated output, and then regenerate.
- The file says `parallelism: 1` buys a defender nothing on a busy server.
