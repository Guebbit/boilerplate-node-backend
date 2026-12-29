---
source: src/infrastructure/security/config.ts
source_sha256: cfea81753551a15bbe95d8ae7c79e169daec77adfdd755ad720abea4379249f1
context_sha256: debf8caeb005f0869927afe908483fa831637845665a9648c86fe6ffafca1999
generated_at: 2026-12-29T05:23:20.148132+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/config.ts

## Purpose
Declares the configuration slices that the security helpers read: the root secret for HMAC pseudonymisation and the PII field-encryption key ring. It uses only relative imports. `pseudonymise.ts` sits on the logger's import chain, which jest's `globalSetup` loads without path-alias resolution.

## Key elements
- `pseudonymConfig`: a `defineConfig` slice named `pseudonymisation`. It has one field, `NODE_PSEUDONYM_KEY`, a `secret` with `minLength: 16`, `minBytes: 32`, placeholder `your-pseudonym-key-here`, and `productionOnly: true`. Every HMAC pseudonym is derived from this key.
- `PII_ENCRYPTION_KEY_FIELD`: a bare `versionedKeyRing()` field definition. It is shape-only and does not declare who requires it.
- `piiConfig`: a `defineConfig` slice named `pii-encryption`. It maps `NODE_PII_ENCRYPTION_KEY` to `PII_ENCRYPTION_KEY_FIELD`, and the encryption helper reads it.

## Relationships
- Imports `defineConfig` from `../config/define` and the `secret` and `versionedKeyRing` field builders from `../config/fields`.
- The neighbors `pseudonymise.ts` and `pii-encryption.ts` are the security helpers this config serves. `pseudonymise.ts` uses the pseudonym key and `pii-encryption.ts` uses the PII key ring.
- The module docs point to `docs/operate/configuration.md#who-owns-what`.
- `src/app/config.ts` and `log-scrub.ts` are also graph neighbors. Nothing in this file shows how they interact with it.

## Notes
- `PII_ENCRYPTION_KEY_FIELD` is exported separately from `piiConfig` on purpose. The module that needs the key decides whether it is required, so deleting that module also deletes the requirement.
- `NODE_PSEUDONYM_KEY` is marked `productionOnly`. The file doesn't show what that means outside production, so check `fields.ts` for the exact behavior.
- Keep the imports in this file relative. Path aliases would break the jest `globalSetup` load.
