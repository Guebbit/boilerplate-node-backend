---
source: src/infrastructure/security/config.ts
source_sha256: cfea81753551a15bbe95d8ae7c79e169daec77adfdd755ad720abea4379249f1
context_sha256: ad651f5fc0c14a594ac0e3e12e81bcd198a9908aef22f8584848963dde077042
generated_at: 2026-12-14T10:56:29.600482+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/config.ts

## Purpose
Declares the configuration slices that the security helpers read: the root secret for HMAC pseudonymisation and the key ring for PII field encryption. It keeps these definitions in one place so the helpers don't need to know how config is declared or validated.

## Key elements
- `pseudonymConfig`: a `defineConfig` slice named `'pseudonymisation'`. It has one field, `NODE_PSEUDONYM_KEY`, a `secret` with `minLength: 16`, `minBytes: 32`, the placeholder `'your-pseudonym-key-here'`, and `productionOnly: true`. This is the root secret from which every HMAC pseudonym is derived.
- `PII_ENCRYPTION_KEY_FIELD`: a `versionedKeyRing()` field definition. It describes the shape only and does not decide whether the key is required.
- `piiConfig`: a `defineConfig` slice named `'pii-encryption'`. It maps `NODE_PII_ENCRYPTION_KEY` to `PII_ENCRYPTION_KEY_FIELD`. It is the slice the encryption helper reads.

## Relationships
- Imports `defineConfig` from `src/infrastructure/config/define.ts`, and `secret` and `versionedKeyRing` from `src/infrastructure/config/fields.ts`.
- Its slices are meant for `src/infrastructure/security/pseudonymise.ts` (pseudonym key) and `src/infrastructure/security/pii-encryption.ts` (PII key ring).
- The comments say that the module which requires the PII key decides whether it is required, and that deleting the module deletes the requirement. `src/modules/users/config.ts` is a graph neighbor and likely the place where `PII_ENCRYPTION_KEY_FIELD` is reused, but this file does not show that.
- `src/app/config.ts` is a graph neighbor. This file does not show how it uses these slices.

## Notes
- Imports must stay relative, with no path aliases. `pseudonymise.ts` is on the logger's import chain, which jest's `globalSetup` loads outside path-alias resolution.
- `PII_ENCRYPTION_KEY_FIELD` is exported separately from `piiConfig` so that other modules can reuse the field shape and apply their own requirement rules.
- The module doc points to `docs/operate/configuration.md#who-owns-what` for configuration ownership.
