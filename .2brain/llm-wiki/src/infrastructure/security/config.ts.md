---
source: src/infrastructure/security/config.ts
source_sha256: cfea81753551a15bbe95d8ae7c79e169daec77adfdd755ad720abea4379249f1
context_sha256: 51a794a4812a6ed6f9ea198dd35e871df63e77cbeb5a17b7ec1ab9eabae1317f
generated_at: 2026-12-14T08:04:46.341910+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/config.ts

## Purpose
Declares the configuration slices that the security helpers read: the root secret for HMAC pseudonymisation and the key ring for PII field encryption. It keeps these definitions in one place using the shared config helpers.

## Key elements
- `pseudonymConfig` — `defineConfig` slice named `pseudonymisation`. Its shape has one field, `NODE_PSEUDONYM_KEY`, a `secret` with `minLength: 16`, `minBytes: 32`, placeholder `your-pseudonym-key-here`, and `productionOnly: true`. This is the root secret all HMAC pseudonyms are derived from.
- `PII_ENCRYPTION_KEY_FIELD` — a `versionedKeyRing()` field definition. It is shape-only: this file does not decide whether the field is required.
- `piiConfig` — `defineConfig` slice named `pii-encryption`, exposing `NODE_PII_ENCRYPTION_KEY` backed by `PII_ENCRYPTION_KEY_FIELD`. This is the slice the encryption helper reads.

## Relationships
- Imports `defineConfig` from `src/infrastructure/config/define.ts` and `secret` / `versionedKeyRing` from `src/infrastructure/config/fields.ts`.
- `pseudonymise.ts` and `pii-encryption.ts` in the same directory are the intended consumers. The module doc and the export comments say the helpers read `pseudonymConfig` and `piiConfig`.
- `src/app/config.ts` is a graph neighbor. This file shows no direct interaction with it.

## Notes
- Use relative imports only. `pseudonymise.ts` is on the logger's import chain, which jest's `globalSetup` loads outside path-alias resolution, so aliases would break there.
- `PII_ENCRYPTION_KEY_FIELD` is exported separately from `piiConfig` on purpose. Whichever module needs the key makes the requirement decision, so deleting that module also deletes the requirement.
