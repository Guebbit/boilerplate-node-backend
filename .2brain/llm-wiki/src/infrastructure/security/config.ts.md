---
source: src/infrastructure/security/config.ts
source_sha256: cfea81753551a15bbe95d8ae7c79e169daec77adfdd755ad720abea4379249f1
context_sha256: 306ab18405895ecb9466ece11a29170d3d93934f2b62c0b7fec6bd58a64e0d1d
generated_at: 2026-12-29T06:12:03.937257+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/config.ts

## Purpose
Declares the configuration slices that the security helpers read: the root secret for HMAC pseudonymisation and the key ring for PII field encryption. It uses `defineConfig` and the field builders from the shared config infrastructure.

## Key elements
- `pseudonymConfig`: a config slice named `pseudonymisation`. It has one field, `NODE_PSEUDONYM_KEY`, which is a `secret` with `minLength: 16`, `minBytes: 32`, the placeholder `your-pseudonym-key-here`, and `productionOnly: true`. Every HMAC pseudonym is derived from this root secret.
- `PII_ENCRYPTION_KEY_FIELD`: a `versionedKeyRing()` field definition. It is exported separately so other modules can reuse it.
- `piiConfig`: a config slice named `pii-encryption`. It maps `NODE_PII_ENCRYPTION_KEY` to `PII_ENCRYPTION_KEY_FIELD`, and the encryption helper reads this slice.

## Relationships
- Imports `defineConfig` from `src/infrastructure/config/define.ts` and `secret` and `versionedKeyRing` from `src/infrastructure/config/fields.ts`.
- `pseudonymise.ts` reads `pseudonymConfig`, and `pii-encryption.ts` reads `piiConfig`.
- `src/modules/users/config.ts` presumably decides whether the PII key is required, using the shape exported here. The file comment says the requiring module owns that decision, and it names no particular module.
- `src/app/config.ts` and `log-scrub.ts` are graph neighbors. This file does not show how they interact with it.

## Notes
- The imports are relative on purpose. `pseudonymise.ts` is on the logger's import chain, which jest's `globalSetup` loads outside path-alias resolution, so path aliases would break there.
- `PII_ENCRYPTION_KEY_FIELD` is shape-only. This file doesn't make it required, so deleting the module that needs it also deletes the requirement.
- `NODE_PSEUDONYM_KEY` is marked `productionOnly`. The file does not say how the config layer treats that flag.
- Ownership of configuration is covered in `docs/operate/configuration.md#who-owns-what`.
